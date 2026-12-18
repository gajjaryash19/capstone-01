"""Post-deploy HTTP smoke test verifying health, headers, request IDs, and docs lockdown."""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request


def run_smoke(base_url: str, *, expect_docs_disabled: bool = False) -> None:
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
        urllib.request.urlopen(f"{root}/api/v1/datasets", timeout=10)
        raise RuntimeError("/api/v1/datasets allowed unauthenticated access")
    except urllib.error.HTTPError as exc:
        if exc.code != 401:
            raise RuntimeError(f"/api/v1/datasets expected 401, got {exc.code}") from exc

    if expect_docs_disabled:
        try:
            urllib.request.urlopen(f"{root}/docs", timeout=10)
            raise RuntimeError("/docs was unexpectedly enabled in production")
        except urllib.error.HTTPError as exc:
            if exc.code != 404:
                raise RuntimeError(f"/docs expected 404 in production, got {exc.code}") from exc


def main() -> int:
    parser = argparse.ArgumentParser(description="Run post-deploy smoke checks against a Vyora API URL.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--expect-docs-disabled", action="store_true")
    args = parser.parse_args()
    run_smoke(args.base_url, expect_docs_disabled=args.expect_docs_disabled)
    print(f"OK: Smoke checks passed for {args.base_url}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
