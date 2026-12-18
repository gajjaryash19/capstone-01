"""Step 2 (M2-03 / M2-04): build one row per customer for a given cutoff date.

A "snapshot" = what we know about each customer on the cutoff date (features)
          + what they actually spent in the next 90 days (target, if observed).

Leakage rule: features use ONLY rows with invoice_date < cutoff.
"""
import importlib.util
import numpy as np
import pandas as pd

import config


def load_clean_lines(path=None):
    if path is None and config.CLEAN_LINES_PARQUET.exists() and (
        importlib.util.find_spec("pyarrow") is not None
        or importlib.util.find_spec("fastparquet") is not None
    ):
        return pd.read_parquet(config.CLEAN_LINES_PARQUET)
    path = path or config.CLEAN_LINES_CSV
    return pd.read_csv(path, parse_dates=["invoice_date"])


def build_snapshot(lines, cutoff, horizon_days=config.HORIZON_DAYS, with_target=True):
    """Return a DataFrame with one row per eligible customer at `cutoff`.

    Eligible = at least one real purchase (non-cancellation invoice) before the cutoff.
    Customers who first appear after the cutoff are not eligible (cold start; documented).
    Customers who spend nothing in the next 90 days are KEPT with target 0.
    """
    cutoff = pd.Timestamp(cutoff)
    end = cutoff + pd.Timedelta(days=horizon_days)

    hist = lines[lines["invoice_date"] < cutoff]          # <-- the only data features may see
    sales_mask = ~hist["is_cancellation"].to_numpy(dtype=bool)
    sales = hist.iloc[sales_mask]

    g = sales.groupby("customer_id", sort=False)
    feat = pd.DataFrame({
        "first_purchase_date": g["invoice_date"].min(),
        "last_purchase_date": g["invoice_date"].max(),
        "frequency": sales.drop_duplicates(["customer_id", "invoice"]).groupby("customer_id", sort=False).size(),
        "sales_revenue": g["line_revenue"].sum(),
    })

    dates = hist["invoice_date"].to_numpy()
    rev = hist["line_revenue"].to_numpy(dtype=np.float64, copy=False)
    cut_90 = (cutoff - pd.Timedelta(days=90)).to_datetime64()
    cut_180 = (cutoff - pd.Timedelta(days=180)).to_datetime64()

    rev_df = pd.DataFrame({
        "customer_id": hist["customer_id"].to_numpy(),
        "return_revenue": np.where(sales_mask, 0.0, rev),
        "rev_last_90d": np.where(dates >= cut_90, rev, 0.0),
        "rev_last_180d": np.where(dates >= cut_180, rev, 0.0),
    })
    rev_aligned = rev_df.groupby("customer_id", sort=False).sum().reindex(feat.index, fill_value=0.0)

    feat["return_revenue"] = rev_aligned["return_revenue"]   # <= 0
    feat["net_revenue"] = feat["sales_revenue"] + feat["return_revenue"]
    feat["recency_days"] = (cutoff - feat["last_purchase_date"]).dt.days
    feat["tenure_days"] = (cutoff - feat["first_purchase_date"]).dt.days
    feat["avg_order_value"] = feat["sales_revenue"] / feat["frequency"]
    feat["rev_last_90d"] = rev_aligned["rev_last_90d"]
    feat["rev_last_180d"] = rev_aligned["rev_last_180d"]

    sales_dates = sales["invoice_date"].to_numpy()
    for days, mask in (
        (90, sales_dates >= cut_90),
        (180, sales_dates >= cut_180),
    ):
        orders = sales.iloc[mask].drop_duplicates(["customer_id", "invoice"]).groupby("customer_id", sort=False).size()
        feat[f"orders_last_{days}d"] = orders.reindex(feat.index, fill_value=0)

    feat = feat.reset_index()
    feat.insert(1, "cutoff_date", cutoff)

    if with_target:
        fut = lines[(lines["invoice_date"] >= cutoff) & (lines["invoice_date"] < end)]
        target = fut.groupby("customer_id")["line_revenue"].sum()   # signed net revenue
        feat["target_net_revenue_90d"] = feat["customer_id"].map(target).fillna(0.0)
        future_sales = fut[~fut["is_cancellation"]]
        buyers = future_sales.groupby("customer_id")["invoice"].nunique()
        feat["target_has_purchase_90d"] = (
            feat["customer_id"].map(buyers).fillna(0).astype(int) > 0
        )
    return feat


def check_target_is_observed(lines, cutoff, horizon_days=config.HORIZON_DAYS):
    """Guard against censoring: the full 90 days after the cutoff must exist in the data."""
    last_date = lines["invoice_date"].max()
    needed = pd.Timestamp(cutoff) + pd.Timedelta(days=horizon_days)
    if needed > last_date + pd.Timedelta(days=1):
        raise ValueError(
            f"Cutoff {pd.Timestamp(cutoff).date()} needs data until {needed.date()}, "
            f"but the data ends {last_date.date()}. The 90-day target would be incomplete."
        )


def build_labelled(lines, cutoffs):
    """Stack snapshots for several cutoffs (all must have a fully observed target)."""
    parts = []
    for c in cutoffs:
        check_target_is_observed(lines, c)
        parts.append(build_snapshot(lines, c))
    return pd.concat(parts, ignore_index=True)
