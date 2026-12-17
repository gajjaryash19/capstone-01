"""Unit tests for the M2 pipeline. Tiny hand-made data so every number can be checked by eye."""
import pandas as pd
import pytest

import clean
import config
import features


def make_lines():
    """Customer 1: two orders before the cutoff, a return, one order inside the target window.
    Customer 2: one order before the cutoff and nothing after (zero-spend customer).
    Customer 3: first appears AFTER the cutoff (must not be eligible)."""
    d = pd.Timestamp
    rows = [
        # customer, invoice, date, revenue, is_cancel
        (1, "A1", d("2011-01-10"), 100.0, False),
        (1, "A2", d("2011-02-20"), 50.0, False),
        (1, "C3", d("2011-02-25"), -20.0, True),
        (1, "A4", d("2011-04-10"), 70.0, False),     # inside the 90-day target window of cutoff 2011-04-01
        (1, "A5", d("2011-07-10"), 999.0, False),    # beyond the window: must be ignored
        (2, "B1", d("2011-03-15"), 30.0, False),
        (3, "D1", d("2011-04-15"), 500.0, False),    # appears only after the cutoff
    ]
    return pd.DataFrame(rows, columns=["customer_id", "invoice", "invoice_date", "line_revenue", "is_cancellation"])


CUTOFF = pd.Timestamp("2011-04-01")


def test_features_use_only_data_before_cutoff():
    snap = features.build_snapshot(make_lines(), CUTOFF).set_index("customer_id")
    c1 = snap.loc[1]
    assert c1["frequency"] == 2                       # A1, A2 (A4, A5 are after the cutoff)
    assert c1["sales_revenue"] == 150.0
    assert c1["return_revenue"] == -20.0
    assert c1["net_revenue"] == 130.0                 # returns reduce net revenue
    assert c1["recency_days"] == (CUTOFF - pd.Timestamp("2011-02-20")).days


def test_target_is_next_90_days_only():
    snap = features.build_snapshot(make_lines(), CUTOFF).set_index("customer_id")
    assert snap.loc[1, "target_net_revenue_90d"] == 70.0      # A4 only; A5 is outside the window


def test_zero_spend_customers_are_kept():
    snap = features.build_snapshot(make_lines(), CUTOFF).set_index("customer_id")
    assert 2 in snap.index and snap.loc[2, "target_net_revenue_90d"] == 0.0


def test_buy_target_marks_future_non_cancellation_orders_only():
    snap = features.build_snapshot(make_lines(), CUTOFF).set_index("customer_id")
    assert bool(snap.loc[1, "target_has_purchase_90d"])
    assert not bool(snap.loc[2, "target_has_purchase_90d"])


def test_customers_first_seen_after_cutoff_are_not_eligible():
    snap = features.build_snapshot(make_lines(), CUTOFF)
    assert 3 not in set(snap["customer_id"])


def test_one_row_per_customer_and_cutoff():
    snap = features.build_snapshot(make_lines(), CUTOFF)
    assert not snap.duplicated(subset=["customer_id", "cutoff_date"]).any()


def test_changing_future_data_does_not_change_features():
    """Leakage test: rewriting everything after the cutoff must leave all features unchanged."""
    base = make_lines()
    altered = base.copy()
    altered.loc[altered["invoice_date"] >= CUTOFF, "line_revenue"] *= 10
    a = features.build_snapshot(base, CUTOFF, with_target=False)
    b = features.build_snapshot(altered, CUTOFF, with_target=False)
    pd.testing.assert_frame_equal(a, b)


def test_incomplete_target_window_is_rejected():
    with pytest.raises(ValueError):
        features.check_target_is_observed(make_lines(), pd.Timestamp("2011-06-01"))   # data ends 2011-07-10 < 2011-08-30


def test_config_cutoffs_do_not_overlap():
    h = pd.Timedelta(days=config.HORIZON_DAYS)
    assert max(config.TRAIN_CUTOFFS) + h <= config.VALIDATION_CUTOFF
    assert config.VALIDATION_CUTOFF + h <= config.TEST_CUTOFF


def test_rolling_test_cutoffs_are_at_least_three_nonoverlapping_windows():
    h = pd.Timedelta(days=config.HORIZON_DAYS)
    assert len(config.ROLLING_TEST_CUTOFFS) >= 3
    assert all(left + h <= right for left, right in zip(
        config.ROLLING_TEST_CUTOFFS, config.ROLLING_TEST_CUTOFFS[1:]
    ))


