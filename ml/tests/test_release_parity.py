"""Compare the backend and pipeline boundaries with a hand-calculated ledger."""
import pandas as pd
import pytest

import features
from backend.app.ml.clv_trainer import build_feature_snapshot
from clv_core.config import TARGET_COLUMN


@pytest.mark.parametrize("horizon", [30, 90])
def test_backend_and_offline_cutoff_parity(horizon):
    cutoff = pd.Timestamp("2024-02-29")
    lines = pd.DataFrame([
        ("shop", "sale", -3, 30, False),
        ("shop", "sale", -3, 20, False),
        ("shop", "return", -1, -15, True),
        ("shop", "next", 0, 10, False),
        ("shop", "credit", horizon - 1, -17, True),
        ("shop", "excluded", horizon, 500, False),
    ], columns=["customer_id", "invoice", "day", "line_revenue", "is_cancellation"])
    lines["invoice_date"] = cutoff + pd.to_timedelta(lines.pop("day"), unit="D")
    online = build_feature_snapshot(lines, cutoff, horizon, with_target=True)
    offline = features.build_snapshot(lines, cutoff, horizon, with_target=True)
    pd.testing.assert_frame_equal(online, offline)
    assert online.loc[0, ["frequency", "recency_days", "net_revenue", TARGET_COLUMN]].tolist() == [
        1, 3, 35, -7
    ]


def test_lift_matches_offline_before_display_rounding():
    import modeling
    from clv_core.models import compute_gains_and_lift

    # Top two of 13 capture one third of signed revenue, so lift is 13/6.
    actual = pd.Series([5, -4, 2] + [0] * 10)
    scores = pd.Series(range(13, 0, -1))
    frame = pd.DataFrame({"cutoff_date": pd.Timestamp("2025-01-01"), TARGET_COLUMN: actual})
    offline = modeling.decile_gains("test", frame, {"rf": scores})
    online = compute_gains_and_lift(actual, scores, stage="test", model_name="rf")
    assert online[0]["cumulativeRevenueCapture"] == 0.3333
    assert online[0]["liftVsRandom"] == 2.167
    for serving, batch in zip(online, offline, strict=True):
        assert serving["customersIncluded"] == batch["cumulative_customers"]
        assert serving["liftVsRandom"] == round(batch["lift_vs_random"], 3)
