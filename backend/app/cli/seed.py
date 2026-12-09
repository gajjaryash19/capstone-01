"""Database seeding utility for local development and staging verification."""
import sys

from backend.app.cli._bootstrap import run_migrations, seed_pipeline_exports
from backend.app.core.logging import configure_logging, get_logger
from backend.app.db.session import SessionLocal

configure_logging()
logger = get_logger(__name__)


def seed_database() -> None:
    logger.info("Applying database migrations...")
    run_migrations()

    db = SessionLocal()
    try:
        report, scored = seed_pipeline_exports(db)
        logger.info("Database successfully seeded! Report: %s, scored=%s", report, scored)
        print(f"Database seed completed successfully ({scored} customer metrics scored).")
    except Exception as exc:
        logger.error("Seeding failed (%s).", type(exc).__name__)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
