import json
from datetime import date, timedelta

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import text

from backend.app.core.config import Settings, settings
from backend.app.core.rate_limit import SlidingWindowRateLimiter, reset_upload_rate_limiter
from backend.app.db.base import Base
from backend.app.db.models import AuditLog, ColumnMappingPreset, Customer, Dataset, UploadJob, Workspace
from backend.app.db.rls import ALL_RLS_TABLES, apply_rls_policies
from backend.app.main import create_app
from backend.app.schemas.upload import CsvColumnMapping
from backend.app.services.csv_upload_service import suggest_column_mapping
from clv_core.cleaning import validate_csv_transactions
from backend.tests.test_auth_and_isolation import _sign_es256_token, isolated_auth_db, jwks_server  # noqa: F401


def test_production_cors_lockdown_and_docs_toggle():
    with pytest.raises(ValidationError, match="Wildcard"):
        Settings(
            _env_file=None,
            database_url="postgresql://user:pass@localhost:5432/clv",
            environment="production",
            cors_origins="*",
        )

    with pytest.raises(ValidationError, match="HTTPS"):
        Settings(
            _env_file=None,
            database_url="postgresql://user:pass@localhost:5432/clv",
            environment="production",
            cors_origins="http://app.vyora.example",
        )

    with pytest.raises(ValidationError, match="Localhost"):
        Settings(
            _env_file=None,
            database_url="postgresql://user:pass@localhost:5432/clv",
            environment="production",
            cors_origins="https://localhost:5173",
        )

    prod_cfg = Settings(
        _env_file=None,
        database_url="postgresql://user:pass@localhost:5432/clv",
        environment="production",
        cors_origins="https://app.vyora.example",
    )
    assert prod_cfg.api_docs_enabled is False
    prod_app = create_app(prod_cfg)
    prod_client = TestClient(prod_app)
    assert prod_client.get("/docs").status_code == 404
    assert prod_client.get("/openapi.json").status_code == 404

    override_cfg = Settings(
        _env_file=None,
        database_url="postgresql://user:pass@localhost:5432/clv",
        environment="production",
        cors_origins="https://app.vyora.example",
        enable_api_docs=True,
    )
    assert override_cfg.api_docs_enabled is True
    override_client = TestClient(create_app(override_cfg))
    assert override_client.get("/openapi.json").status_code == 200


def test_sliding_window_rate_limiter_enforces_burst_limit_and_recovers():
    now = [100.0]
    limiter = SlidingWindowRateLimiter(clock=lambda: now[0])

    assert limiter.check_and_record("user-1", max_requests=2, window_seconds=30) is None
    assert limiter.check_and_record("user-1", max_requests=2, window_seconds=30) is None
    retry_after = limiter.check_and_record("user-1", max_requests=2, window_seconds=30)
    assert retry_after == 30

    # Different user is unaffected
    assert limiter.check_and_record("user-2", max_requests=2, window_seconds=30) is None

    # After window expires, user-1 is allowed again
    now[0] = 131.0
    assert limiter.check_and_record("user-1", max_requests=2, window_seconds=30) is None


def test_mixed_currency_detection_in_column_and_symbols():
    df_mixed_col = pd.DataFrame(
        [
            {"cid": "C1", "dt": "2025-01-05", "amt": "100.00", "currency": "GBP"},
            {"cid": "C2", "dt": "2025-01-06", "amt": "120.00", "currency": "USD"},
        ]
    )
    mapping = CsvColumnMapping(
        customerId="cid",
        invoiceDate="dt",
        amountMode="line_total",
        amountColumn="amt",
        currencyColumn="currency",
    )
    report = validate_csv_transactions(df_mixed_col, mapping)
    assert report["verdict"] == "warn"
    currency_check = next(c for c in report["checks"] if c["key"] == "currency_mix")
    assert currency_check["status"] == "warn"
    assert "GBP" in currency_check["message"] and "USD" in currency_check["message"]

    df_mixed_symbols = pd.DataFrame(
        [
            {"cid": "C1", "dt": "2025-01-05", "amt": "£100.00"},
            {"cid": "C2", "dt": "2025-01-06", "amt": "$120.00"},
        ]
    )
    report_sym = validate_csv_transactions(
        df_mixed_symbols,
        CsvColumnMapping(
            customerId="cid",
            invoiceDate="dt",
            amountMode="line_total",
            amountColumn="amt",
        ),
    )
    assert report_sym["verdict"] == "warn"
    sym_check = next(c for c in report_sym["checks"] if c["key"] == "currency_mix")
    assert sym_check["status"] == "warn"

    df_single = pd.DataFrame(
        [
            {"cid": "C1", "dt": "2025-01-05", "amt": "100.00", "curr": "EUR"},
            {"cid": "C2", "dt": "2025-01-06", "amt": "120.00", "curr": "eur"},
        ]
    )
    report_single = validate_csv_transactions(
        df_single,
        CsvColumnMapping(
            customerId="cid",
            invoiceDate="dt",
            amountMode="line_total",
            amountColumn="amt",
        ),
    )
    single_check = next(c for c in report_single["checks"] if c["key"] == "currency_mix")
    assert single_check["status"] == "pass"
    assert "EUR" in single_check["metric"]

    suggested = suggest_column_mapping(["customer_id", "order_date", "amount", "currency_code"])
    assert suggested.currencyColumn == "currency_code"


