import json
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from backend.app.api.routes.model_evaluation import get_model_evaluation
from backend.app.db.models import (
    Customer,
    CustomerMetric,
    EvaluationMetric,
    ModelRun,
    Prediction,
)
from backend.app.db.session import Base
from backend.app.services.importer import PipelineImporter


@pytest.fixture
def db_session(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'backend-test.db'}")
    Base.metadata.create_all(bind=engine)
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = test_sessions()
    try:
        yield db
    finally:
        db.close()
        engine.dispose()


def create_artifacts(tmp_path):
    metrics_path = tmp_path / "metrics.json"
    predictions_path = tmp_path / "predictions.json"
    evaluation_path = tmp_path / "evaluation.json"

    metrics_path.write_text(
        json.dumps(
            [
                {
                    "customer_id": "known-customer",
                    "snapshot_date": "2021-02-01",
                    "frequency": 2,
                    "recency_days": 4,
                    "monetary_value": "-4.555",
                    "historical_revenue": "-12.345",
                    "total_orders": 2,
                }
            ]
        ),
        encoding="utf-8",
    )
    predictions_path.write_text(
        json.dumps(
            {
                "model_run": {
                    "model_run_id": "immutable-run",
                    "model_name": "Regression",
                    "version": "v1",
                    "cutoff_date": "2021-02-01",
                    "horizon_days": 90,
                },
                "predictions": [
                    {
                        "customer_id": "known-customer",
                        "predicted_90d_revenue": "-1.235",
                        "confidence_low": "-3.333",
                    },
                    {
                        "customer_id": "missing-customer-id",
                        "predicted_90d_revenue": "5.00",
                    },
                ],
            }
        ),
        encoding="utf-8",
    )
    evaluation_path.write_text(
        json.dumps(
            {
                "splits": [
                    {
                        "split_name": "test",
                        "metric_name": "RandomForestRegressor.MAE",
                        "metric_value": "20.00004",
                        "sample_count": 10,
                    },
                    {
                        "split_name": "test",
                        "metric_name": "baseline_prev90.MAE",
                        "metric_value": "25.0000",
                        "sample_count": 10,
                        "is_baseline": True,
                    },
                    {
                        "split_name": "test",
                        "metric_name": "RandomForestRegressor.RMSE",
                        "metric_value": "40.0000",
                        "sample_count": 10,
                    },
                    {
                        "split_name": "test",
                        "metric_name": "baseline_prev90.RMSE",
                        "metric_value": "50.0000",
                        "sample_count": 10,
                        "is_baseline": True,
                    },
                    {
                        "split_name": "test",
                        "metric_name": "RandomForestRegressor.Bias",
                        "metric_value": "-5.0000",
                        "sample_count": 10,
                    },
                    {
                        "split_name": "test",
                        "metric_name": "RandomForestRegressor.Pearson_R",
                        "metric_value": "0.8500",
                        "sample_count": 10,
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    return metrics_path, predictions_path, evaluation_path


def test_import_is_repeatable_and_rejects_changes_to_published_outputs(
    db_session, tmp_path, caplog
):
    metrics_path, predictions_path, evaluation_path = create_artifacts(tmp_path)
    importer = PipelineImporter(db_session)

    first_report = importer.import_from_files(
        metrics_path, predictions_path, evaluation_path
    )
    second_report = importer.import_from_files(
        metrics_path, predictions_path, evaluation_path
    )

    assert first_report.status == second_report.status == "success"
    assert second_report.unmatched_predictions_skipped == 1
    assert db_session.scalar(select(func.count(Customer.customer_id))) == 1
    assert db_session.scalar(select(func.count(CustomerMetric.id))) == 1
    assert db_session.scalar(select(func.count(Prediction.id))) == 1
    assert db_session.scalar(select(func.count(EvaluationMetric.id))) == 6
    assert db_session.scalar(select(CustomerMetric.monetary_value)) == Decimal("-4.56")
    assert db_session.scalar(select(CustomerMetric.historical_revenue)) == Decimal("-12.35")
    assert db_session.scalar(select(Prediction.predicted_90d_revenue)) == Decimal("-1.24")
    assert db_session.scalar(select(Prediction.confidence_low)) == Decimal("-3.33")
    assert "missing-customer-id" not in caplog.text

    prediction_data = json.loads(predictions_path.read_text(encoding="utf-8"))
    prediction_data["predictions"][0]["predicted_90d_revenue"] = "-7.00"
    predictions_path.write_text(json.dumps(prediction_data), encoding="utf-8")
    with pytest.raises(ValueError, match="Prediction already exists with different values"):
        importer.import_from_files(metrics_path, predictions_path, evaluation_path)
    assert db_session.scalar(select(Prediction.predicted_90d_revenue)) == Decimal("-1.24")

    prediction_data["predictions"][0]["predicted_90d_revenue"] = "-1.235"
    predictions_path.write_text(json.dumps(prediction_data), encoding="utf-8")
    metric_data = json.loads(metrics_path.read_text(encoding="utf-8"))
    metric_data[0]["historical_revenue"] = "-30.00"
    metrics_path.write_text(json.dumps(metric_data), encoding="utf-8")
    with pytest.raises(ValueError, match="Customer metric already exists with different values"):
        importer.import_from_files(metrics_path, predictions_path, evaluation_path)
    assert db_session.scalar(select(CustomerMetric.historical_revenue)) == Decimal("-12.35")

    metric_data[0]["historical_revenue"] = "-12.345"
    metrics_path.write_text(json.dumps(metric_data), encoding="utf-8")
    evaluation_data = json.loads(evaluation_path.read_text(encoding="utf-8"))
    evaluation_data["splits"][0]["metric_value"] = "21.00"
    evaluation_path.write_text(json.dumps(evaluation_data), encoding="utf-8")
    with pytest.raises(ValueError, match="Evaluation metric already exists with different values"):
        importer.import_from_files(metrics_path, predictions_path, evaluation_path)
    assert (
        db_session.scalar(
            select(EvaluationMetric.metric_value).where(
                EvaluationMetric.metric_name == "RandomForestRegressor.MAE"
            )
        )
        == Decimal("20.0000")
    )

    evaluation_data["splits"][0]["metric_value"] = "20.00004"
    evaluation_path.write_text(json.dumps(evaluation_data), encoding="utf-8")
    prediction_data["model_run"]["version"] = "v2"
    predictions_path.write_text(json.dumps(prediction_data), encoding="utf-8")
    with pytest.raises(ValueError, match="Model run already exists with different values"):
        importer.import_from_files(metrics_path, predictions_path, evaluation_path)
    assert db_session.get(ModelRun, "immutable-run").version == "v1"


def test_evaluation_comparison_only_uses_measured_mae_and_rmse_baselines(db_session):
    db_session.add(
        ModelRun(
            model_run_id="evaluation-run",
            model_name="Regression",
            version="v1",
            cutoff_date=date(2021, 2, 1),
            horizon_days=90,
            data_source_version="test",
            status="completed",
        )
    )
    db_session.flush()
    db_session.add_all(
        [
            EvaluationMetric(
                model_run_id="evaluation-run",
                split_name="test",
                metric_name="RandomForestRegressor.MAE",
                metric_value=Decimal("20"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="evaluation-run",
                split_name="test",
                metric_name="baseline_prev90.MAE",
                metric_value=Decimal("25"),
                sample_count=10,
                is_baseline=True,
            ),
            EvaluationMetric(
                model_run_id="evaluation-run",
                split_name="test",
                metric_name="RandomForestRegressor.RMSE",
                metric_value=Decimal("40"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="evaluation-run",
                split_name="test",
                metric_name="baseline_prev90.RMSE",
                metric_value=Decimal("50"),
                sample_count=10,
                is_baseline=True,
            ),
            EvaluationMetric(
                model_run_id="evaluation-run",
                split_name="test",
                metric_name="RandomForestRegressor.Bias",
                metric_value=Decimal("-5"),
                sample_count=10,
                is_baseline=False,
            ),
            EvaluationMetric(
                model_run_id="evaluation-run",
                split_name="test",
                metric_name="RandomForestRegressor.Pearson_R",
                metric_value=Decimal("0.85"),
                sample_count=10,
                is_baseline=False,
            ),
        ]
    )
    db_session.commit()

    response = get_model_evaluation(db_session)

    assert [metric.metric for metric in response.comparison] == ["MAE", "RMSE"]
    assert [metric.improvementPct for metric in response.comparison] == [20.0, 20.0]
