"""Serialize M2 model outputs to the JSON handoff shape used by M3.

This module does not coerce signed revenue to nonnegative values. M3 must accept
signed monetary fields before these records can be imported.
"""
import json
from pathlib import Path

import pandas as pd

from clv_core.config import POLICY_STATUS


def _customer_key(value) -> str:
    """Keep the source UCI customer identifier, without creating a display ID."""
    number = float(value)
    if not number.is_integer():
        raise ValueError(f"Customer ID must be an integer-valued source ID: {value!r}")
    return str(int(number))


def _date(value) -> str:
    return pd.Timestamp(value).date().isoformat()


def write_m3_handoff(
    customer_metrics: pd.DataFrame,
    predictions: pd.DataFrame,
    evaluation: pd.DataFrame,
    metadata: dict,
    output_dir: Path,
) -> None:
    """Write customers_metrics.json, predictions_90d.json and model_evaluation.json."""
    output_dir.mkdir(parents=True, exist_ok=True)

    metric_rows = [
        {
            "customer_id": _customer_key(row.customer_id),
            "first_purchase_date": _date(row.first_purchase_date),
            "snapshot_date": _date(row.cutoff_date),
            "frequency": int(row.frequency),
            "recency_days": int(row.recency_days),
            "monetary_value": float(row.avg_order_value),
            "historical_revenue": float(row.net_revenue),
            "total_orders": int(row.frequency),
            "last_purchase_date": _date(row.last_purchase_date),
            # Do not invent names, geography, segments, or churn classifications.
            "country": None,
            "status": None,
            "segment": None,
            "churn_risk": None,
        }
        for row in customer_metrics.itertuples(index=False)
    ]

    cutoff = _date(metadata["prediction_cutoff"])
    model_version = str(metadata["model_version"])
    policy_version = str(metadata["policy_version"])
    model_run_id = str(metadata.get("run_id") or f"{model_version}_{policy_version}_{cutoff}")
    model_run = {
        "model_run_id": model_run_id,
        "run_id": model_run_id,
        "model_name": str(metadata["model_name"]),
        "version": model_version,
        "cutoff_date": cutoff,
        "horizon_days": int(metadata["horizon_days"]),
        "data_source_version": "UCI_Online_Retail_II_v1",
        "policy_version": policy_version,
        "policy_status": str(metadata.get("policy_status", POLICY_STATUS)),
        "training_cohort_size": int(metadata["sample_counts"]["train"] + metadata["sample_counts"]["validation"] + metadata["sample_counts"]["test"]),
        "status": "completed",
        "evaluation_summary": metadata.get("evaluation_summary"),
        "seed": metadata.get("seed"),
        "code_commit": metadata.get("code_commit"),
        "data_hash": metadata.get("data_hash"),
        "code_worktree_dirty": metadata.get("code_worktree_dirty"),
    }
    prediction_rows = [
        {
            "customer_id": _customer_key(row.customer_id),
            "signed_90d_forecast": float(row.predicted_net_revenue_90d),
            "cutoff": cutoff,
            "horizon": int(metadata["horizon_days"]),
            "run_id": model_run_id,
            # Keep the current M3 importer field until its schema is migrated.
            "predicted_90d_revenue": float(row.predicted_net_revenue_90d),
        }
        for row in predictions.itertuples(index=False)
    ]

    eval_rows = []
    for row in evaluation.itertuples(index=False):
        split = str(row.stage)
        model = str(row.model)
        for metric_name, val in (
            ("MAE", row.mae),
            ("RMSE", row.rmse),
            ("Bias", row.bias),
            ("zero_spend_share", row.zero_spend_share),
        ):
            eval_rows.append({
                "split_name": split,
                "metric_name": f"{model}.{metric_name}",
                "metric_value": float(val),
                "sample_count": int(row.n_customers),
                "is_baseline": model != str(metadata["model_name"]),
            })

    files = {
        "customers_metrics.json": metric_rows,
        "predictions_90d.json": {"model_run": model_run, "predictions": prediction_rows},
        "model_evaluation.json": {"model_run_id": model_run["model_run_id"], "splits": eval_rows},
    }
    for filename, value in files.items():
        (output_dir / filename).write_text(
            json.dumps(value, separators=(",", ":"), allow_nan=False),
            encoding="utf-8",
        )