def test_rls_covers_every_owner_scoped_model_table():
    owner_tables = {
        table.name
        for table in Base.metadata.tables.values()
        if "owner_id" in table.c
    }
    assert set(ALL_RLS_TABLES) == owner_tables


def test_postgres_rls_enforces_database_level_isolation(isolated_auth_db):
    _, test_sessions, _, _ = isolated_auth_db
    db = test_sessions()
    try:
        conn = db.connection()
        apply_rls_policies(conn)
        conn.execute(text("INSERT INTO workspaces (id, owner_id, name) VALUES ('system', 'system', 'Demo')"))
        conn.execute(text("INSERT INTO workspaces (id, owner_id, name) VALUES ('user-a', 'user-a', 'A')"))
        conn.execute(text("INSERT INTO workspaces (id, owner_id, name) VALUES ('user-b', 'user-b', 'B')"))
        conn.execute(
            text(
                "INSERT INTO upload_jobs "
                "(job_id, owner_id, filename, status, stage, currency, horizon_days) "
                "VALUES ('job-a', 'user-a', 'a.csv', 'completed', 'completed', 'GBP', 90), "
                "('job-b', 'user-b', 'b.csv', 'completed', 'completed', 'GBP', 90)"
            )
        )
        db.commit()

        role_name = f"vyora_rls_probe_{date.today().strftime('%Y%m%d')}"
        conn = db.connection()
        conn.execute(
            text(
                f"""
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role_name}') THEN
                        CREATE ROLE "{role_name}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
                    END IF;
                END
                $$;
                """
            )
        )
        schema_name = conn.execute(text("SELECT current_schema()")).scalar_one()
        conn.execute(text(f'GRANT USAGE ON SCHEMA "{schema_name}" TO "{role_name}"'))
        conn.execute(text(f'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "{schema_name}" TO "{role_name}"'))
        conn.execute(text(f'GRANT EXECUTE ON FUNCTION vyora_current_owner_id() TO "{role_name}"'))

        conn.execute(text("SELECT set_config('app.current_owner_id', 'user-a', true)"))
        conn.execute(text(f'SET LOCAL ROLE "{role_name}"'))

        visible_workspaces = conn.execute(text("SELECT owner_id FROM workspaces ORDER BY owner_id")).scalars().all()
        assert visible_workspaces == ["system", "user-a"]

        visible_jobs = conn.execute(text("SELECT job_id FROM upload_jobs")).scalars().all()
        assert visible_jobs == ["job-a"]

        # Cross-tenant insert must be rejected by PostgreSQL RLS
        with pytest.raises(Exception):
            conn.execute(
                text(
                    "INSERT INTO upload_jobs "
                    "(job_id, owner_id, filename, status, stage, currency, horizon_days) "
                    "VALUES ('job-forged', 'user-b', 'evil.csv', 'queued', 'queued', 'GBP', 90)"
                )
            )
        db.rollback()
    finally:
        db.close()


