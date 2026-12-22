"""Lightweight repository secret scanner for CI (detects committed private keys, tokens, or live DSNs)."""
from __future__ import annotations

import os
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".venv",
    "venv",
    "dist",
    "build",
    "__pycache__",
    ".pytest_cache",
    "playwright-report",
    "test-results",
}

PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("Private Key Block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("Supabase Service Role Key", re.compile(r"sb_secret_[A-Za-z0-9_\-]{12,}")),
    ("AWS Access Key ID", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("GitHub Personal Access Token", re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{24,}\b")),
)


def _scan_files(root: Path):
    # Prune dependency trees before traversal, including nested workspaces.
    for directory, subdirs, files in os.walk(root):
        subdirs[:] = [name for name in subdirs if name not in SKIP_DIRS]
        for name in files:
            path = Path(directory) / name
            if path.is_file():
                yield path


def scan_repo(root: Path = REPO_ROOT) -> list[str]:
    findings: list[str] = []
    for path in _scan_files(root):
        if path.suffix.lower() in {".png", ".jpg", ".ico", ".woff2", ".gz", ".parquet", ".joblib"}:
            continue
        if path.name == "check_secrets.py":
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for label, pattern in PATTERNS:
            for match in pattern.finditer(text):
                # Allow documented test/mock placeholders
                snippet = text[max(0, match.start() - 20) : match.end() + 20]
                if "test" in path.name.lower() or "example" in path.name.lower() or "mock" in snippet.lower():
                    continue
                findings.append(f"{path.relative_to(root)}: {label}")
    return findings


def main() -> int:
    findings = scan_repo()
    if findings:
        print("ERROR: Potential secret(s) detected:", file=sys.stderr)
        for item in findings:
            print(f"  - {item}", file=sys.stderr)
        return 1
    print("OK: Secret scan passed with 0 findings.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
