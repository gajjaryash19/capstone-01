"""Shared Alembic migration and pipeline seed helpers for CLI utilities."""
from pathlib import Path
from typing import Tuple

from alembic import command
from alembic.config import Config
from sqlalchemy.orm import Session

from backend.app.services.importer import ImportReport, PipelineImporter
from backend.app.services.segmentation import score_snapshot_metrics

REPO_ROOT = Path(__file__).resolve().parents[3]


def run_migrations() -> None:
    """Apply Alembic migrations to head."""
    alembic_cfg = Config(str(REPO_ROOT / "alembic.ini"))
    alembic_cfg.set_main_option(
        "script_location",
        str(REPO_ROOT / "backend" / "migrations"),
    )
    command.upgrade(alembic_cfg, "head")


def seed_pipeline_exports(db: Session) -> Tuple[ImportReport, int]:
    """Import default pipeline exports and compute deterministic RFM segment scores."""
    exports_dir = REPO_ROOT / "data-pipeline" / "exports"
    metrics_file = exports_dir / "customers_metrics.json"
    predictions_file = exports_dir / "predictions_90d.json"
    eval_file = exports_dir / "model_evaluation.json"

    if not metrics_file.exists() or not predictions_file.exists():
        raise FileNotFoundError(f"Required pipeline export files missing from {exports_dir}")

    importer = PipelineImporter(db)
    report = importer.import_from_files(
        metrics_file,
        predictions_file,
        eval_file if eval_file.exists() else None,
    )
    scored = score_snapshot_metrics(db)
    return report, scored