def test_upload_rate_limit_remembered_mappings_audit_logs_and_workspace_delete(
    isolated_auth_db,
    monkeypatch,
):
    reset_upload_rate_limiter()
    monkeypatch.setattr(settings, "upload_rate_limit_max_requests", 2)
    monkeypatch.setattr(settings, "upload_rate_limit_window_seconds", 60)

    client, test_sessions, base_url, private_pem = isolated_auth_db
    headers = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub='user-sec')}"}

    csv_rows = ["buyer_ref,tx_dt,gross_amt"]
    for i in range(1, 5):
        csv_rows.append(f"B-{i},15/05/2025,\"{100 + i},50\"")
    csv_text = "\n".join(csv_rows) + "\n"

    # 1. First analyze saves custom mapping & formatting preferences and writes audit log
    res1 = client.post(
        "/api/v1/uploads/analyze",
        headers=headers,
        json={
            "filename": "may_orders.csv",
            "datasetName": "May Store Export",
            "csvText": csv_text,
            "currency": "EUR",
            "horizonDays": 90,
            "dateFormat": "day_first",
            "decimalSeparator": ",",
            "mapping": {
                "customerId": "buyer_ref",
                "invoiceDate": "tx_dt",
                "amountMode": "line_total",
                "amountColumn": "gross_amt",
            },
        },
    )
    assert res1.status_code == 202
    dataset_id = res1.json()["jobId"]

    # 2. Previewing next month's CSV with the same headers automatically recalls saved preferences
    preview_res = client.post(
        "/api/v1/uploads/preview",
        headers=headers,
        json={
            "filename": "june_orders.csv",
            "csvText": "buyer_ref,tx_dt,gross_amt\nB-9,20/06/2025,\"88,25\"\n",
        },
    )
    assert preview_res.status_code == 200
    preview_payload = preview_res.json()
    assert preview_payload["savedPreferences"] is not None
    assert preview_payload["savedPreferences"]["currency"] == "EUR"
    assert preview_payload["savedPreferences"]["dateFormat"] == "day_first"
    assert preview_payload["savedPreferences"]["decimalSeparator"] == ","
    assert preview_payload["savedPreferences"]["mapping"]["customerId"] == "buyer_ref"
    assert preview_payload["validationReport"]["cleanRows"] == 1
    assert preview_payload["validationReport"]["amountSamples"][0]["parsed"] == "88.25"

    # 3. Update & delete dataset record audit trail entries
    patch_res = client.patch(
        f"/api/v1/datasets/{dataset_id}",
        headers=headers,
        json={"name": "May Store Renamed", "currency": "USD"},
    )
    assert patch_res.status_code == 200

    audit_res = client.get("/api/v1/audit-logs", headers=headers)
    assert audit_res.status_code == 200
    actions = [ev["action"] for ev in audit_res.json()["events"]]
    assert "dataset.uploaded" in actions
    assert "dataset.updated" in actions

    # 4. Second analyze succeeds; third rapid analyze within window triggers 429
    res2 = client.post(
        "/api/v1/uploads/analyze",
        headers=headers,
        json={
            "filename": "june_orders.csv",
            "csvText": csv_text,
            "currency": "EUR",
            "horizonDays": 90,
            "dateFormat": "day_first",
            "decimalSeparator": ",",
            "mapping": {
                "customerId": "buyer_ref",
                "invoiceDate": "tx_dt",
                "amountMode": "line_total",
                "amountColumn": "gross_amt",
            },
        },
    )
    assert res2.status_code == 202

    res3 = client.post(
        "/api/v1/uploads/analyze",
        headers=headers,
        json={
            "filename": "july_orders.csv",
            "csvText": csv_text,
            "currency": "EUR",
            "horizonDays": 90,
            "mapping": {
                "customerId": "buyer_ref",
                "invoiceDate": "tx_dt",
                "amountMode": "line_total",
                "amountColumn": "gross_amt",
            },
        },
    )
    assert res3.status_code == 429
    assert "Retry-After" in res3.headers
    assert res3.json()["error"]["code"] == "UPLOAD_RATE_LIMITED"

    # 5. Delete entire workspace clears datasets, jobs, customers, saved presets, and audit logs
    del_ws = client.delete("/api/v1/workspace", headers=headers)
    assert del_ws.status_code == 200
    del_body = del_ws.json()
    assert del_body["datasetsDeleted"] == 2
    assert del_body["uploadJobsDeleted"] == 2

    assert client.get("/api/v1/audit-logs", headers=headers).json()["events"] == []
    db = test_sessions()
    try:
        assert db.query(Dataset).filter_by(owner_id="user-sec").count() == 0
        assert db.query(UploadJob).filter_by(owner_id="user-sec").count() == 0
        assert db.query(Customer).filter_by(owner_id="user-sec").count() == 0
        assert db.query(ColumnMappingPreset).filter_by(owner_id="user-sec").count() == 0
        assert db.query(AuditLog).filter_by(owner_id="user-sec").count() == 0
        assert db.query(Workspace).filter_by(owner_id="user-sec").count() == 0
    finally:
        db.close()
