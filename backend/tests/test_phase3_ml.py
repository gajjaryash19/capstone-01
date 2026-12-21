"""Phase 3 regression coverage for the backend CLV implementation."""

import numpy as np
import pandas as pd
import pytest

from backend.app.ml.clv_trainer import (
    FEATURE_COLUMNS,
    build_feature_snapshot,
    compute_eval_metrics,
    train_and_predict_clv,
)


def _lines():
    return pd.DataFrame(
        [
            ("c1", "i1", "2024-01-01", 100.0, False),
            ("c1", "i1", "2024-01-01", 25.0, False),
            ("c1", "i2", "2024-02-15", 50.0, False),
            ("c1", "r1", "2024-02-20", -30.0, True),
            ("c1", "i3", "2024-03-01", 20.0, False),
            ("c2", "i4", "2024-02-01", 80.0, False),
            ("c2", "r2", "2024-02-10", -10.0, True),
            ("c1", "future", "2024-04-01", 999.0, False),
        ],
        columns=["customer_id", "invoice", "invoice_date", "line_revenue", "is_cancellation"],
    ).assign(invoice_date=lambda frame: pd.to_datetime(frame["invoice_date"]))


def test_backend_snapshot_calculates_signed_rfm_and_deduplicates_invoice_lines():
    snapshot = build_feature_snapshot(_lines(), pd.Timestamp("2024-03-15"), 90).set_index("customer_id")

    assert set(snapshot.index) == {"c1", "c2"}
    assert snapshot.loc["c1", "frequency"] == 3
    assert snapshot.loc["c1", "sales_revenue"] == 195.0
    assert snapshot.loc["c1", "return_revenue"] == -30.0
    assert snapshot.loc["c1", "net_revenue"] == 165.0
    assert snapshot.loc["c1", "recency_days"] == 14
    assert snapshot.loc["c1", "target_net_revenue_90d"] == 999.0
    assert snapshot.loc["c2", "net_revenue"] == 70.0


def test_backend_snapshot_excludes_future_history_and_requires_real_sales():
    lines = _lines()
    cutoff = pd.Timestamp("2024-03-15")
    before = build_feature_snapshot(lines, cutoff, 90, with_target=False)
    changed = lines.copy()
    changed.loc[changed["invoice_date"] >= cutoff, "line_revenue"] = -12345.0
    after = build_feature_snapshot(changed, cutoff, 90, with_target=False)
    pd.testing.assert_frame_equal(before, after)

    only_returns = lines[lines["is_cancellation"]].copy()
    assert build_feature_snapshot(only_returns, cutoff, 90).empty


def test_backend_snapshot_recency_never_becomes_negative():
    snapshot = build_feature_snapshot(_lines(), pd.Timestamp("2024-03-15"), 90)
    assert (snapshot["recency_days"] >= 0).all()


def test_short_history_uses_signed_run_rate_without_fabricating_evaluation():
    lines = _lines().query("invoice_date < '2024-03-15'").copy()
    _, predictions, evaluation, metadata = train_and_predict_clv(lines, 90)

    assert metadata["evaluation_mode"] == "run_rate_short_history"
    assert evaluation == []
    assert predictions.loc["c1"] == pytest.approx(165.0)
    assert predictions.loc["c2"] == pytest.approx(70.0)


def test_random_forest_prediction_has_expected_features_and_is_reproducible(monkeypatch):
    monkeypatch.setenv("ML_N_JOBS", "1")
    rows = []
    for customer_number in range(20):
        for order_number in range(2):
            rows.append(
                (
                    f"c{customer_number}",
                    f"i{customer_number}-{order_number}",
                    pd.Timestamp("2023-01-01") + pd.Timedelta(days=customer_number * 10 + order_number),
                    float(customer_number + order_number + 1),
                    False,
                )
            )
    lines = pd.DataFrame(rows, columns=["customer_id", "invoice", "invoice_date", "line_revenue", "is_cancellation"])
    first = build_feature_snapshot(lines, pd.Timestamp("2023-07-01"), 90, with_target=True)
    second = build_feature_snapshot(lines, pd.Timestamp("2023-07-01"), 90, with_target=True)
    assert list(first[FEATURE_COLUMNS]) == FEATURE_COLUMNS
    assert first[FEATURE_COLUMNS].dtypes.apply(lambda dtype: np.issubdtype(dtype, np.number)).all()
    pd.testing.assert_frame_equal(first, second)


@pytest.mark.parametrize(
    "actual,predicted",
    [([1.0], []), ([], []), ([1.0, np.nan], [1.0, 2.0])],
)
def test_backend_metrics_reject_empty_mismatched_and_nonfinite_inputs(actual, predicted):
    with pytest.raises(ValueError):
        compute_eval_metrics(pd.Series(actual), pd.Series(predicted))
