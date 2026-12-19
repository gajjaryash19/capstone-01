"""Supabase JWT verification and FastAPI authentication dependencies."""
from __future__ import annotations

from dataclasses import dataclass
from email.utils import parsedate_to_datetime
import threading
import time
from typing import Any, Dict
import urllib.request

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from backend.app.core.config import settings
from backend.app.core.logging import get_logger

logger = get_logger(__name__)

_ASYMMETRIC_ALGS = {"ES256", "RS256"}
_ALLOWED_ALGS = _ASYMMETRIC_ALGS | {"HS256"}
_CLOCK_OFFSET_TTL_SEC = 300.0
_CLOCK_SKEW_THRESHOLD_SEC = 60
_CLOCK_LEEWAY_SEC = 60

_bearer_scheme = HTTPBearer(auto_error=False)
_jwks_clients: Dict[str, PyJWKClient] = {}
_clock_offsets: Dict[str, tuple[float, int]] = {}
_jwks_lock = threading.Lock()


@dataclass(frozen=True)
class AuthenticatedUser:
    """Authenticated Supabase user extracted from a verified JWT."""

    user_id: str
    email: str | None = None
    verified_email: str | None = None
    role: str | None = None


def reset_jwks_cache() -> None:
    """Clear cached JWKS clients and server clock offsets (primarily for test isolation)."""
    with _jwks_lock:
        _jwks_clients.clear()
        _clock_offsets.clear()


def _unauthorized(message: str = "Authentication required.") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        headers={"WWW-Authenticate": "Bearer"},
        detail={
            "error": {
                "code": "UNAUTHORIZED",
                "message": message,
                "field": "authorization",
            }
        },
    )


def _get_jwks_client(supabase_url: str) -> PyJWKClient:
    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    client = _jwks_clients.get(jwks_url)
    if client is not None:
        return client
    with _jwks_lock:
        client = _jwks_clients.get(jwks_url)
        if client is None:
            client = PyJWKClient(jwks_url, cache_jwk_set=True, lifespan=3600, timeout=5)
            _jwks_clients[jwks_url] = client
    return client


