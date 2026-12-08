"""Database seeding utility for local development and staging verification."""
import sys
from pathlib import Path
from alembic.config import Config
from alembic import command

from backend.app.db.session import SessionLocal
from backend.app.services.importer import PipelineImporter
from backend.app.services.segmentation import score_snapshot_metrics
from backend.app.core.logging import configure_logging, get_logger

configure_logging()
logger = get_logger(__name__)


def seed_database():
    repo_root = Path(__file__).resolve().parents[3]
    logger.info("Applying database migrations...")
    alembic_config = Config(str(repo_root / "alembic.ini"))
    alembic_config.set_main_option(
        "script_location",
        str(repo_root / "backend" / "migrations"),
    )
    command.upgrade(alembic_config, "head")

    exports_dir = repo_root / "data-pipeline" / "exports"
    metrics_file = exports_dir / "customers_metrics.json"
    predictions_file = exports_dir / "predictions_90d.json"
    eval_file = exports_dir / "model_evaluation.json"

    if not metrics_file.exists() or not predictions_file.exists():
        logger.error("Pipeline export files missing from %s", exports_dir)
        sys.exit(1)

    db = SessionLocal()
    try:
        importer = PipelineImporter(db)
        report = importer.import_from_files(
            metrics_file,
            predictions_file,
            eval_file if eval_file.exists() else None,
        )
        scored = score_snapshot_metrics(db)
        logger.info("Database successfully seeded! Report: %s, scored=%s", report, scored)
        print(f"Database seed completed successfully ({scored} customer metrics scored).")
    except Exception as exc:
        logger.error("Seeding failed (%s).", type(exc).__name__)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
