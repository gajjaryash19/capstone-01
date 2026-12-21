"""Central settings for the offline CLV data pipeline, importing shared constants from clv_core."""
from pathlib import Path
import sys

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from clv_core.config import (  # noqa: E402
    COLUMN_RENAMES,
    CURRENCY,
    FEATURE_COLUMNS,
    HORIZON_DAYS,
    MODEL_NAME,
    MODEL_VERSION,
    NON_PRODUCT_STOCK_CODES,
    POLICY_STATUS,
    POLICY_VERSION,
    RANDOM_STATE,
)

# ---------- Paths (relative to the repository root) ----------
RAW_XLSX = REPO_ROOT / "ml" / "data" / "raw" / "online_retail_II.xlsx"   # never committed
PROCESSED_DIR = REPO_ROOT / "ml" / "data" / "processed"                  # never committed
CLEAN_LINES_CSV = PROCESSED_DIR / "clean_lines.csv.gz"
CLEAN_LINES_PARQUET = PROCESSED_DIR / "clean_lines.parquet"
EXPORT_DIR = REPO_ROOT / "ml" / "data" / "exports"                       # small, committed
DOCS_DATA_DIR = REPO_ROOT / "docs" / "data"

# Cutoff = "pretend today". Features use rows BEFORE the cutoff only;
# the target uses the 90 days AFTER it. Target windows never overlap
# the next stage's feature cutoff (train -> validation -> test).
TRAIN_CUTOFFS = [pd.Timestamp("2010-09-01"), pd.Timestamp("2010-12-01"), pd.Timestamp("2011-03-01")]
VALIDATION_CUTOFF = pd.Timestamp("2011-06-01")   # target ends 2011-08-30
TEST_CUTOFF = pd.Timestamp("2011-09-09")         # target ends 2011-12-08 (last full 90 days)

# Supplementary non-overlapping 90-day windows.
ROLLING_TEST_CUTOFFS = [
    pd.Timestamp("2011-03-01"),
    pd.Timestamp("2011-06-01"),
    pd.Timestamp("2011-09-09"),
]
