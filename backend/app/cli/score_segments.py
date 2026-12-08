"""CLI to score persisted CustomerMetric snapshots with deterministic RFM segments and churn risk."""
import argparse
from datetime import date
import sys

from backend.app.core.logging import configure_logging, get_logger
from backend.app.db.session import SessionLocal
from backend.app.services.segmentation import score_snapshot_metrics

configure_logging()
logger = get_logger(__name__)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Compute deterministic RFM segments, churn risk, and p_active on persisted customer metrics."
    )
    parser.add_argument(
        "--snapshot-date",
        type=date.fromisoformat,
        default=None,
        help="Target snapshot date (YYYY-MM-DD). Defaults to the latest snapshot date.",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Recompute classifications even when segment or churn_risk is already populated.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Run classification without committing database changes.",
    )

    args = parser.parse_args()

    db = SessionLocal()
    try:
        updated = score_snapshot_metrics(
            db,
            snapshot_date=args.snapshot_date,
            overwrite=args.overwrite,
            commit=not args.dry_run,
        )
        if args.dry_run:
            db.rollback()
            print(f"[DRY RUN] Would update {updated} customer metric rows (no changes committed).")
        else:
            print(f"Scored {updated} customer metric rows with RFM segments and churn risk.")
    except Exception as exc:
        db.rollback()
        logger.error("Segment scoring failed (%s).", type(exc).__name__)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
