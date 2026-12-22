from pathlib import Path

from scripts.check_secrets import scan_repo


def test_nested_dependency_directories_are_pruned_without_skipping_siblings(tmp_path):
    workspace = tmp_path / "frontend" / "web"
    for folder in ("node_modules", "src", "src/node_modules", "src/node_modules_extra"):
        target = workspace / folder / "config.ts"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text("ghp_" + "a" * 30, encoding="utf-8")

    assert sorted(scan_repo(tmp_path)) == [
        f"{Path('frontend/web/src/config.ts')}: GitHub Personal Access Token",
        f"{Path('frontend/web/src/node_modules_extra/config.ts')}: GitHub Personal Access Token",
    ]
