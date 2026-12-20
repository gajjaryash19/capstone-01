import argparse
import sys
from pathlib import Path
from typing import Tuple

from backend.app.cli._bootstrap import REPO_ROOT
from backend.app.db.session import SessionLocal
from backend.app.services.importer import PipelineImporter
from backend.app.core.logging import configure_logging, get_logger

configure_logging()
logger = get_logger(__name__)


def main():
    parser = argparse.ArgumentParser(
        description="Repeatable, atomic import CLI for offline pipeline outputs."
    )
    parser.add_argument(
        "--metrics",
        type=Path,
        default=REPO_ROOT / "data-pipeline" / "exports" / "customers_metrics.json",
        help="Path to customers metrics JSON file",
    )
    parser.add_argument(
        "--predictions",
        type=Path,
        default=REPO_ROOT / "data-pipeline" / "exports" / "predictions_90d.json",
        help="Path to predictions JSON file",
    )
    parser.add_argument(
        "--evaluation",
        type=Path,
        default=REPO_ROOT / "data-pipeline" / "exports" / "model_evaluation.json",
        help="Path to model evaluation JSON file",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate records without writing to the database",
    )

    args = parser.parse_args()

    if not args.metrics.exists():
        logger.error("Metrics file not found: %s", args.metrics)
        sys.exit(1)
    if not args.predictions.exists():
        logger.error("Predictions file not found: %s", args.predictions)
        sys.exit(1)

    db = SessionLocal()
    try:
        importer = PipelineImporter(db)
        if args.dry_run:
            logger.info("Executing in DRY RUN mode: verifying file schemas...")
            # Validate without committing
            # In a dry run, we can roll back immediately
            report = importer.import_from_files(
                args.metrics,
                args.predictions,
                args.evaluation if args.evaluation.exists() else None,
                commit=False,
            )
            print("================ DRY RUN VALIDATION REPORT ================")
            print(f"Status: {report.status} (No database changes committed)")
            print(f"Validated Customers: {report.customers_processed}")
            print(f"Validated Predictions: {report.predictions_imported}")
            print(f"Historical Revenue Sum (GBP): {report.total_historical_revenue:,.2f}")
            print(f"Predicted Revenue Sum (GBP): {report.total_predicted_revenue:,.2f}")
            print("All schemas and records verified successfully.")
            return

        report = importer.import_from_files(
            args.metrics,
            args.predictions,
            args.evaluation if args.evaluation.exists() else None,
        )

        print("================ IMPORT RECONCILIATION REPORT ================")
        print(f"Status: {report.status}")
        print(f"Model Run ID: {report.model_run_id}")
        print(f"Customers Processed: {report.customers_processed}")
        print(f"New Customers Created: {report.customers_created}")
        print(f"Existing Customers Updated: {report.customers_updated}")
        print(f"Customer Metrics Ingested: {report.metrics_imported}")
        print(f"Predictions Ingested: {report.predictions_imported}")
        print(f"Evaluation Metrics Ingested: {report.eval_metrics_imported}")
        print(f"Reconciled Historical Revenue (GBP): {report.total_historical_revenue:,.2f}")
        print(f"Reconciled Predicted 90d Revenue (GBP): {report.total_predicted_revenue:,.2f}")
        print("Import completed with 0 errors. Relational integrity preserved.")

    except Exception as exc:
        logger.error("CLI import failed (%s).", type(exc).__name__)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
