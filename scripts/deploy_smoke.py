"""Post-deploy HTTP smoke test verifying health, headers, request IDs, and docs lockdown."""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request


def check_browser_access(root: str, origin: str) -> None:
    """Check the browser contract for an authenticated dataset request, without credentials."""
    url = f"{root}/api/v1/datasets"
    for candidate, allowed in ((origin, True), ("https://untrusted.invalid", False)):
        headers = {
            "Origin": candidate,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,x-request-id",
        }
        request = urllib.request.Request(url, headers=headers, method="OPTIONS")
        try:
            response = urllib.request.urlopen(request, timeout=10)
        except urllib.error.HTTPError as exc:
            if allowed or exc.code != 400:
                raise
            response = exc

        with response:
            origins = response.headers.get_all("Access-Control-Allow-Origin", [])
            if not allowed:
                if response.status != 400 or origins:
                    raise RuntimeError("Untrusted browser origin was not rejected")
                continue
            if response.status != 200 or origins != [origin]:
                raise RuntimeError("Trusted browser origin did not match the CORS response")
            methods = response.headers.get("Access-Control-Allow-Methods", "")
            permitted = response.headers.get("Access-Control-Allow-Headers", "")
            if "GET" not in {m.strip() for m in methods.split(",")}:
                raise RuntimeError("CORS preflight did not allow GET")
            if not {"authorization", "x-request-id"} <= {h.strip().lower() for h in permitted.split(",")}:
                raise RuntimeError("CORS preflight did not allow the required headers")


def run_smoke(
    base_url: str, *, expect_docs_disabled: bool = False, web_origin: str | None = None
) -> None:
    root = base_url.rstrip("/")

    with urllib.request.urlopen(f"{root}/health", timeout=10) as resp:
        if resp.status != 200:
            raise RuntimeError(f"/health returned {resp.status}")
        payload = json.loads(resp.read().decode("utf-8"))
        if payload.get("status") != "healthy":
            raise RuntimeError(f"/health unexpected payload: {payload}")
        if not resp.headers.get("X-Request-ID"):
            raise RuntimeError("/health missing X-Request-ID header")
        if resp.headers.get("X-Content-Type-Options") != "nosniff":
            raise RuntimeError("/health missing X-Content-Type-Options=nosniff")

    with urllib.request.urlopen(f"{root}/api/v1/system", timeout=10) as resp:
        if resp.status != 200:
            raise RuntimeError(f"/api/v1/system returned {resp.status}")

    # Protected route without token must fail closed with 401
    try:
        with urllib.request.urlopen(f"{root}/api/v1/datasets", timeout=10):
            raise RuntimeError("/api/v1/datasets allowed unauthenticated access")
    except urllib.error.HTTPError as exc:
        with exc:
            if exc.code != 401:
                raise RuntimeError(f"/api/v1/datasets expected 401, got {exc.code}") from exc

    if web_origin is not None:
        check_browser_access(root, web_origin)

    if expect_docs_disabled:
        for path in ("/docs", "/redoc", "/openapi.json"):
            try:
                with urllib.request.urlopen(root + path, timeout=10):
                    raise RuntimeError(f"{path} was unexpectedly enabled in production")
            except urllib.error.HTTPError as exc:
                with exc:
                    if exc.code != 404:
                        raise RuntimeError(f"{path} expected 404 in production, got {exc.code}") from exc


def main() -> int:
    parser = argparse.ArgumentParser(description="Run post-deploy smoke checks against a Vyora API URL.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--expect-docs-disabled", action="store_true")
    parser.add_argument("--web-origin", help="Exact frontend origin for CORS preflight checks")
    args = parser.parse_args()
    run_smoke(args.base_url, expect_docs_disabled=args.expect_docs_disabled, web_origin=args.web_origin)
    print(f"OK: Smoke checks passed for {args.base_url}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
