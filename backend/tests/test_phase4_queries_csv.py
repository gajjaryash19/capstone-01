"""Phase 4 regression coverage for query fallbacks and CSV edge cases."""

from datetime import date

import pandas as pd
import pytest
from sqlalchemy import select

from backend.app.core.config import Settings
from backend.app.db.models import Customer, CustomerMetric, ModelRun
from backend.app.db.queries import (
    get_latest_model_run,
    latest_customer_metric_date_subquery,
    resolve_workspace_with_run,
    resolve_workspace_scope,
)
from backend.app.schemas.upload import CsvColumnMapping
from backend.app.services.csv_upload_service import (
    _clean_transactions,
    _read_csv_dataframe,
    _sniff_csv_delimiter,
    preview_csv,
)
from backend.tests.test_backend_contract import backend_db

pytestmark = pytest.mark.integration


def test_query_helpers_cover_customer_workspace_and_latest_run_filters(backend_db):
    _client, sessions = backend_db
    db = sessions()
    db.add(Customer(owner_id="customer-only", dataset_id="customer-data", customer_id="c1"))
    db.add(Customer(owner_id="run-user", dataset_id="run-data", customer_id="c1"))
    db.add_all(
        [
            ModelRun(
                owner_id="run-user", dataset_id="run-data", model_run_id="older",
                model_name="rf", version="1", cutoff_date=date(2025, 1, 1), horizon_days=90,
            ),
            ModelRun(
                owner_id="run-user", dataset_id="run-data", model_run_id="newer",
                model_name="rf", version="1", cutoff_date=date(2025, 2, 1), horizon_days=30,
            ),
        ]
    )
    db.commit()

    assert resolve_workspace_scope(db, "customer-only") == ("customer-only", "customer-data")
    assert get_latest_model_run(db, owner_id="run-user", dataset_id="run-data").model_run_id == "newer"
    assert get_latest_model_run(db, owner_id="run-user", dataset_id="run-data", horizon_days=90).model_run_id == "older"

    db.add(
        CustomerMetric(
            owner_id="run-user", dataset_id="run-data", customer_id="c1",
            snapshot_date=date(2025, 2, 1),
        )
    )
    db.commit()
    assert resolve_workspace_with_run(db, "run-user", dataset_id="run-data")[2].model_run_id == "newer"
    assert db.scalar(
        select(latest_customer_metric_date_subquery("run-user", "run-data")).where(Customer.customer_id == "c1")
    ) == date(2025, 2, 1)
    db.close()


def test_query_helpers_fall_back_to_system_and_default_workspaces(backend_db):
    _client, sessions = backend_db
    db = sessions()
    assert resolve_workspace_scope(db, "missing-user") == ("system", "default")
    db.add(ModelRun(model_run_id="system-run", model_name="rf", version="1", cutoff_date=date(2025, 1, 1)))
    db.commit()
    assert resolve_workspace_scope(db, "missing-user") == ("system", "default")
    db.close()


def test_csv_reader_and_preview_handle_empty_and_header_only_inputs():
    assert _sniff_csv_delimiter("   ") is None
    with pytest.raises(ValueError, match="CSV file is empty"):
        _read_csv_dataframe("\ufeff  ")
    with pytest.raises(ValueError, match="CSV file is empty"):
        preview_csv("empty.csv", "")

    preview = preview_csv("header.csv", "customer,date,amount\n")
    assert preview.totalRows == 0
    assert preview.columns == ["customer", "date", "amount"]


def test_csv_cleaning_quantity_price_mode_and_optional_invoice_fallback():
    raw = pd.DataFrame(
        [
            {"customer": "1.0", "date": "2025-01-01", "qty": "2", "price": "$5.25"},
            {"customer": "2", "date": "2025-01-02", "qty": "1", "price": "-3"},
        ]
    )
    clean, notes = _clean_transactions(
        raw,
        CsvColumnMapping(
            customerId="customer", invoiceDate="date", amountMode="quantity_x_price",
            quantityColumn="qty", unitPriceColumn="price",
        ),
    )
    assert clean["customer_id"].tolist() == ["1", "2"]
    assert clean["line_revenue"].tolist() == [10.5, -3.0]
    assert clean["invoice"].tolist() == ["SYN-1_2025-01-01", "SYN-2_2025-01-02"]
    assert notes["clean_rows"] == 2
    assert clean["is_cancellation"].tolist() == [False, True]


def test_settings_normalizes_postgres_and_requires_remote_ssl():
    assert Settings.normalize_postgres_url("postgres://host/db").startswith("postgresql+psycopg2://")
    assert Settings.normalize_postgres_url("postgresql://host/db").startswith("postgresql+psycopg2://")
    assert "sslmode=require" in Settings.normalize_postgres_url("postgresql://x.supabase.co/db")
    assert Settings.normalize_postgres_url("postgresql://host/db?sslmode=disable").endswith("sslmode=disable")