def _fetch_server_clock_offset(supabase_url: str) -> int:
    """Measure offset (server_utc - local_utc) using the HTTPS Date header from Supabase Auth."""
    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    date_header: str | None = None
    for method in ("HEAD", "GET"):
        req = urllib.request.Request(jwks_url, method=method, headers={"Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=3) as resp:
                date_header = resp.headers.get("Date")
                break
        except urllib.error.HTTPError as exc:
            date_header = exc.headers.get("Date") if exc.headers else None
            if date_header or exc.code != 405:
                break
        except Exception:
            return 0

    if not date_header:
        return 0
    try:
        server_dt = parsedate_to_datetime(date_header)
        offset = round(server_dt.timestamp() - time.time())
        return offset if abs(offset) > _CLOCK_SKEW_THRESHOLD_SEC else 0
    except Exception:
        return 0


def _get_trusted_clock_offset(supabase_url: str | None, *, force_refresh: bool = False) -> int:
    """Return cached clock skew offset for HTTPS Supabase instances (0 for local/HTTP test mocks)."""
    if not supabase_url or not supabase_url.lower().startswith("https://"):
        return 0
    cache_key = supabase_url.rstrip("/")
    now_mono = time.monotonic()
    with _jwks_lock:
        cached = _clock_offsets.get(cache_key)
        if not force_refresh and cached is not None:
            checked_at, offset = cached
            if (now_mono - checked_at) < _CLOCK_OFFSET_TTL_SEC:
                return offset

    offset = _fetch_server_clock_offset(supabase_url)
    with _jwks_lock:
        _clock_offsets[cache_key] = (time.monotonic(), offset)
    if offset != 0:
        logger.warning(
            "Local clock differs from Supabase Auth server by %+ds; compensating JWT time validation with server time.",
            offset,
        )
    return offset


def _validate_adjusted_timestamps(claims: Dict[str, Any], effective_now: float) -> None:
    """Strictly verify exp, nbf, and iat against Supabase server-synchronized UTC."""
    exp = claims.get("exp")
    if not isinstance(exp, (int, float)):
        raise _unauthorized("Invalid or expired authentication token.")
    if float(exp) < effective_now:
        raise _unauthorized("Invalid or expired authentication token.")

    nbf = claims.get("nbf")
    if nbf is not None:
        if not isinstance(nbf, (int, float)) or float(nbf) > effective_now + _CLOCK_LEEWAY_SEC:
            raise _unauthorized("Invalid or expired authentication token.")

    iat = claims.get("iat")
    if iat is not None:
        if not isinstance(iat, (int, float)) or float(iat) > effective_now + _CLOCK_LEEWAY_SEC:
            raise _unauthorized("Invalid or expired authentication token.")


def _decode_jwt_claims(
    token: str,
    key: Any,
    *,
    algorithms: list[str],
    audience: str,
    issuer: str | None,
    supabase_url: str | None,
) -> Dict[str, Any]:
    decode_kwargs: dict[str, Any] = {
        "algorithms": algorithms,
        "audience": audience,
    }
    if issuer:
        decode_kwargs["issuer"] = issuer

    clock_offset = _get_trusted_clock_offset(supabase_url)
    if clock_offset == 0:
        try:
            return jwt.decode(
                token,
                key,
                **decode_kwargs,
                options={"require": ["exp", "sub"]},
            )
        except jwt.ImmatureSignatureError:
            if not supabase_url or not supabase_url.lower().startswith("https://"):
                raise
            clock_offset = _get_trusted_clock_offset(supabase_url, force_refresh=True)
            if clock_offset == 0:
                raise

    claims = jwt.decode(
        token,
        key,
        **decode_kwargs,
        options={
            "require": ["exp", "sub"],
            "verify_exp": False,
            "verify_iat": False,
            "verify_nbf": False,
        },
    )
    _validate_adjusted_timestamps(claims, time.time() + clock_offset)
    return claims


def verify_supabase_jwt(token: str) -> AuthenticatedUser:
    """Verify a Supabase Auth JWT using JWKS (ES256/RS256) or optional HS256 secret."""
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise _unauthorized("Invalid authentication token.") from exc

    alg = header.get("alg")
    if not isinstance(alg, str) or alg not in _ALLOWED_ALGS:
        raise _unauthorized("Unsupported authentication token algorithm.")

    try:
        if alg in _ASYMMETRIC_ALGS:
            if not settings.supabase_url:
                raise _unauthorized("Authentication service is not configured.")
            jwks_client = _get_jwks_client(settings.supabase_url)
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            claims = _decode_jwt_claims(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=settings.supabase_jwt_audience,
                issuer=settings.supabase_issuer,
                supabase_url=settings.supabase_url,
            )
        else:
            if not settings.supabase_jwt_secret:
                raise _unauthorized("Authentication service is not configured.")
            claims = _decode_jwt_claims(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience=settings.supabase_jwt_audience,
                issuer=settings.supabase_issuer,
                supabase_url=settings.supabase_url,
            )
    except HTTPException:
        raise
    except jwt.PyJWTError as exc:
        logger.warning("JWT validation rejected (%s).", type(exc).__name__)
        raise _unauthorized("Invalid or expired authentication token.") from exc
    except Exception as exc:
        logger.warning("JWT verification error (%s).", type(exc).__name__)
        raise _unauthorized("Unable to verify authentication token.") from exc

    sub = claims.get("sub")
    role = claims.get("role")
    email = claims.get("email")
    email_verified = claims.get("email_verified")
    is_anonymous = claims.get("is_anonymous")

    if not isinstance(sub, str) or not sub.strip() or len(sub.strip()) > 64:
        raise _unauthorized("Token missing a valid subject identifier.")
    if role == "anon":
        raise _unauthorized("Anonymous tokens cannot access protected workspace endpoints.")

    normalized_email = email.strip().lower() if isinstance(email, str) and email.strip() else None
    verified_email = (
        normalized_email
        if (normalized_email and email_verified is True and is_anonymous is not True)
        else None
    )

    return AuthenticatedUser(
        user_id=sub.strip(),
        email=email if isinstance(email, str) else None,
        verified_email=verified_email,
        role=role if isinstance(role, str) else None,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> AuthenticatedUser:
    """FastAPI dependency enforcing a valid Bearer JWT on protected endpoints."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized()
    token = credentials.credentials.strip()
    if not token:
        raise _unauthorized()
    return verify_supabase_jwt(token)
