"""Centralized domain constants, cleaning policy rules, and feature definitions."""
from __future__ import annotations

HORIZON_DAYS = 90
CURRENCY = "GBP"
RANDOM_STATE = 42

MODEL_NAME = "RandomForestRegressor"
MODEL_VERSION = "m2-rf-v2"
POLICY_VERSION = "m1-cleaning-policy-approved-v1"
POLICY_STATUS = "approved"

# Approved exclusion list of non-product service/adjustment stock codes.
NON_PRODUCT_STOCK_CODES = {
    "POST",
    "D",
    "DOT",
    "M",
    "BANK CHARGES",
    "AMAZONFEE",
    "S",
    "B",
    "ADJUST",
    "ADJUST2",
    "CRUK",
    "TEST001",
    "TEST002",
    "PADS",
    "SAMPLES",
    "C2",
}

COLUMN_RENAMES = {
    "Invoice": "invoice",
    "InvoiceNo": "invoice",
    "StockCode": "stock_code",
    "Description": "description",
    "Quantity": "quantity",
    "InvoiceDate": "invoice_date",
    "Price": "unit_price",
    "UnitPrice": "unit_price",
    "Customer ID": "customer_id",
    "CustomerID": "customer_id",
    "Country": "country",
}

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
PURCHASE_TARGET_COLUMN = "target_has_purchase_90d"
