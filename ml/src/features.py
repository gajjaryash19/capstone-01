"""Leakage-free customer snapshots delegating to shared clv_core.features."""
import importlib.util
import pandas as pd

import config
from clv_core.features import (
    build_feature_snapshot,
    build_labelled_snapshots,
    check_target_is_observed as _core_check_target_is_observed,
)


def load_clean_lines(path=None):
    if path is None and config.CLEAN_LINES_PARQUET.exists() and (
        importlib.util.find_spec("pyarrow") is not None
        or importlib.util.find_spec("fastparquet") is not None
    ):
        return pd.read_parquet(config.CLEAN_LINES_PARQUET)
    path = path or config.CLEAN_LINES_CSV
    return pd.read_csv(path, parse_dates=["invoice_date"])


def build_snapshot(lines, cutoff, horizon_days=config.HORIZON_DAYS, with_target=True):
    """Build one row per eligible customer at `cutoff` via shared clv_core logic."""
    return build_feature_snapshot(lines, cutoff, horizon_days, with_target=with_target)


def check_target_is_observed(lines, cutoff, horizon_days=config.HORIZON_DAYS):
    """Guard against censoring: the full horizon after `cutoff` must exist."""
    _core_check_target_is_observed(lines, cutoff, horizon_days)


def build_labelled(lines, cutoffs):
    """Stack snapshots for several cutoffs."""
    return build_labelled_snapshots(lines, cutoffs, config.HORIZON_DAYS)
