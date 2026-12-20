"""Dynamic RFM snapshot builder, baseline heuristics, and RandomForest CLV trainer."""
from __future__ import annotations

import os
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor

FEATURE_COLUMNS = [
    "recency_days",
    "tenure_days",
    "frequency",
    "net_revenue",
    "sales_revenue",
    "return_revenue",
    "avg_order_value",
    "rev_last_90d",
    "rev_last_180d",
    "orders_last_90d",
    "orders_last_180d",
]

TARGET_COLUMN = "target_net_revenue_90d"
MODEL_NAME = "RandomForestRegressor"


def build_feature_snapshot(
    lines: pd.DataFrame,
    cutoff: pd.Timestamp,
    horizon_days: int,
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
            "frequency": sales.drop_duplicates(["customer_id", "invoice"]).groupby("customer_id", sort=False).size(),
            "sales_revenue": sales_grouped["line_revenue"].sum(),
        }
    )

    dates = hist["invoice_date"].to_numpy()
    rev = hist["line_revenue"].to_numpy(dtype=np.float64, copy=False)
    cut_90 = (cutoff - pd.Timedelta(days=90)).to_datetime64()
    cut_180 = (cutoff - pd.Timedelta(days=180)).to_datetime64()
    m90 = dates >= cut_90
    m180 = dates >= cut_180

    rev_df = pd.DataFrame(
        {
            "customer_id": hist["customer_id"].to_numpy(),
            "return_revenue": np.where(sales_mask, 0.0, rev),
            "rev_last_90d": np.where(m90, rev, 0.0),
            "rev_last_180d": np.where(m180, rev, 0.0),
        }
    )
    rev_agg = rev_df.groupby("customer_id", sort=False).sum()
    rev_aligned = rev_agg.reindex(feat.index, fill_value=0.0)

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
        future = lines[(lines["invoice_date"] >= cutoff) & (lines["invoice_date"] < end)]
        target = future.groupby("customer_id")["line_revenue"].sum()
        feat[TARGET_COLUMN] = feat["customer_id"].map(target).fillna(0.0)

    return feat


def compute_eval_metrics(actual: pd.Series, predicted: pd.Series) -> Dict[str, float]:
    """Compute MAE, RMSE, Bias, and zero-spend share."""
    actual_values = np.asarray(actual, dtype=float).reshape(-1)
    predicted_values = np.asarray(predicted, dtype=float).reshape(-1)
    if len(actual_values) == 0 or len(actual_values) != len(predicted_values):
        raise ValueError("Actual and predicted values must be non-empty and have equal lengths.")
    if not np.isfinite(actual_values).all() or not np.isfinite(predicted_values).all():
        raise ValueError("Actual and predicted values must be finite.")
    err = predicted_values - actual_values
    return {
        "MAE": float(np.abs(err).mean()),
        "RMSE": float(np.sqrt((err**2).mean())),
        "Bias": float(err.mean()),
        "zero_spend_share": float((actual_values == 0).mean()),
    }


def _fit_random_forest(train_df: pd.DataFrame) -> RandomForestRegressor:
    default_jobs = min(4, os.cpu_count() or 2)
    n_jobs = max(1, int(os.environ.get("ML_N_JOBS", str(default_jobs))))
    model = RandomForestRegressor(
        n_estimators=120,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=n_jobs,
    )
    model.fit(train_df[FEATURE_COLUMNS], train_df[TARGET_COLUMN])
    return model


def _baseline_prev_horizon(df: pd.DataFrame) -> pd.Series:
    return df["rev_last_90d"]


def _baseline_rate(df: pd.DataFrame, horizon_days: int) -> pd.Series:
    return df["net_revenue"] / df["tenure_days"].clip(lower=horizon_days) * horizon_days


def _evaluate_split(
    split_name: str,
    df: pd.DataFrame,
    model: RandomForestRegressor,
    horizon_days: int,
) -> List[Dict[str, Any]]:
    """Evaluate a fitted RandomForest model and naive baselines on a holdout split."""
    predictions = {
        MODEL_NAME: pd.Series(model.predict(df[FEATURE_COLUMNS]), index=df.index),
        "baseline_prev90": _baseline_prev_horizon(df),
        "baseline_rate": _baseline_rate(df, horizon_days),
    }
    records: List[Dict[str, Any]] = []
    sample_count = int(len(df))
    for name, pred in predictions.items():
        for metric_key, metric_val in compute_eval_metrics(df[TARGET_COLUMN], pred).items():
            records.append(
                {
                    "split_name": split_name,
                    "metric_name": f"{name}.{metric_key}",
                    "metric_value": metric_val,
                    "sample_count": sample_count,
                    "is_baseline": name != MODEL_NAME,
                }
            )
    return records


