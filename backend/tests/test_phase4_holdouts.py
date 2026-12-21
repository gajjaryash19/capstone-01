"""Check that CLV training labels end before each evaluation window."""

import pandas as pd
import pytest

from backend.app.ml.clv_trainer import train_and_predict_clv


@pytest.mark.parametrize(
    "span,mode,splits",
    [
        (199, "run_rate_short_history", set()),
        (200, "single_split_rf", {"test"}),
        (390, "out_of_time_rf", {"validation", "test"}),
    ],
)
def test_disjoint_forecast_windows(monkeypatch, span, mode, splits):
    monkeypatch.setenv("ML_N_JOBS", "1")
    # The only spend after the first purchase is inside the test window.
    lines = pd.DataFrame(
        [
            (str(i), str(day), pd.Timestamp("2024-01-01") + pd.Timedelta(days=day), amount, False)
            for i in range(20)
            for day, amount in [(0, 10.0), (span - 89, 50.0), (span, 5.0)]
        ],
        columns=["customer_id", "invoice", "invoice_date", "line_revenue", "is_cancellation"],
    )
    _, predictions, records, metadata = train_and_predict_clv(lines, 90)
    assert metadata["evaluation_mode"] == mode
    assert set(predictions.index) == set(lines.customer_id)
    assert {row["split_name"] for row in records} == splits
    for split in splits:
        errors = [
            row["metric_value"]
            for row in records
            if row["split_name"] == split
            and not row["is_baseline"]
            and row["metric_name"].endswith(".MAE")
        ]
        assert errors == pytest.approx([55.0 if split == "test" else 0.0])
