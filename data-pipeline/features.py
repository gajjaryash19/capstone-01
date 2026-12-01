"""Step 2 (M2-03 / M2-04): build one row per customer for a given cutoff date.

A "snapshot" = what we know about each customer on the cutoff date (features)
          + what they actually spent in the next 90 days (target, if observed).

Leakage rule: features use ONLY rows with invoice_date < cutoff.
"""
import pandas as pd

import config


def load_clean_lines(path=None):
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
    sales = hist[~hist["is_cancellation"]]
    returns = hist[hist["is_cancellation"]]

    g = sales.groupby("customer_id")
    feat = pd.DataFrame({
        "first_purchase_date": g["invoice_date"].min(),
        "last_purchase_date": g["invoice_date"].max(),
        "frequency": g["invoice"].nunique(),               # number of orders (invoices)
        "sales_revenue": g["line_revenue"].sum(),
    })
    feat["return_revenue"] = returns.groupby("customer_id")["line_revenue"].sum()   # <= 0
    feat["return_revenue"] = feat["return_revenue"].fillna(0.0)
    feat["net_revenue"] = feat["sales_revenue"] + feat["return_revenue"]
    feat["recency_days"] = (cutoff - feat["last_purchase_date"]).dt.days
    feat["tenure_days"] = (cutoff - feat["first_purchase_date"]).dt.days
    feat["avg_order_value"] = feat["sales_revenue"] / feat["frequency"]

    for days in (90, 180):
        recent = hist[hist["invoice_date"] >= cutoff - pd.Timedelta(days=days)]
        feat[f"rev_last_{days}d"] = recent.groupby("customer_id")["line_revenue"].sum()
        feat[f"orders_last_{days}d"] = recent[~recent["is_cancellation"]].groupby("customer_id")["invoice"].nunique()
    for col in ("rev_last_90d", "rev_last_180d", "orders_last_90d", "orders_last_180d"):
        feat[col] = feat[col].fillna(0)

    feat = feat.reset_index()
    feat.insert(1, "cutoff_date", cutoff)

    if with_target:
        fut = lines[(lines["invoice_date"] >= cutoff) & (lines["invoice_date"] < end)]
        target = fut.groupby("customer_id")["line_revenue"].sum()   # signed net revenue
        feat["target_net_revenue_90d"] = feat["customer_id"].map(target).fillna(0.0)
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
