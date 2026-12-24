"""Compatibility wrapper re-exporting shared CLV training and snapshot helpers from clv_core."""
from clv_core.config import FEATURE_COLUMNS, MODEL_NAME, TARGET_COLUMN
from clv_core.features import build_feature_snapshot
from clv_core.models import (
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
]
