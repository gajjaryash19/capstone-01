"""Small unit checks for M2 evaluation helpers."""
import pandas as pd

import modeling


def test_zero_baseline_preserves_customer_row_alignment():
    frame = pd.DataFrame({"customer_id": [17, 23, 42]}, index=[8, 2, 5])
    prediction = modeling.baseline_zero(frame)
    assert prediction.index.tolist() == [8, 2, 5]
    assert prediction.tolist() == [0.0, 0.0, 0.0]


def test_decile_gains_reports_top_twenty_capture_and_lift():
    frame = pd.DataFrame({
        "cutoff_date": pd.Timestamp("2011-09-09"),
        modeling.TARGET: range(1, 21),
    })
    prediction = pd.Series(range(1, 21), index=frame.index)
    rows = modeling.decile_gains("test", frame, {"ranker": prediction})
    top_twenty = next(row for row in rows if row["decile"] == 2)
    expected_capture = sum(range(17, 21)) / sum(range(1, 21))
    assert top_twenty["cumulative_population_share"] == 0.2
    assert top_twenty["cumulative_revenue_capture_share"] == expected_capture
    assert top_twenty["lift_vs_random"] == expected_capture / 0.2


def test_decile_gains_marks_nonpositive_signed_total_as_not_interpretable():
    frame = pd.DataFrame({
        "cutoff_date": pd.Timestamp("2011-09-09"),
        modeling.TARGET: [-1.0] * 20,
    })
    prediction = pd.Series(range(1, 21), index=frame.index)
    rows = modeling.decile_gains("test", frame, {"ranker": prediction})
    assert all(row["cumulative_revenue_capture_share"] is None for row in rows)
    assert all(row["lift_vs_random"] is None for row in rows)


def test_decile_gains_constant_forecast_reports_unit_lift():
    frame = pd.DataFrame({
        "cutoff_date": pd.Timestamp("2011-09-09"),
        modeling.TARGET: [100.0] * 4 + [0.0] * 16,
    })
    constant = pd.Series([0.0] * 20, index=frame.index)
    rows = modeling.decile_gains("test", frame, {"baseline_zero": constant})
    assert all(row["lift_vs_random"] == 1.0 for row in rows)
    top_twenty = next(row for row in rows if row["decile"] == 2)
    assert top_twenty["cumulative_revenue_capture_share"] == 0.2


def test_bgnbd_predict_handles_a_below_one_without_sign_flip():
    from clv_core.models import BGNBDModel, compute_gains_and_lift

    df = pd.DataFrame({
        "customer_id": [f"C{i}" for i in range(10)],
        "frequency": [3] * 10,
        "recency_days": [15] * 10,
        "tenure_days": [120] * 10,
        "avg_order_value": [50.0] * 10,
        "net_revenue": [150.0] * 10,
        "sales_revenue": [150.0] * 10,
        "return_revenue": [0.0] * 10,
        "rev_last_90d": [100.0] * 10,
        "rev_last_180d": [150.0] * 10,
        "orders_last_90d": [2] * 10,
        "orders_last_180d": [3] * 10,
    })
    model = BGNBDModel(r=1.0, alpha=2.0, a=0.5, b=2.0, p=2.0, q=3.0, v=50.0, horizon_days=90)
    preds = model.predict(df)
    assert len(preds) == 10
    assert (preds > 0).all()
    gains = compute_gains_and_lift(
        pd.Series([100.0] * 2 + [0.0] * 8),
        pd.Series([0.0] * 10),
        stage="test",
        model_name="baseline_zero",
    )
    assert all(row["liftVsRandom"] == 1.0 for row in gains)
