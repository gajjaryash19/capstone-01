"""Unified local runner to regenerate offline UCI benchmark files in ml/data/exports/.

Usage (from the repository root):
    python ml/src/rerun_local.py
    python ml/src/rerun_local.py --input path/to/online_retail_II.xlsx
    python ml/src/rerun_local.py --generated-on 2026-12-18 --verify-db-import
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path
from typing import Iterable, Optional

PIPELINE_DIR = Path(__file__).resolve().parent
REPO_ROOT = PIPELINE_DIR.parents[1]
for _path in (str(REPO_ROOT), str(PIPELINE_DIR)):
    if _path not in sys.path:
        sys.path.insert(0, _path)

import clean  # noqa: E402
import config  # noqa: E402
import modeling  # noqa: E402

CORE_EXPORT_FILES: tuple[str, ...] = (
    "customers_metrics.json",
    "predictions_90d.json",
    "model_evaluation.json",
    "model_run.json",
    "customer_metrics.csv",
    "predictions.csv",
    "backtest_predictions.csv",
    "model_evaluation.csv",
    "model_evaluation_segments.csv",
    "feature_importance.csv",
)

EXTENDED_EXPORT_FILES: tuple[str, ...] = (
    "decile_gains.csv",
    "cleaning_sensitivity.csv",
    "rolling_origin_predictions.csv",
    "rolling_origin_evaluation.csv",
    "rolling_origin_summary.csv",
)

REQUIRED_EXPORT_FILES: tuple[str, ...] = CORE_EXPORT_FILES + EXTENDED_EXPORT_FILES


def find_workbook_path(explicit_path: Optional[str] = None) -> Path:
    """Locate online_retail_II.xlsx from CLI arg, env var, or standard local locations."""
    candidates: list[Path] = []
    if explicit_path:
        candidates.append(Path(explicit_path).expanduser())
    env_path = os.environ.get("UCI_WORKBOOK_PATH", "").strip()
    if env_path:
        candidates.append(Path(env_path).expanduser())

    candidates.extend(
        [
            config.RAW_XLSX,
            REPO_ROOT / "data" / "raw" / "online_retail_II.xlsx",
            REPO_ROOT / "data" / "online_retail_II.xlsx",
            REPO_ROOT / "online_retail_II.xlsx",
        ]
    )

    checked: list[str] = []
    for candidate in candidates:
        resolved = candidate.resolve() if candidate.exists() else candidate
        checked.append(str(candidate))
        if candidate.is_file():
            return resolved

    locations = "\n  - ".join(checked)
    raise FileNotFoundError(
        "UCI Online Retail II workbook ('online_retail_II.xlsx') was not found.\n"
        "Place the downloaded workbook at 'ml/data/raw/online_retail_II.xlsx' (never commit it), "
        "or pass '--input path/to/online_retail_II.xlsx' / set UCI_WORKBOOK_PATH.\n"
        f"Checked locations:\n  - {locations}"
    )


def verify_exports(
    export_dir: Path = config.EXPORT_DIR,
    *,
    require_extended: bool = True,
) -> dict[str, int]:
    """Verify benchmark export files exist, are non-empty, and satisfy JSON handoff keys."""
    expected = REQUIRED_EXPORT_FILES if require_extended else CORE_EXPORT_FILES
    missing = [
        name
        for name in expected
        if not (export_dir / name).is_file() or (export_dir / name).stat().st_size == 0
    ]
    if missing:
        raise RuntimeError(f"Missing or empty benchmark export file(s): {', '.join(missing)}")

    customers_payload = json.loads((export_dir / "customers_metrics.json").read_text(encoding="utf-8"))
    predictions_payload = json.loads((export_dir / "predictions_90d.json").read_text(encoding="utf-8"))
    evaluation_payload = json.loads((export_dir / "model_evaluation.json").read_text(encoding="utf-8"))
    model_run_payload = json.loads((export_dir / "model_run.json").read_text(encoding="utf-8"))

    if not isinstance(customers_payload, list) or len(customers_payload) == 0:
        raise RuntimeError("customers_metrics.json must be a non-empty list.")
    if "model_run" not in predictions_payload or not predictions_payload.get("predictions"):
        raise RuntimeError("predictions_90d.json must contain 'model_run' and 'predictions'.")
    if not evaluation_payload.get("splits"):
        raise RuntimeError("model_evaluation.json must contain non-empty 'splits'.")
    if model_run_payload.get("policy_status") != config.POLICY_STATUS:
        raise RuntimeError(
            f"model_run.json policy_status mismatch: expected {config.POLICY_STATUS!r}, "
            f"got {model_run_payload.get('policy_status')!r}"
        )

    return {
        "customers": len(customers_payload),
        "predictions": len(predictions_payload["predictions"]),
        "evaluation_rows": len(evaluation_payload["splits"]),
        "files_verified": len(expected),
    }


def rerun_pipeline(
    *,
    input_path: Optional[str] = None,
    generated_on: Optional[str] = None,
    verify_db_import: bool = False,
) -> dict[str, int]:
    """Run cleaning, feature engineering, modeling, and export verification end-to-end."""
    # Capture the input checkout before writing tracked reports and exports.
    provenance = modeling._git_provenance()
    workbook = find_workbook_path(input_path)
    stamp = generated_on or date.today().isoformat()

    print(f"[1/3] Cleaning workbook: {workbook}")
    raw = clean.load_raw(workbook)
    cleaned, report = clean.profile_and_clean(raw)
    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    cleaned.to_csv(config.CLEAN_LINES_CSV, index=False)
    if (
        importlib.util.find_spec("pyarrow") is not None
        or importlib.util.find_spec("fastparquet") is not None
    ):
        cleaned.to_parquet(config.CLEAN_LINES_PARQUET, index=False)
    elif config.CLEAN_LINES_PARQUET.exists():
        config.CLEAN_LINES_PARQUET.unlink()
    clean.write_report(report)
    clean.write_data_dictionary()
    print(f"      Saved {len(cleaned):,} clean rows -> {config.CLEAN_LINES_CSV}")

    print(f"[2/3] Training models & regenerating exports in {config.EXPORT_DIR} ...")
    modeling.run(stamp, provenance=provenance)

    print("[3/3] Verifying regenerated benchmark exports ...")
    summary = verify_exports(config.EXPORT_DIR)
    print(
        f"      Verified {summary['files_verified']} export files "
        f"({summary['customers']:,} customers, {summary['predictions']:,} predictions, "
        f"{summary['evaluation_rows']:,} evaluation rows)."
    )

    if verify_db_import:
        print("[4/4] Running backend import dry-run check ...")
        result = subprocess.run(
            [sys.executable, "-m", "backend.app.cli.import_pipeline", "--dry-run"],
            cwd=str(REPO_ROOT),
            check=False,
        )
        if result.returncode != 0:
            raise RuntimeError("backend.app.cli.import_pipeline --dry-run failed.")

    return summary


def main(argv: Optional[Iterable[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Regenerate ml/data/exports from a local UCI online_retail_II.xlsx file."
    )
    parser.add_argument("--input", default=None, help="Path to online_retail_II.xlsx")
    parser.add_argument(
        "--generated-on",
        default=date.today().isoformat(),
        help="Date stamp for outputs (YYYY-MM-DD)",
    )
    parser.add_argument(
        "--verify-db-import",
        action="store_true",
        help="Also run 'python -m backend.app.cli.import_pipeline --dry-run' after exporting.",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)

    try:
        rerun_pipeline(
            input_path=args.input,
            generated_on=args.generated_on,
            verify_db_import=args.verify_db_import,
        )
        return 0
    except FileNotFoundError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