def train_and_predict_clv(
    clean: pd.DataFrame,
    horizon_days: int,
) -> Tuple[pd.DataFrame, pd.Series, List[Dict[str, Any]], Dict[str, Any]]:
    """
    Train an out-of-time RandomForest CLV model when history allows,
    or fall back honestly to a rate-based forecast on short histories.
    """
    min_date = clean["invoice_date"].min().normalize()
    max_date = clean["invoice_date"].max().normalize()
    span_days = int((max_date - min_date).days)
    final_cutoff = max_date + pd.Timedelta(days=1)

    snap = build_feature_snapshot(clean, final_cutoff, horizon_days, with_target=False)
    if len(snap) == 0:
        raise ValueError("No eligible customer purchase history found to score.")

    eval_records: List[Dict[str, Any]] = []

    # Attempt full 3-stage out-of-time evaluation when history spans >= 3 * horizon_days
    test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
    val_cutoff = test_cutoff - pd.Timedelta(days=horizon_days)

    if span_days >= 3 * horizon_days and val_cutoff > min_date + pd.Timedelta(days=45):
        train_span_end = val_cutoff - pd.Timedelta(days=horizon_days)
        train_start = min_date + pd.Timedelta(days=30)
        if train_span_end > train_start:
            cutoffs = pd.date_range(
                train_start,
                train_span_end,
                periods=min(3, max(1, (train_span_end - train_start).days // 30)),
            )
        elif val_cutoff - pd.Timedelta(days=horizon_days) > min_date + pd.Timedelta(days=14):
            cutoffs = [val_cutoff - pd.Timedelta(days=horizon_days)]
        else:
            cutoffs = []

        train_parts = [
            build_feature_snapshot(clean, c, horizon_days, with_target=True) for c in cutoffs
        ]
        non_empty_parts = [part for part in train_parts if len(part) > 0]
        train_df = pd.concat(non_empty_parts, ignore_index=True) if non_empty_parts else pd.DataFrame()
        val_df = build_feature_snapshot(clean, val_cutoff, horizon_days, with_target=True)
        test_df = build_feature_snapshot(clean, test_cutoff, horizon_days, with_target=True)

        if len(train_df) >= 20 and len(val_df) >= 15 and len(test_df) >= 15:
            val_model = _fit_random_forest(train_df)
            eval_records.extend(_evaluate_split("validation", val_df, val_model, horizon_days))

            trainval_df = pd.concat([train_df, val_df], ignore_index=True)
            test_model = _fit_random_forest(trainval_df)
            eval_records.extend(_evaluate_split("test", test_df, test_model, horizon_days))

            all_labelled = pd.concat([trainval_df, test_df], ignore_index=True)
            final_model = _fit_random_forest(all_labelled)
            pred_series = pd.Series(
                final_model.predict(snap[FEATURE_COLUMNS]),
                index=snap["customer_id"],
            )
            return (
                snap,
                pred_series,
                eval_records,
                {
                    "model_name": MODEL_NAME,
                    "cutoff_date": final_cutoff.date(),
                    "training_cohort_size": int(len(all_labelled)),
                    "evaluation_mode": "out_of_time_rf",
                    "span_days": span_days,
                },
            )

    # Keep at least 21 days of history and finish training labels before test.
    if span_days >= horizon_days + 45:
        single_test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
        single_train_cutoff = min(
            min_date + pd.Timedelta(days=(single_test_cutoff - min_date).days // 2),
            single_test_cutoff - pd.Timedelta(days=horizon_days),
        )
        if single_train_cutoff >= min_date + pd.Timedelta(days=21):
            tr_df = build_feature_snapshot(clean, single_train_cutoff, horizon_days, with_target=True)
            te_df = build_feature_snapshot(clean, single_test_cutoff, horizon_days, with_target=True)
            if len(tr_df) >= 15 and len(te_df) >= 10:
                split_model = _fit_random_forest(tr_df)
                eval_records.extend(_evaluate_split("test", te_df, split_model, horizon_days))

                all_labelled = pd.concat([tr_df, te_df], ignore_index=True)
                final_model = _fit_random_forest(all_labelled)
                pred_series = pd.Series(
                    final_model.predict(snap[FEATURE_COLUMNS]),
                    index=snap["customer_id"],
                )
                return (
                    snap,
                    pred_series,
                    eval_records,
                    {
                        "model_name": MODEL_NAME,
                        "cutoff_date": final_cutoff.date(),
                        "training_cohort_size": int(len(all_labelled)),
                        "evaluation_mode": "single_split_rf",
                        "span_days": span_days,
                    },
                )

    # Honest short-history fallback: rate-based forecast without fabricated out-of-time accuracy
    pred_values = _baseline_rate(snap, horizon_days)
    pred_series = pd.Series(pred_values.to_numpy(), index=snap["customer_id"])
    return (
        snap,
        pred_series,
        eval_records,
        {
            "model_name": "RunRateBaseline",
            "cutoff_date": final_cutoff.date(),
            "training_cohort_size": int(len(snap)),
            "evaluation_mode": "run_rate_short_history",
            "span_days": span_days,
        },
    )
