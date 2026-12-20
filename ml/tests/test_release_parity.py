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
