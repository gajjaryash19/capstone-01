"""Compatibility wrapper re-exporting shared CLV training and snapshot helpers from clv_core."""
from clv_core.config import FEATURE_COLUMNS, MODEL_NAME, TARGET_COLUMN
from clv_core.features import build_feature_snapshot
from clv_core.models import (
    _evaluate_online_split as _evaluate_split,
    baseline_prev90 as _baseline_prev_horizon,
    baseline_rate as _baseline_rate,
    compute_eval_metrics,
    train_and_predict_clv,
)

__all__ = [
    "FEATURE_COLUMNS",
    "MODEL_NAME",
    "TARGET_COLUMN",
    "build_feature_snapshot",
    "compute_eval_metrics",
    "train_and_predict_clv",
    "_baseline_prev_horizon",
    "_baseline_rate",
    "_evaluate_split",
]
