import json
import os
import uuid
from datetime import date
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import Settings, settings
from backend.app.db.base import Base
from backend.app.db.models import (
    DEFAULT_DATASET_ID,
    SYSTEM_OWNER_ID,
    Customer,
    CustomerMetric,
    EvaluationMetric,
    ModelRun,
    Prediction,
)
from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.db.session import get_db
from backend.app.main import app
from backend.app.services.importer import PipelineImporter


@pytest.fixture
def backend_db():
    test_db_url = os.environ.get("TEST_DATABASE_URL") or settings.database_url
    normalized_url = Settings.normalize_postgres_url(test_db_url)
    schema_name = f"test_valora_{uuid.uuid4().hex[:12]}"

    admin_engine = create_engine(normalized_url)
    with admin_engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema_name}"'))

    engine = create_engine(
        normalized_url,
        connect_args={"options": f"-csearch_path={schema_name}"},
    )
    Base.metadata.create_all(bind=engine)
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def override_get_db():
        db = test_sessions()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id="test-contract-user",
        role="authenticated",
    )
    try:
        with TestClient(app) as test_client:
            yield test_client, test_sessions
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        engine.dispose()
        with admin_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema_name}" CASCADE'))
        admin_engine.dispose()


def insert_customer_history(test_sessions):
    db = test_sessions()
    db.add_all(
        [
            Customer(customer_id="1001", country="United Kingdom"),
            Customer(customer_id="1002", country="France"),
        ]
    )
    db.add_all(
        [
            CustomerMetric(
                customer_id="1001",
                snapshot_date=date(2021, 1, 1),
                frequency=1,
                recency_days=20,
                monetary_value=Decimal("10.00"),
                historical_revenue=Decimal("10.00"),
                total_orders=1,
                segment="Legacy",
            ),
            CustomerMetric(
                customer_id="1001",
                snapshot_date=date(2021, 2, 1),
                frequency=2,
                recency_days=5,
                monetary_value=Decimal("15.00"),
                historical_revenue=Decimal("-20.00"),
                total_orders=2,
            ),
            CustomerMetric(
                customer_id="1002",
                snapshot_date=date(2021, 2, 1),
                frequency=1,
                recency_days=12,
                monetary_value=Decimal("30.00"),
                historical_revenue=Decimal("100.00"),
                total_orders=1,
            ),
        ]
    )
    db.add_all(
        [
            ModelRun(
                model_run_id="older",
                model_name="Model",
                version="1",
                cutoff_date=date(2021, 1, 1),
                horizon_days=90,
                training_cohort_size=1,
            ),
            ModelRun(
                model_run_id="current",
                model_name="Model",
                version="2",
                cutoff_date=date(2021, 2, 1),
                horizon_days=90,
                training_cohort_size=2,
                policy_version="policy-v1",
                policy_status="proposed",
                currency="GBP",
            ),
        ]
    )
    db.flush()
    db.add_all(
        [
            Prediction(
                customer_id="1001",
                model_run_id="older",
                predicted_90d_revenue=Decimal("50.00"),
            ),
            Prediction(
                customer_id="1001",
                model_run_id="current",
                predicted_90d_revenue=Decimal("-3.25"),
            ),
        ]
    )
    db.add_all(
        [
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="RandomForestRegressor.MAE",
                metric_value=Decimal("20.00"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="baseline_prev90.MAE",
                metric_value=Decimal("25.00"),
                sample_count=10,
                is_baseline=True,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="RandomForestRegressor.RMSE",
                metric_value=Decimal("40.00"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="baseline_prev90.RMSE",
                metric_value=Decimal("50.00"),
                sample_count=10,
                is_baseline=True,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="RandomForestRegressor.Bias",
                metric_value=Decimal("-5.00"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="baseline_prev90.Bias",
                metric_value=Decimal("-10.00"),
                sample_count=10,
                is_baseline=True,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="RandomForestRegressor.zero_spend_share",
                metric_value=Decimal("0.50"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="current",
                split_name="test",
                metric_name="baseline_prev90.zero_spend_share",
                metric_value=Decimal("0.50"),
                sample_count=10,
                is_baseline=True,
            ),
        ]
    )
    db.commit()
    db.close()


def test_customer_list_uses_only_latest_snapshot_and_run(backend_db):
    client, test_sessions = backend_db
    insert_customer_history(test_sessions)

    response = client.get("/api/v1/customers?pageSize=10")

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 2
    assert len(payload["items"]) == 2
    by_id = {item["id"]: item for item in payload["items"]}
    assert by_id["1001"]["historicalRevenue"] == -20.0
    assert by_id["1001"]["predictedClv"] == -3.25
    assert by_id["1001"]["segment"] is None
    assert by_id["1001"]["churnProbability"] is None
    assert by_id["1002"]["predictedClv"] is None


def test_summary_uses_measured_values_and_leaves_unavailable_data_empty(backend_db):
    client, test_sessions = backend_db
    insert_customer_history(test_sessions)

    response = client.get("/api/v1/summary")

    assert response.status_code == 200
    payload = response.json()
    assert payload["currency"] == "GBP"
    assert payload["cutoffDate"] == "2021-02-01"
    assert payload["totalCustomers"] == 2
    assert payload["historicalRevenue"] == 80.0
    assert payload["predictedClvTotal"] == -3.25
    assert payload["averageClv"] == -3.25
    assert payload["repeatPurchaseRate"] == 50.0
    assert payload["highValueCount"] is None
    assert payload["atRiskCount"] is None
    assert payload["trajectory"] == []
    assert payload["actionableInsights"] == []
    assert payload["modelMetadata"]["policyStatus"] == "proposed"


def test_model_evaluation_compares_only_observed_baseline_metrics(backend_db):
    client, test_sessions = backend_db
    insert_customer_history(test_sessions)

    response = client.get("/api/v1/model/evaluation")

    assert response.status_code == 200
    payload = response.json()
    assert payload["modelRunId"] == "current"
    assert payload["currency"] == "GBP"
    assert payload["policyVersion"] == "policy-v1"
    assert payload["comparison"] == [
        {
            "metric": "MAE",
            "baselineName": "baseline_prev90",
            "baseline": 25.0,
            "model": 20.0,
            "improvementPct": 20.0,
        },
        {
            "metric": "RMSE",
            "baselineName": "baseline_prev90",
            "baseline": 50.0,
            "model": 40.0,
            "improvementPct": 20.0,
        },
    ]


def test_invalid_customer_query_returns_safe_contract_error(backend_db):
    client, _ = backend_db

    response = client.get("/api/v1/customers?page=0")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert response.json()["error"]["field"] == "query.page"
    assert "detail" not in response.json()


@pytest.fixture
def signed_artifacts(tmp_path):
    metrics_path = tmp_path / "metrics.json"
    predictions_path = tmp_path / "predictions.json"
    evaluation_path = tmp_path / "evaluation.json"
    metrics_path.write_text(
        json.dumps(
            [
                {
                    "customer_id": "source-1",
                    "snapshot_date": "2011-12-10",
                    "frequency": 2,
                    "recency_days": 4,
                    "monetary_value": 15.5,
                    "historical_revenue": -12.75,
                    "total_orders": 2,
                    "country": None,
                    "status": None,
                    "segment": None,
                    "churn_risk": None,
                }
            ]
        ),
        encoding="utf-8",
    )
    predictions_path.write_text(
        json.dumps(
            {
                "model_run": {
                    "model_run_id": "signed-run",
                    "model_name": "Regression",
                    "version": "v1",
                    "cutoff_date": "2011-12-10",
                    "horizon_days": 90,
                    "policy_version": "policy-v1",
                    "policy_status": "proposed",
                    "currency": "GBP",
                },
                "predictions": [
                    {"customer_id": "source-1", "predicted_90d_revenue": "-4.255"}
                ],
            }
        ),
        encoding="utf-8",
    )
    evaluation_path.write_text(
        json.dumps({"model_run_id": "signed-run", "splits": []}),
        encoding="utf-8",
    )
    return metrics_path, predictions_path, evaluation_path


@pytest.mark.parametrize(
    "case,message",
    [
        ("customers", "metrics contain duplicate"),
        ("predictions", "Predictions contain duplicate"),
        ("date", "snapshot_date must match"),
        ("run", "model_run_id does not match"),
        ("scores", "duplicate split/metric"),
    ],
)
def test_import_rejects_inconsistent_artifacts_before_db_access(signed_artifacts, case, message):
    metrics, predictions, evaluation = [
        json.loads(path.read_text(encoding="utf-8")) for path in signed_artifacts
    ]
    if case == "customers":
        metrics *= 2
    elif case == "predictions":
        predictions["predictions"] *= 2
    elif case == "date":
        metrics[0]["snapshot_date"] = "2011-12-11"
    elif case == "run":
        evaluation["model_run_id"] = "other"
    else:
        evaluation["splits"] = [
            dict(split_name="test", metric_name="MAE", metric_value=1, sample_count=5)
        ] * 2
    for path, data in zip(signed_artifacts, (metrics, predictions, evaluation)):
        path.write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(ValueError, match=message):
        PipelineImporter(None).import_from_files(*signed_artifacts)


def test_published_evaluation_is_immutable(backend_db, signed_artifacts):
    _, sessions = backend_db
    score = dict(split_name="test", metric_name="MAE", metric_value=2, sample_count=5)

    def publish(importer):
        payload = {"model_run_id": "signed-run", "splits": [score]}
        signed_artifacts[2].write_text(json.dumps(payload), encoding="utf-8")
        return importer.import_from_files(*signed_artifacts)

    with sessions() as db:
        importer = PipelineImporter(db)
        assert publish(importer).eval_metrics_imported == 1
        assert publish(importer).status == "success"
        score["metric_value"] = 3
        with pytest.raises(ValueError, match="already exists with different values"):
            publish(importer)
        score["metric_name"] = "RMSE"
        with pytest.raises(ValueError, match="already published"):
            publish(importer)
        assert db.scalars(select(EvaluationMetric.metric_value)).all() == [Decimal("2")]


def test_import_preserves_signed_values_and_dry_run_does_not_commit(backend_db, signed_artifacts):
    _, test_sessions = backend_db
    metrics_path, predictions_path, evaluation_path = signed_artifacts

    db = test_sessions()
    report = PipelineImporter(db).import_from_files(
        metrics_path,
        predictions_path,
        evaluation_path,
        commit=False,
    )
    assert report.status == "validated"
    db.rollback()
    assert db.scalar(select(func.count(Customer.customer_id))) == 0
    db.close()

    db = test_sessions()
    report = PipelineImporter(db).import_from_files(
        metrics_path,
        predictions_path,
        evaluation_path,
    )
    assert report.status == "success"
    assert report.total_historical_revenue == -12.75
    assert report.total_predicted_revenue == Decimal("-4.26")
    assert db.get(Customer, (SYSTEM_OWNER_ID, DEFAULT_DATASET_ID, "source-1")).status is None
    assert db.scalar(select(CustomerMetric.historical_revenue)) == Decimal("-12.75")
    assert db.scalar(select(Prediction.predicted_90d_revenue)) == Decimal("-4.26")
    run = db.get(ModelRun, (SYSTEM_OWNER_ID, "signed-run"))
    assert run.policy_version == "policy-v1"
    assert run.policy_status == "proposed"
    assert run.currency == "GBP"
    db.close()


def test_import_is_idempotent_and_rejects_changes_to_published_run(backend_db, tmp_path):
    _, test_sessions = backend_db
    metrics_path = tmp_path / "metrics.json"
    predictions_path = tmp_path / "predictions.json"
    metrics_path.write_text(
        json.dumps(
            [
                {
                    "customer_id": "source-1",
                    "snapshot_date": "2011-12-10",
                    "frequency": 2,
                    "recency_days": 4,
                    "monetary_value": 15.5,
                    "historical_revenue": -12.75,
                    "total_orders": 2,
                }
            ]
        ),
        encoding="utf-8",
    )
    prediction_payload = {
        "model_run": {
            "model_run_id": "immutable-run",
            "model_name": "Regression",
            "version": "v1",
            "cutoff_date": "2011-12-10",
            "horizon_days": 90,
        },
        "predictions": [
            {"customer_id": "source-1", "predicted_90d_revenue": "-4.255"}
        ],
    }
    predictions_path.write_text(json.dumps(prediction_payload), encoding="utf-8")

    db = test_sessions()
    importer = PipelineImporter(db)
    importer.import_from_files(metrics_path, predictions_path)
    report = importer.import_from_files(metrics_path, predictions_path)
    assert report.status == "success"
    assert db.scalar(select(func.count(Prediction.id))) == 1

    prediction_payload["predictions"][0]["predicted_90d_revenue"] = "-7.00"
    predictions_path.write_text(json.dumps(prediction_payload), encoding="utf-8")
    with pytest.raises(ValueError, match="already exists with different values"):
        importer.import_from_files(metrics_path, predictions_path)
    db.rollback()
    assert db.scalar(select(Prediction.predicted_90d_revenue)) == Decimal("-4.26")
    db.rollback()

    metrics_payload = json.loads(metrics_path.read_text(encoding="utf-8"))
    metrics_payload[0]["historical_revenue"] = "-30.00"
    metrics_path.write_text(json.dumps(metrics_payload), encoding="utf-8")
    with pytest.raises(ValueError, match="Customer metric .* already exists with different values"):
        importer.import_from_files(metrics_path, predictions_path)
    db.rollback()
    assert db.scalar(select(CustomerMetric.historical_revenue)) == Decimal("-12.75")
    db.close()


def test_import_logs_unmatched_predictions_without_customer_identifiers(
    backend_db, tmp_path, caplog
):
    _, test_sessions = backend_db
    metrics_path = tmp_path / "metrics.json"
    predictions_path = tmp_path / "predictions.json"
    metrics_path.write_text(
        json.dumps(
            [
                {
                    "customer_id": "known-customer",
                    "snapshot_date": "2011-12-10",
                    "frequency": 1,
                    "recency_days": 0,
                    "monetary_value": 5,
                    "historical_revenue": 5,
                    "total_orders": 1,
                }
            ]
        ),
        encoding="utf-8",
    )
    predictions_path.write_text(
        json.dumps(
            {
                "model_run": {
                    "model_run_id": "unmatched-run",
                    "model_name": "Regression",
                    "version": "v1",
                    "cutoff_date": "2011-12-10",
                },
                "predictions": [
                    {"customer_id": "sensitive-customer-id", "predicted_90d_revenue": 3}
                ],
            }
        ),
        encoding="utf-8",
    )

    db = test_sessions()
    report = PipelineImporter(db).import_from_files(metrics_path, predictions_path)
    assert report.unmatched_predictions_skipped == 1
    assert "unmatched customer" in caplog.text
    assert "sensitive-customer-id" not in caplog.text
    db.close()


def test_import_does_not_clear_existing_customer_attributes_when_source_is_null(
    backend_db, tmp_path
):
    _, test_sessions = backend_db
    metrics_path = tmp_path / "metrics.json"
    predictions_path = tmp_path / "predictions.json"
    metrics_path.write_text(
        json.dumps(
            [
                {
                    "customer_id": "known-customer",
                    "snapshot_date": "2011-12-10",
                    "frequency": 1,
                    "recency_days": 0,
                    "monetary_value": 5,
                    "historical_revenue": 5,
                    "total_orders": 1,
                    "name": None,
                    "email": None,
                    "company": None,
                    "country": None,
                    "status": None,
                    "first_purchase_date": None,
                }
            ]
        ),
        encoding="utf-8",
    )
    predictions_path.write_text(
        json.dumps(
            {
                "model_run": {
                    "model_run_id": "preserve-profile-run",
                    "model_name": "Regression",
                    "version": "v1",
                    "cutoff_date": "2011-12-10",
                },
                "predictions": [
                    {"customer_id": "known-customer", "predicted_90d_revenue": 3}
                ],
            }
        ),
        encoding="utf-8",
    )

    db = test_sessions()
    db.add(
        Customer(
            customer_id="known-customer",
            name="Known Name",
            email="known@example.test",
            company="Known Company",
            country="United Kingdom",
            status="active",
            first_purchase_date=date(2010, 1, 1),
        )
    )
    db.commit()

    PipelineImporter(db).import_from_files(metrics_path, predictions_path)

    customer = db.get(Customer, (SYSTEM_OWNER_ID, DEFAULT_DATASET_ID, "known-customer"))
    assert customer.name == "Known Name"
    assert customer.email == "known@example.test"
    assert customer.company == "Known Company"
    assert customer.country == "United Kingdom"
    assert customer.status == "active"
    assert customer.first_purchase_date == date(2010, 1, 1)
    db.close()


def test_empty_database_returns_clean_empty_responses_without_fabrication(backend_db):
    client, _ = backend_db

    summary_res = client.get("/api/v1/summary")
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["totalCustomers"] == 0
    assert summary["historicalRevenue"] is None
    assert summary["predictedClvTotal"] is None
    assert summary["kpis"] == []
    assert summary["modelMetadata"] is None

    customers_res = client.get("/api/v1/customers")
    assert customers_res.status_code == 200
    customers = customers_res.json()
    assert customers["items"] == []
    assert customers["total"] == 0
    assert customers["totalPages"] == 0

    eval_res = client.get("/api/v1/model/evaluation")
    assert eval_res.status_code == 200
    eval_payload = eval_res.json()
    assert eval_payload["status"] == "not_available"
    assert eval_payload["splits"] == {}
    assert eval_payload["comparison"] == []


def test_customer_search_sort_detail_and_404_contract(backend_db):
    client, test_sessions = backend_db
    db = test_sessions()
    db.add(Customer(customer_id="CUST-ALPHA", name="Alice Johnson", country="United Kingdom"))
    db.commit()
    db.close()

    insert_customer_history(test_sessions)

    # Case-insensitive search matches Alice Johnson across mixed casing
    search_res = client.get("/api/v1/customers?q=aLiCe")
    assert search_res.status_code == 200
    search_payload = search_res.json()
    assert search_payload["total"] == 1
    assert search_payload["items"][0]["id"] == "CUST-ALPHA"

    # Sorting ascending by historicalRevenue orders -20.0 before 100.0
    sort_res = client.get("/api/v1/customers?sort=historicalRevenue&dir=asc&pageSize=10")
    assert sort_res.status_code == 200
    sort_ids = [item["id"] for item in sort_res.json()["items"] if item["historicalRevenue"] is not None]
    assert sort_ids == ["1001", "1002"]

    # Detail keeps pActive null when neither p_active nor churn_probability was calculated
    detail_res = client.get("/api/v1/customers/1001")
    assert detail_res.status_code == 200
    assert detail_res.json()["rfm"]["pActive"] is None

    # Unknown customer returns structured 404 contract error
    missing_res = client.get("/api/v1/customers/DOES-NOT-EXIST")
    assert missing_res.status_code == 404
    assert missing_res.json()["error"]["code"] == "CUSTOMER_NOT_FOUND"
    assert missing_res.json()["error"]["field"] == "customer_id"
