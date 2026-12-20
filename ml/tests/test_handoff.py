import json

import pandas as pd

from handoff import write_m3_handoff


def test_m3_json_handoff_preserves_signed_values_and_source_ids(tmp_path):
    metrics = pd.DataFrame([{
        "customer_id": 12346,
        "cutoff_date": pd.Timestamp("2011-12-10"),
        "first_purchase_date": pd.Timestamp("2010-01-02"),
        "last_purchase_date": pd.Timestamp("2011-12-08"),
        "recency_days": 2,
        "frequency": 4,
        "avg_order_value": 12.5,
        "net_revenue": -4.25,
    }])
    predictions = pd.DataFrame([{
        "customer_id": 12346,
        "predicted_net_revenue_90d": -1.5,
    }])
    evaluation = pd.DataFrame([{
        "stage": "test", "model": "RandomForestRegressor", "mae": 8.0,
        "rmse": 10.0, "bias": -2.0, "zero_spend_share": 0.25,
        "n_customers": 4,
    }])
    metadata = {
        "model_version": "m2-rf-v1",
        "policy_version": "m2-cleaning-policy-proposed-v1",
        "model_name": "RandomForestRegressor",
        "prediction_cutoff": "2011-12-10",
        "horizon_days": 90,
        "run_id": "m2-rf-v2_12345678901234567890",
        "seed": 42,
        "code_commit": "abc123",
        "data_hash": "deadbeef",
        "sample_counts": {"train": 12, "validation": 4, "test": 4},
        "evaluation_summary": {"test_RandomForestRegressor": {"mae": 8.0}},
    }

    write_m3_handoff(metrics, predictions, evaluation, metadata, tmp_path)

    metric_rows = json.loads((tmp_path / "customers_metrics.json").read_text(encoding="utf-8"))
    prediction_data = json.loads((tmp_path / "predictions_90d.json").read_text(encoding="utf-8"))
    evaluation_data = json.loads((tmp_path / "model_evaluation.json").read_text(encoding="utf-8"))

    assert metric_rows[0]["customer_id"] == "12346"
    assert metric_rows[0]["historical_revenue"] == -4.25
    assert metric_rows[0]["monetary_value"] == 12.5
    assert prediction_data["model_run"]["model_run_id"] == "m2-rf-v2_12345678901234567890"
    assert prediction_data["model_run"]["run_id"] == "m2-rf-v2_12345678901234567890"
    assert prediction_data["model_run"]["policy_status"] == "approved"
    assert prediction_data["model_run"]["seed"] == 42
    assert prediction_data["model_run"]["code_commit"] == "abc123"
    assert prediction_data["model_run"]["data_hash"] == "deadbeef"
    assert prediction_data["predictions"][0]["signed_90d_forecast"] == -1.5
    assert prediction_data["predictions"][0]["cutoff"] == "2011-12-10"
    assert prediction_data["predictions"][0]["horizon"] == 90
    assert prediction_data["predictions"][0]["run_id"] == "m2-rf-v2_12345678901234567890"
    assert prediction_data["predictions"][0]["predicted_90d_revenue"] == -1.5
    assert evaluation_data["splits"][0]["split_name"] == "test"
    assert evaluation_data["splits"][0]["sample_count"] == 4


def test_m3_handoff_does_not_invent_customer_attributes(tmp_path):
    metrics = pd.DataFrame([{
        "customer_id": 42, "cutoff_date": "2011-12-10",
        "first_purchase_date": "2010-01-01", "last_purchase_date": "2011-12-01",
        "recency_days": 9, "frequency": 2, "avg_order_value": 5.0,
        "net_revenue": 10.0,
    }])
    predictions = pd.DataFrame([{"customer_id": 42, "predicted_net_revenue_90d": 7.0}])
    evaluation = pd.DataFrame([{
        "stage": "test", "model": "RandomForestRegressor", "mae": 1.0,
        "rmse": 1.0, "bias": 0.0, "zero_spend_share": 0.0,
        "n_customers": 1,
    }])
    metadata = {
        "model_version": "m2-rf-v1", "policy_version": "m2-cleaning-policy-proposed-v1",
        "model_name": "RandomForestRegressor",
        "prediction_cutoff": "2011-12-10", "horizon_days": 90,
        "sample_counts": {"train": 1, "validation": 1, "test": 1},
    }

    write_m3_handoff(metrics, predictions, evaluation, metadata, tmp_path)
    row = json.loads((tmp_path / "customers_metrics.json").read_text(encoding="utf-8"))[0]

    assert row["country"] is None
    assert row["status"] is None
    assert row["segment"] is None
    assert row["churn_risk"] is None
    assert "email" not in row and "company" not in row
