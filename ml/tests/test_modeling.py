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
