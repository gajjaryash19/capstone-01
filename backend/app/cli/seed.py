"""Database seeding utility for local development and staging verification."""
import sys
from pathlib import Path
from alembic.config import Config
from alembic import command

from backend.app.db.session import SessionLocal, engine
from backend.app.db.base import Base
from backend.app.services.importer import PipelineImporter
from backend.app.core.logging import configure_logging, get_logger

configure_logging()
logger = get_logger(__name__)


def seed_database():
    logger.info("Initializing schema tables...")
    Base.metadata.create_all(bind=engine)

    fixtures_dir = Path("backend/data/fixtures")
    metrics_file = fixtures_dir / "customers_metrics.json"
    predictions_file = fixtures_dir / "predictions_90d.json"
    eval_file = fixtures_dir / "model_evaluation.json"

    if not metrics_file.exists() or not predictions_file.exists():
        logger.error("Fixture files missing from %s", fixtures_dir)
        sys.exit(1)

    db = SessionLocal()
    try:
        importer = PipelineImporter(db)
        report = importer.import_from_files(
            metrics_file,
            predictions_file,
            eval_file if eval_file.exists() else None,
        )
        logger.info("Database successfully seeded! Report: %s", report)
        print("Database seed completed successfully.")
    except Exception as exc:
        logger.error("Seeding failed: %s", exc)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
