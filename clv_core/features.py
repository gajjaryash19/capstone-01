"""Leakage-free RFM feature and 90-day target snapshot builders."""
from __future__ import annotations

from typing import Iterable

import numpy as np
import pandas as pd

from clv_core.config import (
    HORIZON_DAYS,
    PURCHASE_TARGET_COLUMN,
    TARGET_COLUMN,
)


def build_feature_snapshot(
    lines: pd.DataFrame,
    cutoff: pd.Timestamp,
    horizon_days: int = HORIZON_DAYS,
    *,
    with_target: bool = True,
) -> pd.DataFrame:
    """Build one RFM feature row per eligible customer strictly before `cutoff`."""
    cutoff = pd.Timestamp(cutoff)
    end = cutoff + pd.Timedelta(days=horizon_days)

    hist = lines[lines["invoice_date"] < cutoff]
    sales_mask = ~hist["is_cancellation"].to_numpy(dtype=bool)
    sales = hist.iloc[sales_mask]

    if len(sales) == 0:
        return pd.DataFrame()

    sales_grouped = sales.groupby("customer_id", sort=False)
    feat = pd.DataFrame(
        {
            "first_purchase_date": sales_grouped["invoice_date"].min(),
            "last_purchase_date": sales_grouped["invoice_date"].max(),
            "frequency": (
                sales.drop_duplicates(["customer_id", "invoice"])
                .groupby("customer_id", sort=False)
                .size()
            ),
            "sales_revenue": sales_grouped["line_revenue"].sum(),
        }
    )

    dates = hist["invoice_date"].to_numpy()
    rev = hist["line_revenue"].to_numpy(dtype=np.float64, copy=False)
    cut_90 = (cutoff - pd.Timedelta(days=90)).to_datetime64()
    cut_180 = (cutoff - pd.Timedelta(days=180)).to_datetime64()

    rev_df = pd.DataFrame(
        {
            "customer_id": hist["customer_id"].to_numpy(),
            "return_revenue": np.where(sales_mask, 0.0, rev),
            "rev_last_90d": np.where(dates >= cut_90, rev, 0.0),
            "rev_last_180d": np.where(dates >= cut_180, rev, 0.0),
        }
    )
    rev_aligned = rev_df.groupby("customer_id", sort=False).sum().reindex(
        feat.index,
        fill_value=0.0,
    )

    feat["return_revenue"] = rev_aligned["return_revenue"]
    feat["net_revenue"] = feat["sales_revenue"] + feat["return_revenue"]
    feat["recency_days"] = (cutoff - feat["last_purchase_date"]).dt.days.clip(lower=0)
    feat["tenure_days"] = (cutoff - feat["first_purchase_date"]).dt.days.clip(lower=0)
    feat["avg_order_value"] = feat["sales_revenue"] / feat["frequency"].clip(lower=1)
    feat["rev_last_90d"] = rev_aligned["rev_last_90d"]
    feat["rev_last_180d"] = rev_aligned["rev_last_180d"]

    sales_dates = sales["invoice_date"].to_numpy()
    for days, mask in (
        (90, sales_dates >= cut_90),
        (180, sales_dates >= cut_180),
    ):
        orders = (
            sales.iloc[mask]
            .drop_duplicates(["customer_id", "invoice"])
            .groupby("customer_id", sort=False)
            .size()
        )
        feat[f"orders_last_{days}d"] = orders.reindex(feat.index, fill_value=0)

    feat = feat.reset_index()
    feat.insert(1, "cutoff_date", cutoff)

    if with_target:
        fut = lines[(lines["invoice_date"] >= cutoff) & (lines["invoice_date"] < end)]
        target = fut.groupby("customer_id")["line_revenue"].sum()
        feat[TARGET_COLUMN] = feat["customer_id"].map(target).fillna(0.0)
        future_sales = fut[~fut["is_cancellation"]]
        buyers = future_sales.groupby("customer_id")["invoice"].nunique()
        feat[PURCHASE_TARGET_COLUMN] = (
            feat["customer_id"].map(buyers).fillna(0).astype(int) > 0
        )

    return feat


def check_target_is_observed(
    lines: pd.DataFrame,
    cutoff: pd.Timestamp,
    horizon_days: int = HORIZON_DAYS,
) -> None:
    """Guard against censoring: the full horizon window after `cutoff` must exist."""
    last_date = lines["invoice_date"].max()
    needed = pd.Timestamp(cutoff) + pd.Timedelta(days=horizon_days)
    if pd.isna(last_date):
        raise ValueError("The target window is incomplete because no transaction dates are available.")
    if needed > last_date + pd.Timedelta(days=1):
        raise ValueError(
            f"Cutoff {pd.Timestamp(cutoff).date()} needs data until {needed.date()}, "
            f"but the data ends {last_date.date()}. The {horizon_days}-day target would be incomplete."
        )


def build_labelled_snapshots(
    lines: pd.DataFrame,
    cutoffs: Iterable[pd.Timestamp],
    horizon_days: int = HORIZON_DAYS,
) -> pd.DataFrame:
    """Stack labelled snapshots for multiple chronological cutoffs."""
    parts = []
    for cutoff in cutoffs:
        check_target_is_observed(lines, cutoff, horizon_days)
        snap = build_feature_snapshot(lines, cutoff, horizon_days, with_target=True)
        if len(snap) > 0:
            parts.append(snap)
    return pd.concat(parts, ignore_index=True) if parts else pd.DataFrame()
