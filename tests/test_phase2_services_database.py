import os
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.exc import IntegrityError

from backend.app.core.config import Settings, settings
from backend.app.db.models import (
    Customer,
    CustomerMetric,
    EvaluationMetric,
    ModelRun,
    Prediction,
    UploadJob,
)
from backend.app.db.queries import (
    get_latest_model_run,
    resolve_workspace_scope,
)
from backend.app.schemas.upload import CsvColumnMapping
from backend.app.services.csv_upload_service import (
    _clean_transactions,
    preview_csv,
    suggest_column_mapping,
)
from backend.app.services.insights import (
    InsightCohortAggregates,
    generate_actionable_insights,
    generate_actionable_insights_from_aggregates,
)
from backend.app.services.segmentation import score_snapshot_metrics
from tests.test_backend_contract import backend_db

pytestmark = pytest.mark.integration


def test_csv_mapping_preview_and_cleaning_cover_delimiters_duplicates_and_bad_rows():
    mapping = suggest_column_mapping(["client_id", "purchased_at", "quantity", "unit_price"])
    assert mapping.customerId == "client_id"
    assert mapping.invoiceDate == "purchased_at"
    assert mapping.amountMode == "quantity_x_price"

    preview = preview_csv(
        "orders.csv",
        "client_id;date;amount\nA;2025-01-01;10\nB;2025-01-02;20\n",
    )
    assert preview.columns == ["client_id", "date", "amount"]
    assert preview.totalRows == 2

    import pandas as pd

    raw = pd.DataFrame(
        [
            {"customer": "A", "date": "2025-01-01", "amount": "10"},
            {"customer": "A", "date": "2025-01-01", "amount": "10"},
            {"customer": "", "date": "2025-01-01", "amount": "bad"},
            {"customer": "B", "date": "not-a-date", "amount": "4"},
        ]
    )
    clean, notes = _clean_transactions(
        raw,
        CsvColumnMapping(
            customerId="customer",
            invoiceDate="date",
            amountColumn="amount",
        ),
    )
    assert len(clean) == 1
    assert notes["duplicate_rows_removed"] == 1
    assert notes["dropped_missing_customer"] == 1
    assert notes["dropped_invalid_date"] == 1
    assert notes["dropped_invalid_amount"] == 1


def test_csv_cleaning_rejects_missing_mapping_and_empty_valid_rows():
    import pandas as pd

    with pytest.raises(ValueError, match="Amount / Total"):
        _clean_transactions(
            pd.DataFrame([{"customer": "A", "date": "2025-01-01"}]),
            CsvColumnMapping(customerId="customer", invoiceDate="date"),
        )

    with pytest.raises(ValueError, match="zero data rows"):
        _clean_transactions(
            pd.DataFrame(columns=["customer", "date", "amount"]),
            CsvColumnMapping(customerId="customer", invoiceDate="date", amountColumn="amount"),
        )

    with pytest.raises(ValueError, match="No valid rows"):
        _clean_transactions(
            pd.DataFrame([{"customer": "", "date": "bad", "amount": "bad"}]),
            CsvColumnMapping(customerId="customer", invoiceDate="date", amountColumn="amount"),
        )


def test_insight_engine_handles_empty_unclassified_zero_prediction_and_all_cohorts():
    assert generate_actionable_insights([], []) == []

    metric = CustomerMetric(
        customer_id="A",
        snapshot_date=date(2025, 1, 1),
        frequency=1,
        recency_days=200,
        historical_revenue=Decimal("10.00"),
    )
    assert generate_actionable_insights([metric], []) == []

    agg = InsightCohortAggregates(
        total_customers=5,
        total_pred=Decimal("0.00"),
        has_classifications=True,
        at_risk_count=1,
        at_risk_hist=Decimal("-10.00"),
        at_risk_pred=Decimal("0.00"),
        champ_count=1,
        champ_hist=Decimal("20.00"),
        champ_pred=Decimal("0.00"),
        prom_count=1,
        prom_hist=Decimal("30.00"),
        prom_pred=Decimal("0.00"),
        neg_count=1,
        neg_hist=Decimal("-10.00"),
        dormant_count=1,
        dormant_pred=Decimal("0.00"),
    )
    insights = generate_actionable_insights_from_aggregates(agg, currency="EUR")
    assert {item.id for item in insights} == {
        "INS-RETENTION-AT-RISK",
        "INS-EXPANSION-CHAMPIONS",
        "INS-GROWTH-PROMISING",
        "INS-RISK-NEGATIVE-NET",
        "INS-EFFICIENCY-DORMANT",
    }
    assert all("EUR" in item.description or "EUR" in item.impactEstimate for item in insights)


