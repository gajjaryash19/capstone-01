"""Supabase JWT verification and FastAPI authentication dependencies."""
from __future__ import annotations

from dataclasses import dataclass
import threading
from typing import Dict

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from backend.app.core.config import settings
from backend.app.core.logging import get_logger

logger = get_logger(__name__)

_ASYMMETRIC_ALGS = {"ES256", "RS256"}
_ALLOWED_ALGS = _ASYMMETRIC_ALGS | {"HS256"}

_bearer_scheme = HTTPBearer(auto_error=False)
_jwks_clients: Dict[str, PyJWKClient] = {}
_jwks_lock = threading.Lock()


@dataclass(frozen=True)
class AuthenticatedUser:
    """Authenticated Supabase user extracted from a verified JWT."""

    user_id: str
    email: str | None = None
    role: str | None = None


def reset_jwks_cache() -> None:
    """Clear cached JWKS clients (primarily for test isolation)."""
    with _jwks_lock:
        _jwks_clients.clear()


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
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=settings.supabase_jwt_audience,
                issuer=settings.supabase_issuer,
                options={"require": ["exp", "sub"]},
            )
        else:
            if not settings.supabase_jwt_secret:
                raise _unauthorized("Authentication service is not configured.")
            decode_kwargs: dict = {
                "algorithms": ["HS256"],
                "audience": settings.supabase_jwt_audience,
                "options": {"require": ["exp", "sub"]},
            }
            if settings.supabase_issuer:
                decode_kwargs["issuer"] = settings.supabase_issuer
            claims = jwt.decode(token, settings.supabase_jwt_secret, **decode_kwargs)
    except HTTPException:
        raise
    except jwt.PyJWTError as exc:
        raise _unauthorized("Invalid or expired authentication token.") from exc
    except Exception as exc:
        logger.warning("JWT verification error (%s).", type(exc).__name__)
        raise _unauthorized("Unable to verify authentication token.") from exc

    sub = claims.get("sub")
    role = claims.get("role")
    email = claims.get("email")

    if not isinstance(sub, str) or not sub.strip() or len(sub.strip()) > 64:
        raise _unauthorized("Token missing a valid subject identifier.")
    if role == "anon":
        raise _unauthorized("Anonymous tokens cannot access protected workspace endpoints.")

    return AuthenticatedUser(
        user_id=sub.strip(),
        email=email if isinstance(email, str) else None,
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