def test_cleaning_rules():
    d = pd.Timestamp("2011-01-01")
    raw = pd.DataFrame({
        "invoice": ["1", "2", "3", "4", "5", "5", "C6", "7"],
        "stock_code": ["10001", "10002", "10003", "POST", "10005", "10005", "10001", "10006"],
        "description": "x", "quantity": [1, 1, 1, 1, 2, 2, -1, 0],
        "invoice_date": d, "unit_price": [5.0, 5.0, 0.0, 5.0, 5.0, 5.0, 5.0, 8.0],
        "customer_id": [1.0, None, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0], "country": "UK", "source_sheet": "s",
    })
    raw["line_revenue"] = raw["quantity"] * raw["unit_price"]
    raw["is_cancellation"] = raw["invoice"].str.startswith("C")
    cleaned, report = clean.profile_and_clean(raw)
    # dropped: missing ID (inv 2), zero price (inv 3), POST (inv 4).
    # Same-sheet exact duplicates remain for the separate sensitivity check.
    assert sorted(cleaned["invoice"]) == ["1", "5", "5", "7", "C6"]
    assert cleaned.loc[cleaned["invoice"] == "C6", "line_revenue"].iloc[0] == -5.0   # return kept as negative
    assert cleaned.loc[cleaned["invoice"] == "7", "line_revenue"].iloc[0] == 0.0   # zero quantity remains with zero revenue


def test_duplicate_rule_does_not_remove_same_sku_with_different_description():
    d = pd.Timestamp("2011-01-01")
    raw = pd.DataFrame({
        "invoice": ["10", "10"], "stock_code": ["10001", "10001"],
        "description": ["ITEM A", "ITEM B"], "quantity": [1, 1],
        "invoice_date": [d, d], "unit_price": [5.0, 5.0],
        "customer_id": [1.0, 1.0], "country": ["UK", "UK"],
        "source_sheet": ["s", "s"], "line_revenue": [5.0, 5.0],
        "is_cancellation": [False, False],
    })
    cleaned, _ = clean.profile_and_clean(raw)
    assert len(cleaned) == 2


def test_exact_cross_sheet_overlap_is_excluded_but_within_sheet_copy_is_retained():
    d = pd.Timestamp("2011-01-01")
    row = {
        "invoice": "10", "stock_code": "10001", "description": "ITEM A",
        "quantity": 1, "invoice_date": d, "unit_price": 5.0,
        "customer_id": 42.0, "country": "UK", "line_revenue": 5.0,
        "is_cancellation": False,
    }
    raw = pd.DataFrame([
        {**row, "source_sheet": "A"},
        {**row, "source_sheet": "A"},
        {**row, "source_sheet": "B"},
    ])
    cleaned, report = clean.profile_and_clean(raw)
    assert len(cleaned) == 2
    assert cleaned["source_sheet"].tolist() == ["A", "A"]
    assert report.loc[report["rule"].str.contains("overlaps across worksheets"), "rows"].iloc[0] == 1


def test_cancellation_invoice_revenue_is_negative_even_if_quantity_is_positive():
    amount = clean.signed_line_revenue(
        pd.Series([2, -2, 2]),
        pd.Series([5.0, 5.0, 5.0]),
        pd.Series([True, True, False]),
    )
    assert amount.tolist() == [-10.0, -10.0, 10.0]


def test_within_sheet_duplicate_classification_is_kept_when_cross_sheet_line_repeats():
    d = pd.Timestamp("2011-01-01")
    line = {
        "invoice": "10", "stock_code": "10001", "description": "ITEM A",
        "quantity": 1, "invoice_date": d, "unit_price": 5.0,
        "customer_id": 42.0, "country": "UK", "line_revenue": 5.0,
        "is_cancellation": False,
    }
    # Cross-sheet repeats are excluded, while rows classified as a repeated
    # copy within their own worksheet remain for the sensitivity comparison.
    raw = pd.DataFrame([
        {**line, "source_sheet": "A"},
        {**line, "source_sheet": "B"},
        {**line, "source_sheet": "B"},
    ])
    cleaned, _ = clean.profile_and_clean(raw)
    assert cleaned["source_sheet"].tolist() == ["A", "B"]
