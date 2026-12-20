"""Cohort distribution drift detection across consecutive store uploads."""
from __future__ import annotations

import json
import math
from typing import Any, Dict, List, Optional

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.models import ModelRun


def compute_snapshot_profile(clean: pd.DataFrame, snap: pd.DataFrame) -> Dict[str, float]:
    """Summarize key order and customer distribution statistics for drift comparison."""
    cancel_share = float(clean["is_cancellation"].mean()) if len(clean) else 0.0
    return {
        "customer_count": float(len(snap)),
        "mean_aov": round(float(snap["avg_order_value"].mean()) if len(snap) else 0.0, 4),
        "median_aov": round(float(snap["avg_order_value"].median()) if len(snap) else 0.0, 4),
        "mean_frequency": round(float(snap["frequency"].mean()) if len(snap) else 0.0, 4),
        "mean_recency_days": round(float(snap["recency_days"].mean()) if len(snap) else 0.0, 4),
        "cancel_share": round(cancel_share, 4),
    }


def detect_upload_drift(
    db: Session,
    *,
    owner_id: str,
    current_dataset_id: str,
    current_profile: Dict[str, float],
) -> Optional[Dict[str, Any]]:
    """Compare current upload cohort stats against the user's most recent previous run."""
    previous_runs = list(
        db.scalars(
            select(ModelRun)
            .where(
                ModelRun.owner_id == owner_id,
                ModelRun.dataset_id != current_dataset_id,
            )
            .order_by(ModelRun.created_at.desc())
            .limit(5)
        ).all()
    )
    prev_run: Optional[ModelRun] = None
    prev_profile: Optional[Dict[str, float]] = None
    for candidate in previous_runs:
        if not candidate.evaluation_summary:
            continue
        try:
            parsed = json.loads(candidate.evaluation_summary)
        except json.JSONDecodeError:
            continue
        if not isinstance(parsed, dict):
            continue
        profile = parsed.get("cohort_profile")
        if isinstance(profile, dict) and "mean_aov" in profile:
            prev_run = candidate
            prev_profile = profile
            break

    if prev_run is None or prev_profile is None:
        return None

    alerts: List[Dict[str, Any]] = []
    checks = (
        ("mean_aov", "Average order value", 0.35),
        ("mean_frequency", "Orders per customer", 0.35),
        ("cancel_share", "Return / cancellation share", 0.15),
    )
    for key, label, threshold in checks:
        try:
            prev_val = float(prev_profile[key])
            curr_val = float(current_profile[key])
        except (KeyError, ValueError, TypeError):
            continue
        if not math.isfinite(prev_val) or not math.isfinite(curr_val):
            continue
        if key == "cancel_share":
            delta = abs(curr_val - prev_val)
            rel_shift = delta
            triggered = delta >= threshold
        else:
            denom = max(abs(prev_val), 1e-6)
            rel_shift = abs(curr_val - prev_val) / denom
            triggered = prev_val > 0 and rel_shift >= threshold

        if triggered:
            direction = "increased" if curr_val > prev_val else "decreased"
            pct_str = f"{rel_shift * 100:.0f}%"
            alerts.append(
                {
                    "metric": key,
                    "label": label,
                    "previousValue": round(prev_val, 2),
                    "currentValue": round(curr_val, 2),
                    "relativeShiftPct": round(rel_shift * 100, 1),
                    "message": (
                        f"{label} {direction} by {pct_str} compared with your previous upload "
                        f"({prev_val:.2f} → {curr_val:.2f})."
                    ),
                }
            )

    return {
        "comparedRunId": prev_run.model_run_id,
        "comparedDatasetId": prev_run.dataset_id,
        "hasDrift": len(alerts) > 0,
        "alerts": alerts,
    }