def test_scoring_is_non_destructive_without_overwrite_and_supports_rollback_style_flush(backend_db):
    _client, sessions = backend_db
    db = sessions()
    db.add(
        Customer(customer_id="score-customer", owner_id="score-user", dataset_id="score-data")
    )
    db.add(
        CustomerMetric(
            customer_id="score-customer",
            owner_id="score-user",
            dataset_id="score-data",
            snapshot_date=date(2025, 1, 1),
            frequency=5,
            recency_days=10,
            historical_revenue=Decimal("100.00"),
            segment="Source Segment",
            churn_risk="low",
        )
    )
    db.commit()

    assert (
        score_snapshot_metrics(
            db,
            owner_id="score-user",
            dataset_id="score-data",
            commit=False,
        )
        == 1
    )
    db.rollback()
    row = db.scalar(select(CustomerMetric).where(CustomerMetric.customer_id == "score-customer"))
    assert row.segment == "Source Segment"
    assert row.churn_risk == "low"
    assert row.churn_probability is None

    assert (
        score_snapshot_metrics(
            db,
            owner_id="score-user",
            dataset_id="score-data",
            overwrite=True,
        )
        == 1
    )
    row = db.scalar(select(CustomerMetric).where(CustomerMetric.customer_id == "score-customer"))
    assert row.segment == "Champions"
    db.close()


def test_postgres_constraints_defaults_relationships_and_cascade_delete(backend_db):
    _client, sessions = backend_db
    db = sessions()
    customer = Customer(owner_id="db-user", dataset_id="db-data", customer_id="db-customer")
    run = ModelRun(
        owner_id="db-user",
        dataset_id="db-data",
        model_run_id="db-run",
        model_name="test",
        version="1",
        cutoff_date=date(2025, 1, 1),
    )
    db.add_all([customer, run])
    db.flush()
    db.add_all(
        [
            CustomerMetric(
                owner_id="db-user",
                dataset_id="db-data",
                customer_id="db-customer",
                snapshot_date=date(2025, 1, 1),
            ),
            Prediction(
                owner_id="db-user",
                dataset_id="db-data",
                customer_id="db-customer",
                model_run_id="db-run",
                predicted_90d_revenue=Decimal("12.34"),
            ),
            EvaluationMetric(
                owner_id="db-user",
                model_run_id="db-run",
                split_name="test",
                metric_name="MAE",
                metric_value=Decimal("1.00"),
                sample_count=1,
            ),
        ]
    )
    db.commit()

    metric = db.scalar(select(CustomerMetric).where(CustomerMetric.customer_id == "db-customer"))
    assert metric.frequency == 0
    assert metric.monetary_value == Decimal("0.00")
    assert metric.customer.customer_id == "db-customer"
    assert db.scalar(select(EvaluationMetric.is_baseline)) is False

    db.add(
        CustomerMetric(
            owner_id="db-user",
            dataset_id="db-data",
            customer_id="db-customer",
            snapshot_date=date(2025, 1, 1),
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()

    db.delete(customer)
    db.commit()
    assert db.scalar(select(CustomerMetric).where(CustomerMetric.customer_id == "db-customer")) is None
    assert db.scalar(select(Prediction).where(Prediction.customer_id == "db-customer")) is None
    db.close()


def test_query_helpers_choose_user_workspace_then_system_fallback(backend_db):
    _client, sessions = backend_db
    db = sessions()
    db.add(
        ModelRun(
            owner_id="query-user",
            dataset_id="user-data",
            model_run_id="user-run",
            model_name="test",
            version="1",
            cutoff_date=date(2025, 1, 1),
            horizon_days=30,
        )
    )
    db.add(
        ModelRun(
            model_run_id="system-run",
            model_name="test",
            version="1",
            cutoff_date=date(2025, 1, 1),
        )
    )
    db.commit()

    assert resolve_workspace_scope(db, "query-user") == ("query-user", "user-data")
    assert get_latest_model_run(db, owner_id="query-user", dataset_id="user-data", horizon_days=90) is None
    assert resolve_workspace_scope(db, "missing-user") == ("system", "default")
    db.close()


def test_migrated_schema_preserves_documented_nullable_and_default_contracts():
    test_url = os.environ.get("TEST_DATABASE_URL")
    if not test_url:
        pytest.skip("Phase 2 migration assertions require explicit TEST_DATABASE_URL")

    engine = create_engine(Settings.normalize_postgres_url(test_url))
    inspector = inspect(engine)
    customer_columns = {column["name"]: column for column in inspector.get_columns("customers")}
    evaluation_columns = {
        column["name"]: column for column in inspector.get_columns("evaluation_metrics")
    }
    assert customer_columns["status"]["nullable"] is True
    assert customer_columns["status"]["default"] is None
    assert evaluation_columns["is_baseline"]["nullable"] is False
    assert "false" in str(evaluation_columns["is_baseline"]["default"]).lower()
    assert {table for table in inspector.get_table_names()} >= {
        "customers",
        "customer_metrics",
        "model_runs",
        "predictions",
        "evaluation_metrics",
        "upload_jobs",
    }
    engine.dispose()
