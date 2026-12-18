"""Shared baselines, evaluation metrics, and RandomForest CLV model training."""
from __future__ import annotations

import os
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor

from clv_core.config import (
    FEATURE_COLUMNS,
    HORIZON_DAYS,
    MODEL_NAME,
    RANDOM_STATE,
    TARGET_COLUMN,
)
from clv_core.features import build_feature_snapshot


def baseline_prev90(df: pd.DataFrame) -> pd.Series:
    """Naive baseline: repeat spend from the previous 90 days."""
    return df["rev_last_90d"]


def baseline_rate(df: pd.DataFrame, horizon_days: int = HORIZON_DAYS) -> pd.Series:
    """Naive baseline: average daily spend multiplied by the horizon."""
    return df["net_revenue"] / df["tenure_days"].clip(lower=horizon_days) * horizon_days


def baseline_zero(df: pd.DataFrame) -> pd.Series:
    """Naive baseline: predict zero net revenue while preserving row index."""
    return pd.Series(0.0, index=df.index, dtype="float64")


def compute_eval_metrics(actual: pd.Series, predicted: pd.Series) -> Dict[str, float]:
    """Compute MAE, RMSE, Bias, and zero-spend share."""
    err = predicted - actual
    return {
        "MAE": float(np.abs(err).mean()),
        "RMSE": float(np.sqrt((err**2).mean())),
        "Bias": float(err.mean()),
        "zero_spend_share": float((actual == 0).mean()),
    }


def fit_random_forest(
    train_df: pd.DataFrame,
    *,
    n_estimators: int = 200,
    min_samples_leaf: int = 5,
    random_state: int = RANDOM_STATE,
) -> RandomForestRegressor:
    """Fit a deterministic RandomForestRegressor on configured CLV features."""
    default_jobs = min(4, os.cpu_count() or 2)
    n_jobs = max(1, int(os.environ.get("ML_N_JOBS", str(default_jobs))))
    model = RandomForestRegressor(
        n_estimators=n_estimators,
        min_samples_leaf=min_samples_leaf,
        random_state=random_state,
        n_jobs=n_jobs,
    )
    model.fit(train_df[FEATURE_COLUMNS], train_df[TARGET_COLUMN])
    return model


def _evaluate_online_split(
    split_name: str,
    df: pd.DataFrame,
    model: RandomForestRegressor,
    horizon_days: int,
) -> List[Dict[str, Any]]:
    predictions = {
        MODEL_NAME: pd.Series(model.predict(df[FEATURE_COLUMNS]), index=df.index),
        "baseline_prev90": baseline_prev90(df),
        "baseline_rate": baseline_rate(df, horizon_days),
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
    horizon_days: int = HORIZON_DAYS,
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
        train_df = (
            pd.concat(non_empty_parts, ignore_index=True) if non_empty_parts else pd.DataFrame()
        )
        val_df = build_feature_snapshot(clean, val_cutoff, horizon_days, with_target=True)
        test_df = build_feature_snapshot(clean, test_cutoff, horizon_days, with_target=True)

        if len(train_df) >= 20 and len(val_df) >= 15 and len(test_df) >= 15:
            val_model = fit_random_forest(train_df, n_estimators=120, min_samples_leaf=3)
            eval_records.extend(_evaluate_online_split("validation", val_df, val_model, horizon_days))

            trainval_df = pd.concat([train_df, val_df], ignore_index=True)
            test_model = fit_random_forest(trainval_df, n_estimators=120, min_samples_leaf=3)
            eval_records.extend(_evaluate_online_split("test", test_df, test_model, horizon_days))

            all_labelled = pd.concat([trainval_df, test_df], ignore_index=True)
            final_model = fit_random_forest(all_labelled, n_estimators=120, min_samples_leaf=3)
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

    if span_days >= horizon_days + 45:
        single_test_cutoff = max_date - pd.Timedelta(days=horizon_days - 1)
        single_train_cutoff = min_date + pd.Timedelta(
            days=max(21, (single_test_cutoff - min_date).days // 2)
        )
        if single_train_cutoff < single_test_cutoff:
            tr_df = build_feature_snapshot(clean, single_train_cutoff, horizon_days, with_target=True)
            te_df = build_feature_snapshot(clean, single_test_cutoff, horizon_days, with_target=True)
            if len(tr_df) >= 15 and len(te_df) >= 10:
                split_model = fit_random_forest(tr_df, n_estimators=120, min_samples_leaf=3)
                eval_records.extend(_evaluate_online_split("test", te_df, split_model, horizon_days))

                all_labelled = pd.concat([tr_df, te_df], ignore_index=True)
                final_model = fit_random_forest(all_labelled, n_estimators=120, min_samples_leaf=3)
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

    pred_values = baseline_rate(snap, horizon_days)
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
