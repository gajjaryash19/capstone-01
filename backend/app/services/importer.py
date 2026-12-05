import json
import logging
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Dict, Optional

from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from backend.app.db.models import (
    Customer,
    CustomerMetric,
    ModelRun,
    Prediction,
    EvaluationMetric,
)

logger = logging.getLogger(__name__)
MONEY_PRECISION = Decimal("0.01")
METRIC_PRECISION = Decimal("0.0001")


def _values_match(record: Any, values: Dict[str, Any]) -> bool:
    for field, expected in values.items():
        current = getattr(record, field)
        if current is None or expected is None:
            if current is not expected:
                return False
            continue

        if isinstance(current, (Decimal, float, int)) and isinstance(
            expected, (Decimal, float, int)
        ):
            precision = (
                METRIC_PRECISION
                if field in {"churn_probability", "p_active", "metric_value"}
                else MONEY_PRECISION
            )
            current_value = Decimal(str(current)).quantize(precision)
            expected_value = Decimal(str(expected)).quantize(precision)
            if current_value != expected_value:
                return False
        elif current != expected:
            return False

    return True


# ---------------------------------------------------------------------------
# Pydantic Schemas for Member 2 Pipeline Artifact Validation
# ---------------------------------------------------------------------------

class CustomerMetricRecord(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    name: Optional[str] = None
    email: Optional[str] = None
    company: Optional[str] = None
    country: Optional[str] = "United Kingdom"
    status: Optional[str] = "active"
    first_purchase_date: Optional[date] = None
    snapshot_date: date
    frequency: int = Field(..., ge=0)
    recency_days: int = Field(..., ge=0)
    monetary_value: Decimal
    historical_revenue: Decimal
    total_orders: int = Field(..., ge=0)
    last_purchase_date: Optional[date] = None
    segment: Optional[str] = "Standard"
    churn_risk: Optional[str] = "low"
    churn_probability: Optional[Decimal] = Field(None, ge=0.0, le=1.0)
    p_active: Optional[Decimal] = Field(None, ge=0.0, le=1.0)

    @field_validator("monetary_value", "historical_revenue")
    @classmethod
    def normalize_money(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Monetary values must be finite.")
        return value.quantize(MONEY_PRECISION, rounding=ROUND_HALF_UP)

    @field_validator("churn_probability", "p_active")
    @classmethod
    def normalize_probability(cls, value: Optional[Decimal]) -> Optional[Decimal]:
        if value is None:
            return None
        if not value.is_finite():
            raise ValueError("Probability values must be finite.")
        return value.quantize(METRIC_PRECISION, rounding=ROUND_HALF_UP)


class ModelRunRecord(BaseModel):
    model_run_id: str = Field(..., min_length=1, max_length=64)
    model_name: str = Field(..., min_length=1)
    version: str = Field(..., min_length=1)
    cutoff_date: date
    horizon_days: int = Field(90, ge=1)
    data_source_version: str = "UCI_Online_Retail_II_v1"
    training_cohort_size: Optional[int] = Field(None, ge=0)
    status: str = "completed"
    evaluation_summary: Optional[Dict[str, Any]] = None


class PredictionRecord(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    predicted_90d_revenue: Decimal
    predicted_orders: Optional[Decimal] = Field(None, ge=0.0)
    confidence_low: Optional[Decimal] = None
    confidence_high: Optional[Decimal] = None

    @field_validator(
        "predicted_90d_revenue",
        "predicted_orders",
        "confidence_low",
        "confidence_high",
    )
    @classmethod
    def normalize_prediction(cls, value: Optional[Decimal]) -> Optional[Decimal]:
        if value is None:
            return None
        if not value.is_finite():
            raise ValueError("Prediction values must be finite.")
        return value.quantize(MONEY_PRECISION, rounding=ROUND_HALF_UP)


class EvaluationMetricRecord(BaseModel):
    split_name: str = Field(..., pattern="^(train|validation|test)$")
    metric_name: str = Field(..., min_length=1)
    metric_value: Decimal
    sample_count: int = Field(..., ge=1)
    is_baseline: bool = False

    @field_validator("metric_value")
    @classmethod
    def normalize_metric(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Evaluation metric values must be finite.")
        return value.quantize(METRIC_PRECISION, rounding=ROUND_HALF_UP)


class ImportReport(BaseModel):
    status: str
    customers_processed: int = 0
    customers_created: int = 0
    customers_updated: int = 0
    metrics_imported: int = 0
    model_run_id: Optional[str] = None
    predictions_imported: int = 0
    unmatched_predictions_skipped: int = 0
    eval_metrics_imported: int = 0
    total_historical_revenue: float = 0.0
    total_predicted_revenue: float = 0.0
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


# ---------------------------------------------------------------------------
# Atomic Import Business Logic
# ---------------------------------------------------------------------------

class PipelineImporter:
    """
    Repeatable, atomic importer for Member 2's offline data science and prediction artifacts.
    Enforces record-level validation, idempotency, duplicate prevention, and transaction safety.
    """

    def __init__(self, db: Session):
        self.db = db

    def import_from_files(
        self,
        customers_metrics_file: Path,
        predictions_file: Path,
        evaluation_file: Optional[Path] = None,
    ) -> ImportReport:
        """
        Atomically imports customer metrics, model run predictions, and evaluation records.
        If any validation or insertion error occurs, the entire transaction is rolled back.
        """
        logger.info("Beginning atomic import of Member 2 artifacts...")

        # 1. Parse and validate files from disk first
        with open(customers_metrics_file, "r", encoding="utf-8") as f:
            raw_metrics = json.load(f)

        with open(predictions_file, "r", encoding="utf-8") as f:
            raw_predictions_data = json.load(f)

        raw_eval_data = None
        if evaluation_file and evaluation_file.exists():
            with open(evaluation_file, "r", encoding="utf-8") as f:
                raw_eval_data = json.load(f)

        # 2. Validate all records with Pydantic
        validated_metrics = [CustomerMetricRecord(**item) for item in raw_metrics]
        model_run_meta = ModelRunRecord(**raw_predictions_data["model_run"])
        validated_predictions = [
            PredictionRecord(**item) for item in raw_predictions_data["predictions"]
        ]
        validated_eval_metrics = []
        if raw_eval_data:
            validated_eval_metrics = [
                EvaluationMetricRecord(**item)
                for item in raw_eval_data.get("splits", [])
            ]

        # 3. Perform atomic database ingestion inside a transaction
        report = ImportReport(status="in_progress")
        try:
            # Step A: Ingest / Upsert Customers and CustomerMetrics
            for rec in validated_metrics:
                # Customer master upsert
                cust = self.db.get(Customer, rec.customer_id)
                if not cust:
                    cust = Customer(
                        customer_id=rec.customer_id,
                        name=rec.name,
                        email=rec.email,
                        company=rec.company,
                        country=rec.country,
                        status=rec.status or "active",
                        first_purchase_date=rec.first_purchase_date,
                    )
                    self.db.add(cust)
                    report.customers_created += 1
                else:
                    if rec.name:
                        cust.name = rec.name
                    if rec.country:
                        cust.country = rec.country
                    if rec.company:
                        cust.company = rec.company
                    report.customers_updated += 1

                report.customers_processed += 1

                # Customer Metric (tied to snapshot date)
                existing_metric = self.db.scalar(
                    select(CustomerMetric).where(
                        CustomerMetric.customer_id == rec.customer_id,
                        CustomerMetric.snapshot_date == rec.snapshot_date,
                    )
                )

                metric_values = {
                    "frequency": rec.frequency,
                    "recency_days": rec.recency_days,
                    "monetary_value": rec.monetary_value,
                    "historical_revenue": rec.historical_revenue,
                    "total_orders": rec.total_orders,
                    "last_purchase_date": rec.last_purchase_date,
                    "segment": rec.segment,
                    "churn_risk": rec.churn_risk,
                    "churn_probability": rec.churn_probability,
                    "p_active": rec.p_active,
                }
                if existing_metric:
                    if not _values_match(existing_metric, metric_values):
                        raise ValueError(
                            "Customer metric already exists with different values."
                        )
                else:
                    self.db.add(
                        CustomerMetric(
                            customer_id=rec.customer_id,
                            snapshot_date=rec.snapshot_date,
                            **metric_values,
                        )
                    )

                report.metrics_imported += 1
                report.total_historical_revenue += float(rec.historical_revenue)

            # Flush Step A changes so customer master records are available for Step C
            self.db.flush()

            # Step B: Ingest Model Run (Preserves historical runs)
            existing_run = self.db.get(ModelRun, model_run_meta.model_run_id)
            run_values = {
                "model_name": model_run_meta.model_name,
                "version": model_run_meta.version,
                "cutoff_date": model_run_meta.cutoff_date,
                "horizon_days": model_run_meta.horizon_days,
                "data_source_version": model_run_meta.data_source_version,
                "training_cohort_size": model_run_meta.training_cohort_size
                or len(validated_metrics),
                "status": model_run_meta.status,
                "evaluation_summary": (
                    json.dumps(model_run_meta.evaluation_summary)
                    if model_run_meta.evaluation_summary is not None
                    else None
                ),
            }
            if existing_run:
                if not _values_match(existing_run, run_values):
                    raise ValueError(
                        "Model run already exists with different values; use a new model_run_id."
                    )
            else:
                self.db.add(
                    ModelRun(
                        model_run_id=model_run_meta.model_run_id,
                        **run_values,
                    )
                )
            self.db.flush()
            report.model_run_id = model_run_meta.model_run_id

            # Step C: Ingest Predictions (Idempotent per customer + model_run_id)
            for pred in validated_predictions:
                # Enforce referential integrity: skip unmatched customer IDs safely
                cust = self.db.get(Customer, pred.customer_id)
                if not cust:
                    logger.warning(
                        "Skipping prediction for unmatched customer (not present in customers table)."
                    )
                    report.unmatched_predictions_skipped += 1
                    continue

                existing_pred = self.db.scalar(
                    select(Prediction).where(
                        Prediction.customer_id == pred.customer_id,
                        Prediction.model_run_id == model_run_meta.model_run_id,
                    )
                )

                prediction_values = {
                    "predicted_90d_revenue": pred.predicted_90d_revenue,
                    "predicted_orders": pred.predicted_orders,
                    "confidence_low": pred.confidence_low,
                    "confidence_high": pred.confidence_high,
                }
                if existing_pred:
                    if not _values_match(existing_pred, prediction_values):
                        raise ValueError(
                            "Prediction already exists with different values."
                        )
                else:
                    self.db.add(
                        Prediction(
                            customer_id=pred.customer_id,
                            model_run_id=model_run_meta.model_run_id,
                            **prediction_values,
                        )
                    )

                report.predictions_imported += 1
                report.total_predicted_revenue += float(pred.predicted_90d_revenue)

            # Step D: Ingest Evaluation Metrics
            for em in validated_eval_metrics:
                existing_em = self.db.scalar(
                    select(EvaluationMetric).where(
                        EvaluationMetric.model_run_id == model_run_meta.model_run_id,
                        EvaluationMetric.split_name == em.split_name,
                        EvaluationMetric.metric_name == em.metric_name,
                        EvaluationMetric.is_baseline == em.is_baseline,
                    )
                )

                evaluation_values = {
                    "metric_value": em.metric_value,
                    "sample_count": em.sample_count,
                }
                if existing_em:
                    if not _values_match(existing_em, evaluation_values):
                        raise ValueError(
                            "Evaluation metric already exists with different values."
                        )
                else:
                    self.db.add(
                        EvaluationMetric(
                            model_run_id=model_run_meta.model_run_id,
                            split_name=em.split_name,
                            metric_name=em.metric_name,
                            is_baseline=em.is_baseline,
                            **evaluation_values,
                        )
                    )

                report.eval_metrics_imported += 1

            # Commit the atomic transaction
            self.db.commit()
            report.status = "success"
            logger.info("Import completed successfully. Reconciled report: %s", report)
            return report

        except Exception as exc:
            self.db.rollback()
            logger.error(
                "Import failed and transaction was rolled back (%s).",
                type(exc).__name__,
            )
            raise
