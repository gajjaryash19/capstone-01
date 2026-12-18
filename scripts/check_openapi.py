"""Verify docs/api/openapi.json matches the live FastAPI OpenAPI schema."""
from __future__ import annotations

import json
import os
import sys
from difflib import unified_diff
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

os.environ.setdefault("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/clv_test")

from backend.app.main import app  # noqa: E402


def main() -> int:
    snapshot_path = REPO_ROOT / "docs" / "api" / "openapi.json"
    if not snapshot_path.is_file():
        print(f"ERROR: Missing {snapshot_path}", file=sys.stderr)
        return 1

    expected = json.loads(snapshot_path.read_text(encoding="utf-8"))
    actual = app.openapi()
    if expected != actual:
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

    print(f"OK: docs/api/openapi.json matches FastAPI schema ({len(actual.get('paths', {}))} paths).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
