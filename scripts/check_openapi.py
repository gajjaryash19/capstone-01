"""Verify docs/api/openapi.json matches the live FastAPI OpenAPI schema."""
from __future__ import annotations

import json
import os
import sys
from difflib import unified_diff
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

os.environ.setdefault("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/clv_test")

from backend.app.main import app  # noqa: E402


def normalize_openapi(schema: dict[str, Any]) -> dict[str, Any]:
    for path in schema.get("paths", {}).values():
        for operation in path.values():
            if not isinstance(operation, dict):
                continue
            responses = operation.get("responses", {})
            response = responses.get("422")
            if response and response.get("description") in {
                "Unprocessable Entity",
                "Unprocessable Content",
            }:
                # The HTTP reason phrase differs between supported Python versions.
                response["description"] = "Unprocessable Entity"
    return schema


def main() -> int:
    snapshot_path = REPO_ROOT / "docs" / "api" / "openapi.json"
    if not snapshot_path.is_file():
        print(f"ERROR: Missing {snapshot_path}", file=sys.stderr)
        return 1

    expected = json.loads(snapshot_path.read_text(encoding="utf-8"))
    actual = app.openapi()
    if normalize_openapi(expected) != normalize_openapi(actual):
        print(
            "ERROR: docs/api/openapi.json is out of sync with FastAPI routes/schemas.\n"
            "Regenerate it before committing.",
            file=sys.stderr,
        )
        expected_text = json.dumps(expected, indent=2, sort_keys=True).splitlines()
        actual_text = json.dumps(actual, indent=2, sort_keys=True).splitlines()
        diff = unified_diff(
            expected_text,
            actual_text,
            fromfile="docs/api/openapi.json",
            tofile="FastAPI app.openapi()",
            lineterm="",
        )
        for line in list(diff)[:80]:
            print(line, file=sys.stderr)
        return 1

    yaml_path = REPO_ROOT / "docs" / "api" / "openapi.yaml"
    if yaml_path.is_file():
        try:
            import yaml  # type: ignore[import-untyped]
        except ImportError:
            print("NOTE: PyYAML not installed; skipped docs/api/openapi.yaml sync check.")
        else:
            expected_yaml = yaml.safe_load(yaml_path.read_text(encoding="utf-8"))
            if normalize_openapi(expected_yaml) != normalize_openapi(actual):
                print(
                    "ERROR: docs/api/openapi.yaml is out of sync with FastAPI routes/schemas.\n"
                    "Regenerate it before committing.",
                    file=sys.stderr,
                )
                return 1
            print(f"OK: docs/api/openapi.yaml matches FastAPI schema ({len(actual.get('paths', {}))} paths).")

    print(f"OK: docs/api/openapi.json matches FastAPI schema ({len(actual.get('paths', {}))} paths).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
