"""Central settings for the CLV data pipeline (owner: M2).

Every policy decision lives here so it can be explained in one place.
All values marked PROPOSED must be approved by M1 (see docs/data/data_policy.md).
"""
from pathlib import Path

import pandas as pd

# ---------- Paths (relative to the repository root) ----------
REPO_ROOT = Path(__file__).resolve().parents[1]
RAW_XLSX = REPO_ROOT / "data" / "raw" / "online_retail_II.xlsx"   # never committed
PROCESSED_DIR = REPO_ROOT / "data" / "processed"                  # never committed
CLEAN_LINES_CSV = PROCESSED_DIR / "clean_lines.csv.gz"
EXPORT_DIR = REPO_ROOT / "data-pipeline" / "exports"              # small, committed
DOCS_DATA_DIR = REPO_ROOT / "docs" / "data"

# ---------- Prediction problem ----------
HORIZON_DAYS = 90            # we predict net revenue in the next 90 days
CURRENCY = "GBP"             # the UCI file is in pounds sterling

# Cutoff = "pretend today". Features use rows BEFORE the cutoff only;
# the target uses the 90 days AFTER it. Target windows never overlap
# the next stage's feature cutoff (train -> validation -> test).
TRAIN_CUTOFFS = [pd.Timestamp("2010-09-01"), pd.Timestamp("2010-12-01"), pd.Timestamp("2011-03-01")]
VALIDATION_CUTOFF = pd.Timestamp("2011-06-01")   # target ends 2011-08-30
TEST_CUTOFF = pd.Timestamp("2011-09-09")         # target ends 2011-12-08 (last full 90 days)

# Supplementary rolling-origin test windows. These are separate from the
# fixed train/validation/test stages consumed by the current M3 importer.
ROLLING_TEST_CUTOFFS = [
    pd.Timestamp("2011-03-01"),
    pd.Timestamp("2011-06-01"),
    pd.Timestamp("2011-09-09"),
]

# ---------- Cleaning policy (PROPOSED) ----------
# Rows with these stock codes are services/fees/adjustments, not product sales.
NON_PRODUCT_STOCK_CODES = {
    "POST", "D", "DOT", "M", "BANK CHARGES", "AMAZONFEE", "S", "B",
    "ADJUST", "ADJUST2", "CRUK", "TEST001", "TEST002", "PADS", "SAMPLES", "C2",
}

# Column names differ slightly between UCI versions; map them to one standard.
COLUMN_RENAMES = {
    "Invoice": "invoice", "InvoiceNo": "invoice",
    "StockCode": "stock_code",
    "Description": "description",
    "Quantity": "quantity",
    "InvoiceDate": "invoice_date",
    "Price": "unit_price", "UnitPrice": "unit_price",
    "Customer ID": "customer_id", "CustomerID": "customer_id",
    "Country": "country",
}

# ---------- Model ----------
RANDOM_STATE = 42
MODEL_NAME = "RandomForestRegressor"
# Bump when the published M2 evaluation/handoff artifact contract changes so
# an importer run cannot collide with already-published v1 evaluation rows.
MODEL_VERSION = "m2-rf-v2"
POLICY_VERSION = "m2-cleaning-policy-proposed-v1"

FEATURE_COLUMNS = [
    "recency_days", "tenure_days", "frequency", "net_revenue", "sales_revenue",
    "return_revenue", "avg_order_value", "rev_last_90d", "rev_last_180d",
    "orders_last_90d", "orders_last_180d",
]
