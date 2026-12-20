"""Schema-driven OpenAPI contract fuzzing tests (F-76)."""
from __future__ import annotations

import random
import re
from typing import Any
from urllib.parse import quote

from backend.app.core.rate_limit import reset_upload_rate_limiter
from backend.app.main import app
from backend.tests.test_auth_and_isolation import _sign_es256_token, isolated_auth_db, jwks_server  # noqa: F401

_FUZZ_VALUES: dict[str, tuple[Any, ...]] = {
    "integer": (0, -1, 1, 999999, "not-an-int", ""),
    "number": (0.0, -99.5, 1e12, "NaN", "inf", "abc"),
    "boolean": (True, False, "maybe", ""),
    "string": (
        "",
        "nonexistent-id",
        "a" * 200,
        "' OR '1'='1",
        "<script>alert(1)</script>",
        "=CMD|'/C calc'!A0",
        "café-🚀",
    ),
}

_PATH_PARAM_RE = re.compile(r"\{([^}]+)\}")


def _resolve_schema(spec: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
    if "$ref" in schema:
        ref = schema["$ref"]
        if ref.startswith("#/"):
            node: Any = spec
            for part in ref[2:].split("/"):
                node = node[part]
            if isinstance(node, dict):
                return node
    if "anyOf" in schema:
        for branch in schema["anyOf"]:
            if isinstance(branch, dict) and branch.get("type") != "null":
                return _resolve_schema(spec, branch)
    return schema


def _pick_fuzz_value(spec: dict[str, Any], raw_schema: dict[str, Any], rng: random.Random) -> Any:
    schema = _resolve_schema(spec, raw_schema)
    if "enum" in schema and schema["enum"] and rng.random() < 0.35:
        return rng.choice(schema["enum"])
    schema_type = schema.get("type", "string")
    pool = _FUZZ_VALUES.get(schema_type, _FUZZ_VALUES["string"])
    return rng.choice(pool)


def _fuzz_body(spec: dict[str, Any], operation: dict[str, Any], rng: random.Random) -> Any:
    body = operation.get("requestBody")
    if not body:
        return None
    json_content = body.get("content", {}).get("application/json")
    if not json_content:
        return None
    schema = _resolve_schema(spec, json_content.get("schema", {}))
    if rng.random() < 0.25:
        return {}
    if rng.random() < 0.25:
        return {"unexpectedField": _pick_fuzz_value(spec, {"type": "string"}, rng)}
    props = schema.get("properties", {})
    payload: dict[str, Any] = {}
    for prop_name, prop_schema in props.items():
        if rng.random() < 0.6:
            payload[prop_name] = _pick_fuzz_value(spec, prop_schema, rng)
    return payload


def _build_url(
    path_template: str,
    spec: dict[str, Any],
    operation: dict[str, Any],
    rng: random.Random,
) -> tuple[str, dict[str, Any]]:
    params = operation.get("parameters", [])
    path_values: dict[str, str] = {}
    query_params: dict[str, Any] = {}
    for param in params:
        name = param["name"]
        loc = param.get("in")
        val = _pick_fuzz_value(spec, param.get("schema", {}), rng)
        if loc == "path":
            # Avoid empty or slash-containing path values that alter routing unexpectedly
            text = str(val).replace("/", "_") or "missing"
            path_values[name] = quote(text, safe="")
        elif loc == "query":
            query_params[name] = val

    def _replace(match: re.Match[str]) -> str:
        return path_values.get(match.group(1), "missing-id")

    resolved_path = _PATH_PARAM_RE.sub(_replace, path_template)
    return resolved_path, query_params


def test_openapi_contract_fuzz_no_500s_and_valid_error_envelopes(isolated_auth_db):
    reset_upload_rate_limiter()

    client, _sessions, base_url, private_pem = isolated_auth_db
    auth_headers = {
        "Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub='fuzz-user-1')}"
    }

    spec = app.openapi()
    rng = random.Random(42)
    paths = spec.get("paths", {})
    assert len(paths) > 0

    for path_template, path_item in sorted(paths.items()):
        for method, operation in sorted(path_item.items()):
            method_upper = method.upper()
            if method_upper not in {"GET", "POST", "PATCH", "PUT", "DELETE"}:
                continue

            requires_auth = bool(operation.get("security"))

            # 1. Unauthenticated protected routes must always fail closed with 401
            if requires_auth:
                url, query = _build_url(path_template, spec, operation, rng)
                body = _fuzz_body(spec, operation, rng)
                kwargs: dict[str, Any] = {"params": query}
                if body is not None:
                    kwargs["json"] = body
                unauth_resp = client.request(method_upper, url, **kwargs)
                assert unauth_resp.status_code == 401, (
                    f"Expected 401 unauthenticated for {method_upper} {path_template}, "
                    f"got {unauth_resp.status_code}"
                )
                assert unauth_resp.headers.get("X-Request-ID")
                assert unauth_resp.headers.get("X-Content-Type-Options") == "nosniff"

            # 2. Fuzz authenticated calls with malformed/boundary inputs (no 5xx crashes allowed)
            for _ in range(3):
                reset_upload_rate_limiter()
                url, query = _build_url(path_template, spec, operation, rng)
                body = _fuzz_body(spec, operation, rng)
                kwargs = {"headers": auth_headers, "params": query}
                if body is not None:
                    kwargs["json"] = body
                resp = client.request(method_upper, url, **kwargs)

                assert resp.status_code < 500, (
                    f"Server error {resp.status_code} on fuzzed {method_upper} {url} "
                    f"params={query} body={body}: {resp.text[:300]}"
                )
                assert resp.headers.get("X-Request-ID"), (
                    f"Missing X-Request-ID on {method_upper} {url}"
                )
                assert resp.headers.get("X-Content-Type-Options") == "nosniff"

                if resp.status_code >= 400:
                    ctype = resp.headers.get("content-type", "")
                    assert "application/json" in ctype, (
                        f"Non-JSON error {resp.status_code} on {method_upper} {url}"
                    )
                    payload = resp.json()
                    assert isinstance(payload, dict) and "error" in payload, (
                        f"Invalid error envelope on {method_upper} {url}: {payload}"
                    )
                    err = payload["error"]
                    assert isinstance(err.get("code"), str) and err["code"]
                    assert isinstance(err.get("message"), str) and err["message"]
                    assert err.get("requestId") == resp.headers.get("X-Request-ID")
