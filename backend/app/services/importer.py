import json
import logging
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Dict, Mapping, Optional
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import insert, select, update
from sqlalchemy.orm import Session

from backend.app.db.models import (
    Customer,
    CustomerMetric,
    ModelRun,
    Prediction,
    EvaluationMetric,
)
from backend.app.db.models._constants import DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.queries import ensure_workspace_and_dataset, iter_chunks, round_decimal

logger = logging.getLogger(__name__)
CURRENCY_CENT = Decimal("0.01")
METRIC_PRECISION = Decimal("0.0001")


def _matches_values(record: Any, values: Dict[str, Any]) -> bool:
    is_mapping = isinstance(record, Mapping)
    for field, expected in values.items():
        current = record[field] if is_mapping else getattr(record, field)
        if isinstance(current, Decimal) and expected is not None:
            expected = Decimal(str(expected))
        if current != expected:
            return False
    return True


# ---------------------------------------------------------------------------
# Pydantic Schemas for Offline Pipeline Artifact Validation
# ---------------------------------------------------------------------------

class CustomerMetricRecord(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    name: Optional[str] = None
    email: Optional[str] = None
    company: Optional[str] = None
    country: Optional[str] = None
    status: Optional[str] = None
    first_purchase_date: Optional[date] = None
    snapshot_date: date
    frequency: int = Field(..., ge=0)
    recency_days: int = Field(..., ge=0)
    monetary_value: Decimal
    historical_revenue: Decimal
    total_orders: int = Field(..., ge=0)
    last_purchase_date: Optional[date] = None
    segment: Optional[str] = None
    churn_risk: Optional[str] = None
    churn_probability: Optional[Decimal] = Field(None, ge=0, le=1)
    p_active: Optional[Decimal] = Field(None, ge=0, le=1)

    @field_validator("monetary_value", "historical_revenue")
    @classmethod
    def require_finite_money(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Monetary values must be finite.")
        return round_decimal(value, CURRENCY_CENT)

    @field_validator("churn_probability", "p_active")
    @classmethod
    def normalize_probability(cls, value: Optional[Decimal]) -> Optional[Decimal]:
        if value is not None and not value.is_finite():
            raise ValueError("Probability values must be finite.")
        if value is not None:
            return round_decimal(value, METRIC_PRECISION)
        return None


class ModelRunRecord(BaseModel):
    model_run_id: str = Field(..., min_length=1, max_length=64)
    model_name: str = Field(..., min_length=1)
    version: str = Field(..., min_length=1)
    cutoff_date: date
    horizon_days: int = Field(90, ge=1)
    data_source_version: str = "UCI_Online_Retail_II_v1"
    policy_version: Optional[str] = None
    policy_status: Optional[str] = None
    currency: str = Field("GBP", min_length=3, max_length=3)
    training_cohort_size: Optional[int] = Field(None, ge=0)
    status: str = "completed"
    evaluation_summary: Optional[Dict[str, Any]] = None


class PredictionRecord(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    predicted_90d_revenue: Decimal
    predicted_orders: Optional[Decimal] = Field(None, ge=0)
    confidence_low: Optional[Decimal] = None
    confidence_high: Optional[Decimal] = None

    @field_validator("predicted_90d_revenue", "confidence_low", "confidence_high")
    @classmethod
    def require_finite_prediction(cls, value: Optional[Decimal]) -> Optional[Decimal]:
        if value is not None and not value.is_finite():
            raise ValueError("Prediction values must be finite.")
        if value is not None:
            return round_decimal(value, CURRENCY_CENT)
        return None

    @field_validator("predicted_orders")
    @classmethod
    def normalize_predicted_orders(cls, value: Optional[Decimal]) -> Optional[Decimal]:
        if value is not None and not value.is_finite():
            raise ValueError("Predicted order counts must be finite.")
        if value is not None:
            return round_decimal(value, Decimal("0.01"))
        return None


class EvaluationMetricRecord(BaseModel):
    split_name: str = Field(..., pattern="^(train|validation|test)$")
    metric_name: str = Field(..., min_length=1)
    metric_value: Decimal
    sample_count: int = Field(..., ge=1)
    is_baseline: bool = False

    @field_validator("metric_value")
    @classmethod
    def require_finite_metric(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Evaluation metric values must be finite.")
        return round_decimal(value, METRIC_PRECISION)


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
    total_historical_revenue: Decimal = Decimal("0.00")
    total_predicted_revenue: Decimal = Decimal("0.00")
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ---------------------------------------------------------------------------
# Atomic Import Business Logic
# ---------------------------------------------------------------------------

class PipelineImporter:
    """
    Repeatable, atomic importer for offline data science and prediction artifacts.
    Enforces record-level validation, idempotency, duplicate prevention, and transaction safety.
    """

    def __init__(
        self,
        db: Session,
        owner_id: str = SYSTEM_OWNER_ID,
        dataset_id: str = DEFAULT_DATASET_ID,
    ):
        self.db = db
        self.owner_id = owner_id
        self.dataset_id = dataset_id

    def import_from_files(
        self,
        customers_metrics_file: Path,
        predictions_file: Path,
        evaluation_file: Optional[Path] = None,
        *,
        commit: bool = True,
    ) -> ImportReport:
        """
        Atomically imports customer metrics, model run predictions, and evaluation records.
        If any validation or insertion error occurs, the entire transaction is rolled back.
        """
        logger.info("Beginning atomic import of offline pipeline artifacts...")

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
                EvaluationMetricRecord(**item) for item in raw_eval_data.get("splits", [])
            ]

        metric_customer_ids = [record.customer_id for record in validated_metrics]
        if len(metric_customer_ids) != len(set(metric_customer_ids)):
            raise ValueError("Customer metrics contain duplicate customer IDs.")
        prediction_customer_ids = [record.customer_id for record in validated_predictions]
        if len(prediction_customer_ids) != len(set(prediction_customer_ids)):
            raise ValueError("Predictions contain duplicate customer IDs.")
        if raw_eval_data and raw_eval_data.get("model_run_id") != model_run_meta.model_run_id:
            raise ValueError("Evaluation artifact model_run_id does not match predictions artifact.")
        if any(record.snapshot_date != model_run_meta.cutoff_date for record in validated_metrics):
            raise ValueError("Customer metric snapshot_date must match the model run cutoff_date.")

        metric_keys = [
            (record.split_name, record.metric_name, record.is_baseline)
            for record in validated_eval_metrics
        ]
        if len(metric_keys) != len(set(metric_keys)):
            raise ValueError("Evaluation artifact contains duplicate split/metric records.")

        # 3. Perform atomic database ingestion inside a transaction
        report = ImportReport(status="in_progress")
        try:
            date_min = min(
                (r.last_purchase_date for r in validated_metrics if r.last_purchase_date),
                default=None,
            )
            dataset_display_name = (
                "UCI Online Retail Demo"
                if (self.owner_id == SYSTEM_OWNER_ID and self.dataset_id == DEFAULT_DATASET_ID)
                else self.dataset_id
            )
            ensure_workspace_and_dataset(
                self.db,
                owner_id=self.owner_id,
                dataset_id=self.dataset_id,
                name=dataset_display_name,
                source_filename=customers_metrics_file.name,
                currency=model_run_meta.currency,
                horizon_days=model_run_meta.horizon_days,
                date_max=model_run_meta.cutoff_date,
                dataset_status=model_run_meta.status,
            )
            _ = date_min

            # Step A: Prefetch & bulk upsert Customers and CustomerMetrics
            existing_customers = {
                row.customer_id: dict(row._mapping)
                for row in self.db.execute(
                    select(
                        Customer.customer_id,
                        Customer.name,
                        Customer.email,
                        Customer.country,
                        Customer.company,
                        Customer.status,
                        Customer.first_purchase_date,
                    ).where(
                        Customer.owner_id == self.owner_id,
                        Customer.dataset_id == self.dataset_id,
                        Customer.customer_id.in_(metric_customer_ids),
                    )
                )
            }

            existing_metrics = {
                row.customer_id: dict(row._mapping)
                for row in self.db.execute(
                    select(
                        CustomerMetric.customer_id,
                        CustomerMetric.frequency,
                        CustomerMetric.recency_days,
                        CustomerMetric.monetary_value,
                        CustomerMetric.historical_revenue,
                        CustomerMetric.total_orders,
                        CustomerMetric.last_purchase_date,
                        CustomerMetric.segment,
                        CustomerMetric.churn_risk,
                        CustomerMetric.churn_probability,
                        CustomerMetric.p_active,
                    ).where(
                        CustomerMetric.owner_id == self.owner_id,
                        CustomerMetric.dataset_id == self.dataset_id,
                        CustomerMetric.snapshot_date == model_run_meta.cutoff_date,
                        CustomerMetric.customer_id.in_(metric_customer_ids),
                    )
                )
            }

            customer_inserts: list[Dict[str, Any]] = []
            customer_updates: list[Dict[str, Any]] = []
            metric_inserts: list[Dict[str, Any]] = []
            now_utc = datetime.now(timezone.utc)

            for rec in validated_metrics:
                existing_cust = existing_customers.get(rec.customer_id)
                if existing_cust is None:
                    customer_inserts.append(
                        {
                            "owner_id": self.owner_id,
                            "dataset_id": self.dataset_id,
                            "customer_id": rec.customer_id,
                            "name": rec.name,
                            "email": rec.email,
                            "company": rec.company,
                            "country": rec.country,
                            "status": rec.status,
                            "first_purchase_date": rec.first_purchase_date,
                        }
                    )
                    report.customers_created += 1
                else:
                    # Offline exports intentionally leave unpopulated profile fields
                    # as null; preserve any values already supplied elsewhere.
                    update_row: Dict[str, Any] = {
                        "owner_id": self.owner_id,
                        "dataset_id": self.dataset_id,
                        "customer_id": rec.customer_id,
                        "updated_at": now_utc,
                    }
                    for field in (
                        "name",
                        "email",
                        "country",
                        "company",
                        "status",
                        "first_purchase_date",
                    ):
                        value = getattr(rec, field)
                        update_row[field] = value if value is not None else existing_cust[field]
                    customer_updates.append(update_row)
                    report.customers_updated += 1

                report.customers_processed += 1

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
                existing_metric = existing_metrics.get(rec.customer_id)
                if existing_metric is not None:
                    comparable_values = {
                        k: v
                        for k, v in metric_values.items()
                        if not (
                            k in {"segment", "churn_risk", "churn_probability", "p_active"}
                            and v is None
                        )
                    }
                    if not _matches_values(existing_metric, comparable_values):
                        raise ValueError(
                            f"Customer metric for '{rec.customer_id}' at "
                            f"{rec.snapshot_date.isoformat()} already exists with different values."
                        )
                else:
                    metric_inserts.append(
                        {
                            "owner_id": self.owner_id,
                            "dataset_id": self.dataset_id,
                            "customer_id": rec.customer_id,
                            "snapshot_date": rec.snapshot_date,
                            **metric_values,
                        }
                    )

                report.metrics_imported += 1
                report.total_historical_revenue += rec.historical_revenue

            for chunk in iter_chunks(customer_inserts):
                self.db.execute(insert(Customer), chunk)
            for chunk in iter_chunks(customer_updates):
                self.db.execute(update(Customer), chunk)
            for chunk in iter_chunks(metric_inserts):
                self.db.execute(insert(CustomerMetric), chunk)

            self.db.flush()

            # Step B: Ingest Model Run (Preserves historical runs)
            existing_run = self.db.get(
                ModelRun,
                (self.owner_id, model_run_meta.model_run_id),
            )
            training_cohort_size = (
                model_run_meta.training_cohort_size
                if model_run_meta.training_cohort_size is not None
                else len(validated_metrics)
            )
            if existing_run:
                existing_identity = (
                    existing_run.model_name,
                    existing_run.version,
                    existing_run.cutoff_date,
                    existing_run.horizon_days,
                    existing_run.data_source_version,
                    existing_run.policy_version,
                    existing_run.policy_status,
                    existing_run.currency,
                    existing_run.training_cohort_size,
                    existing_run.status,
                    json.loads(existing_run.evaluation_summary)
                    if existing_run.evaluation_summary
                    else None,
                )
                incoming_identity = (
                    model_run_meta.model_name,
                    model_run_meta.version,
                    model_run_meta.cutoff_date,
                    model_run_meta.horizon_days,
                    model_run_meta.data_source_version,
                    model_run_meta.policy_version,
                    model_run_meta.policy_status,
                    model_run_meta.currency,
                    training_cohort_size,
                    model_run_meta.status,
                    model_run_meta.evaluation_summary,
                )
                if existing_identity != incoming_identity:
                    raise ValueError(
                        f"Model run ID '{model_run_meta.model_run_id}' already exists "
                        "with different model metadata."
                    )
            else:
                eval_summary_str = (
                    json.dumps(model_run_meta.evaluation_summary)
                    if model_run_meta.evaluation_summary
                    else None
                )
                run_entity = ModelRun(
                    owner_id=self.owner_id,
                    dataset_id=self.dataset_id,
                    model_run_id=model_run_meta.model_run_id,
                    model_name=model_run_meta.model_name,
                    version=model_run_meta.version,
                    cutoff_date=model_run_meta.cutoff_date,
                    horizon_days=model_run_meta.horizon_days,
                    data_source_version=model_run_meta.data_source_version,
                    policy_version=model_run_meta.policy_version,
                    policy_status=model_run_meta.policy_status,
                    currency=model_run_meta.currency,
                    training_cohort_size=training_cohort_size,
                    status=model_run_meta.status,
                    evaluation_summary=eval_summary_str,
                )
                self.db.add(run_entity)
            self.db.flush()
            report.model_run_id = model_run_meta.model_run_id

            # Step C: Prefetch & bulk ingest Predictions (Idempotent per customer + model_run_id)
            known_customer_ids = set(existing_customers.keys()) | {
                row["customer_id"] for row in customer_inserts
            }
            missing_pred_lookup_ids = [
                cid for cid in prediction_customer_ids if cid not in known_customer_ids
            ]
            if missing_pred_lookup_ids:
                known_customer_ids.update(
                    self.db.scalars(
                        select(Customer.customer_id).where(
                            Customer.owner_id == self.owner_id,
                            Customer.dataset_id == self.dataset_id,
                            Customer.customer_id.in_(missing_pred_lookup_ids),
                        )
                    )
                )

            existing_predictions = {
                row.customer_id: dict(row._mapping)
                for row in self.db.execute(
                    select(
                        Prediction.customer_id,
                        Prediction.predicted_90d_revenue,
                        Prediction.predicted_orders,
                        Prediction.confidence_low,
                        Prediction.confidence_high,
                    ).where(
                        Prediction.owner_id == self.owner_id,
                        Prediction.dataset_id == self.dataset_id,
                        Prediction.model_run_id == model_run_meta.model_run_id,
                        Prediction.customer_id.in_(prediction_customer_ids),
                    )
                )
            }

            prediction_inserts: list[Dict[str, Any]] = []
            for pred in validated_predictions:
                if pred.customer_id not in known_customer_ids:
                    logger.warning(
                        "Skipping prediction for an unmatched customer (not present in customers table)."
                    )
                    report.unmatched_predictions_skipped += 1
                    continue

                prediction_values = {
                    "predicted_90d_revenue": pred.predicted_90d_revenue,
                    "predicted_orders": pred.predicted_orders,
                    "confidence_low": pred.confidence_low,
                    "confidence_high": pred.confidence_high,
                }
                existing_pred = existing_predictions.get(pred.customer_id)

                if existing_pred is not None:
                    if not _matches_values(existing_pred, prediction_values):
                        raise ValueError(
                            f"Prediction for customer '{pred.customer_id}' and model run "
                            f"'{model_run_meta.model_run_id}' already exists with different values."
                        )
                elif existing_run:
                    raise ValueError(
                        f"Model run '{model_run_meta.model_run_id}' is already published; "
                        f"prediction for customer '{pred.customer_id}' is missing."
                    )
                else:
                    prediction_inserts.append(
                        {
                            "owner_id": self.owner_id,
                            "dataset_id": self.dataset_id,
                            "customer_id": pred.customer_id,
                            "model_run_id": model_run_meta.model_run_id,
                            **prediction_values,
                        }
                    )

                report.predictions_imported += 1
                report.total_predicted_revenue += pred.predicted_90d_revenue

            for chunk in iter_chunks(prediction_inserts):
                self.db.execute(insert(Prediction), chunk)

            # Step D: Prefetch & bulk ingest Evaluation Metrics
            existing_eval_metrics = {
                (row.split_name, row.metric_name, row.is_baseline): dict(row._mapping)
                for row in self.db.execute(
                    select(
                        EvaluationMetric.split_name,
                        EvaluationMetric.metric_name,
                        EvaluationMetric.is_baseline,
                        EvaluationMetric.metric_value,
                        EvaluationMetric.sample_count,
                    ).where(
                        EvaluationMetric.owner_id == self.owner_id,
                        EvaluationMetric.model_run_id == model_run_meta.model_run_id,
                    )
                )
            }

            eval_inserts: list[Dict[str, Any]] = []
            for em in validated_eval_metrics:
                key = (em.split_name, em.metric_name, em.is_baseline)
                existing_em = existing_eval_metrics.get(key)

                if existing_em is not None:
                    if not _matches_values(
                        existing_em,
                        {
                            "metric_value": em.metric_value,
                            "sample_count": em.sample_count,
                        },
                    ):
                        raise ValueError(
                            f"Evaluation metric '{em.metric_name}' for split "
                            f"'{em.split_name}' already exists with different values."
                        )
                elif existing_run:
                    raise ValueError(
                        f"Model run '{model_run_meta.model_run_id}' is already published; "
                        f"evaluation metric '{em.metric_name}' for split '{em.split_name}' is missing."
                    )
                else:
                    eval_inserts.append(
                        {
                            "owner_id": self.owner_id,
                            "model_run_id": model_run_meta.model_run_id,
                            "split_name": em.split_name,
                            "metric_name": em.metric_name,
                            "metric_value": em.metric_value,
                            "sample_count": em.sample_count,
                            "is_baseline": em.is_baseline,
                        }
                    )

                report.eval_metrics_imported += 1

            for chunk in iter_chunks(eval_inserts):
                self.db.execute(insert(EvaluationMetric), chunk)

            # Commit the atomic transaction
            self.db.flush()
            if commit:
                self.db.commit()
                report.status = "success"
            else:
                report.status = "validated"
            logger.info(
                "Pipeline artifact import %s: customers=%s metrics=%s predictions=%s",
                report.status,
                report.customers_processed,
                report.metrics_imported,
                report.predictions_imported,
            )
            return report

        except Exception as exc:
            self.db.rollback()
            logger.error("Import failed and was rolled back (%s).", type(exc).__name__)
            raise
