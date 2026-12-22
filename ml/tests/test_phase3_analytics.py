"""Phase 3 coverage for offline signed CLV analytics and model evaluation."""

import numpy as np
import pandas as pd
import pytest

import clean
import config
import features
import modeling


def _labelled_frame():
    rows = []
    for customer_number in range(8):
        for order_number in range(2):
            rows.append(
                (
                    customer_number,
                    f"i{customer_number}-{order_number}",
                    pd.Timestamp("2011-01-01") + pd.Timedelta(days=customer_number * 3 + order_number),
                    float(customer_number + order_number + 1),
                    False,
                )
            )
    rows.extend(
        [
            (0, "return", pd.Timestamp("2011-01-20"), -3.0, True),
            (0, "future", pd.Timestamp("2011-04-10"), -5.0, True),
            (99, "observation-end", pd.Timestamp("2011-05-03"), 1.0, False),
        ]
    )
    lines = pd.DataFrame(rows, columns=["customer_id", "invoice", "invoice_date", "line_revenue", "is_cancellation"])
    return lines


def test_signed_line_revenue_preserves_negative_returns_and_zero_values():
    assert clean.signed_line_revenue(2, 10, False) == 20
    assert clean.signed_line_revenue(2, 10, True) == -20
    assert clean.signed_line_revenue(-2, 10, True) == -20
    assert clean.signed_line_revenue(0, 10, False) == 0


def test_pipeline_snapshot_keeps_signed_target_and_target_purchase_semantics():
    snapshot = features.build_snapshot(_labelled_frame(), pd.Timestamp("2011-02-01"), 90).set_index("customer_id")
    assert snapshot.loc[0, "net_revenue"] < snapshot.loc[0, "sales_revenue"]
    assert snapshot.loc[0, "target_net_revenue_90d"] == -5.0
    assert not bool(snapshot.loc[0, "target_has_purchase_90d"])


def test_pipeline_metrics_reject_invalid_evaluation_vectors():
    with pytest.raises(ValueError):
        modeling.metrics(pd.Series([1.0, 2.0]), pd.Series([1.0]))
    with pytest.raises(ValueError):
        modeling.metrics(pd.Series([np.nan]), pd.Series([1.0]))


def test_pipeline_random_forest_candidates_train_and_preserve_prediction_shape(monkeypatch):
    monkeypatch.setenv("ML_N_JOBS", "1")
    lines = _labelled_frame()
    labelled = features.build_labelled(lines, [pd.Timestamp("2011-02-01")])
    models = modeling.fit_model_candidates(labelled)
    predictions = modeling.predict_model_candidates(models, labelled)
    assert set(predictions) == {config.MODEL_NAME, modeling.GRADIENT_BOOSTING_NAME, modeling.TWO_STEP_NAME}
    assert all(len(values) == len(labelled) for values in predictions.values())
    assert all(np.isfinite(values.to_numpy()).all() for values in predictions.values())


def test_pipeline_candidate_training_handles_single_class_purchase_target(monkeypatch):
    monkeypatch.setenv("ML_N_JOBS", "1")
    lines = _labelled_frame()
    labelled = features.build_labelled(lines, [pd.Timestamp("2011-02-01")])
    labelled["target_has_purchase_90d"] = False
    models = modeling.fit_model_candidates(labelled)
    predictions = modeling.predict_model_candidates(models, labelled)
    assert np.allclose(predictions[modeling.TWO_STEP_NAME], 0.0)


def test_pipeline_target_observation_guard_rejects_censored_window():
    with pytest.raises(ValueError, match="target would be incomplete"):
        features.check_target_is_observed(_labelled_frame(), pd.Timestamp("2011-03-01"), horizon_days=90)


def test_external_validation_rolling_origins(tmp_path):
    from validate_second_dataset import build_second_retail_dataset, run_validation

    raw = build_second_retail_dataset()
    path = tmp_path / "shop.csv"
    mapping = dict(customerId="buyer_id", invoiceDate="order_dt", invoiceId="order_ref",
                   amountMode="line_total", amountColumn="net_eur")
    raw.to_csv(path, index=False)
    result = run_validation(path, mapping)
    assert not result["synthetic"]
    assert result["provenance"] == "external_unverified"
    folds = result["rolling_windows"][:-2]
    assert len(folds) == 3
    for fold in folds:
        start = pd.Timestamp(fold["trainingCutoff"])
        assert fold["evaluationStart"] == fold["trainingCutoff"]
        assert pd.Timestamp(fold["evaluationEndExclusive"]) - start == pd.Timedelta(days=90)
        assert fold["rmse"] >= fold["mae"] >= abs(fold["bias"])
        assert fold["previous90Mae"] >= 0
    raw.loc[raw.order_dt >= folds[0]["evaluationEndExclusive"], "net_eur"] = "-99"
    raw.to_csv(path, index=False)
    assert run_validation(path, mapping)["rolling_windows"][0] == folds[0]


def test_external_simulation_retains_synthetic_label(tmp_path):
    from validate_second_dataset import build_second_retail_dataset, run_validation

    path = tmp_path / "simulation.csv"
    build_second_retail_dataset().to_csv(path, index=False)
    mapping = dict(customerId="buyer_id", invoiceDate="order_dt", invoiceId="order_ref",
                   amountMode="line_total", amountColumn="net_eur")
    report = run_validation(path, mapping, synthetic_input=True)
    assert report["synthetic"] is True
    assert report["provenance"] == "declared_synthetic"
    assert report["test_mae_by_model"]["RandomForestRegressor.MAE"] > 0


@pytest.mark.parametrize("dates", [[], [pd.NaT]])
def test_target_window_requires_observable_dates(dates):
    lines = pd.DataFrame({"invoice_date": pd.to_datetime(dates)})
    with pytest.raises(ValueError, match="incomplete"):
        features.check_target_is_observed(lines, pd.Timestamp("2024-02-01"), horizon_days=29)


def test_target_window_includes_last_day_of_leap_month():
    cutoff = pd.Timestamp("2024-02-01")
    lines = pd.DataFrame({"invoice_date": pd.to_datetime(["2024-02-28", "2024-02-29"])})
    with pytest.raises(ValueError, match="incomplete"):
        features.check_target_is_observed(lines.iloc[:1], cutoff, horizon_days=29)
    features.check_target_is_observed(lines, cutoff, horizon_days=29)
