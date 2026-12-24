import json
import os
import subprocess
import sys
import threading
import time
import uuid
from datetime import date, timedelta
from decimal import Decimal
from http.server import BaseHTTPRequestHandler, HTTPServer

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import Settings, settings
from backend.app.db.base import Base
from backend.app.db.models import (
    Customer,
    CustomerMetric,
    ModelRun,
    Prediction,
)
from backend.app.db.session import get_db
from backend.app.main import app


def _make_es256_keypair_and_jwks():
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_jwk = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(private_key.public_key()))
    public_jwk["kid"] = "test-es256-kid"
    public_jwk["use"] = "sig"
    public_jwk["alg"] = "ES256"
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    return private_pem, {"keys": [public_jwk]}


@pytest.fixture
def jwks_server():
    private_pem, jwks_payload = _make_es256_keypair_and_jwks()

    class _Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/auth/v1/.well-known/jwks.json":
                body = json.dumps(jwks_payload).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, format, *args):
            return

    server = HTTPServer(("127.0.0.1", 0), _Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        base_url = f"http://127.0.0.1:{server.server_port}"
        yield base_url, private_pem
    finally:
        server.shutdown()
        server.server_close()


@pytest.fixture
def isolated_auth_db(monkeypatch, jwks_server):
    base_url, private_pem = jwks_server
    monkeypatch.setattr(settings, "supabase_url", base_url)
    monkeypatch.setattr(settings, "supabase_jwt_secret", None)

    from backend.app.core.auth import reset_jwks_cache

    reset_jwks_cache()

    test_db_url = os.environ.get("TEST_DATABASE_URL") or settings.database_url
    normalized_url = Settings.normalize_postgres_url(test_db_url)
    schema_name = f"test_auth_{uuid.uuid4().hex[:12]}"

    admin_engine = create_engine(normalized_url)
    with admin_engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema_name}"'))

    engine = create_engine(
        normalized_url,
        connect_args={"options": f"-csearch_path={schema_name}"},
    )
    Base.metadata.create_all(bind=engine)
    test_sessions = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def override_get_db():
        db = test_sessions()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client, test_sessions, base_url, private_pem
    finally:
        app.dependency_overrides.pop(get_db, None)
        reset_jwks_cache()
        engine.dispose()
        with admin_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema_name}" CASCADE'))
        admin_engine.dispose()


def _sign_es256_token(
    private_pem: bytes,
    issuer_base: str,
    *,
    sub: str | None = "user-a-uuid",
    role: str = "authenticated",
    aud: str = "authenticated",
    exp_offset_sec: int = 3600,
    issuer_override: str | None = None,
    kid: str = "test-es256-kid",
) -> str:
    now = int(time.time())
    payload: dict[str, object] = {
        "aud": aud,
        "iss": issuer_override or f"{issuer_base}/auth/v1",
        "iat": now,
        "exp": now + exp_offset_sec,
        "role": role,
    }
    if sub is not None:
        payload["sub"] = sub
    return jwt.encode(payload, private_pem, algorithm="ES256", headers={"kid": kid})


def _long_csv_for_user(customer_prefix: str = "CUST", start_day: date = date(2025, 1, 1)) -> str:
    lines = ["client_id,order_no,purchased_at,order_total,region,full_name"]
    for idx in range(1, 31):
        cid = f"{customer_prefix}-{idx:03d}"
        for step in range(0, 320, 35):
            tx_date = start_day + timedelta(days=step)
            lines.append(
                f"{cid},ORD-{idx}-{step},{tx_date.isoformat()},{100 + idx:.2f},United Kingdom,User {idx}"
            )
    return "\n".join(lines)


def test_all_analytics_and_upload_endpoints_require_authentication(isolated_auth_db):
    client, _, base_url, private_pem = isolated_auth_db

    # Public health and system routes stay accessible
    assert client.get("/").status_code == 200
    assert client.get("/health").status_code == 200
    assert client.get("/api/v1/system").status_code == 200

    protected_calls = [
        ("GET", "/api/v1/summary"),
        ("GET", "/api/v1/dashboard/summary"),
        ("GET", "/api/v1/customers"),
        ("GET", "/api/v1/customers/CUST-001"),
        ("GET", "/api/v1/model/evaluation"),
        ("GET", "/api/v1/model-evaluation"),
        ("GET", "/api/v1/uploads"),
        ("GET", "/api/v1/uploads/nonexistent"),
        ("POST", "/api/v1/uploads/preview"),
        ("POST", "/api/v1/uploads/analyze"),
    ]
    for method, path in protected_calls:
        res = client.request(method, path)
        assert res.status_code == 401, f"{method} {path} returned {res.status_code}"
        assert res.headers.get("www-authenticate") == "Bearer"
        assert res.json()["error"]["code"] == "UNAUTHORIZED"

    # Reject expired, wrong-issuer, wrong-audience, anon-role, and tampered tokens
    bad_tokens = [
        "not-a-jwt",
        _sign_es256_token(private_pem, base_url, exp_offset_sec=-60),
        _sign_es256_token(private_pem, base_url, issuer_override="https://evil.example/auth/v1"),
        _sign_es256_token(private_pem, base_url, aud="wrong-aud"),
        _sign_es256_token(private_pem, base_url, sub=None, role="anon"),
        _sign_es256_token(private_pem, base_url, role="anon"),
        jwt.encode(
            {"sub": "attacker", "aud": "authenticated", "iss": f"{base_url}/auth/v1", "exp": int(time.time()) + 3600},
            key="",
            algorithm="none",
        ),
    ]
    for tok in bad_tokens:
        res = client.get("/api/v1/summary", headers={"Authorization": f"Bearer {tok}"})
        assert res.status_code == 401


def test_hs256_fallback_and_fail_closed_when_unconfigured(isolated_auth_db, monkeypatch):
    client, _, _, _ = isolated_auth_db
    secret = "test-super-secret-signing-key-32bytes"
    monkeypatch.setattr(settings, "supabase_url", None)
    monkeypatch.setattr(settings, "supabase_jwt_secret", secret)

    now = int(time.time())
    valid_hs = jwt.encode(
        {"sub": "hs-user", "aud": "authenticated", "role": "authenticated", "exp": now + 3600},
        secret,
        algorithm="HS256",
    )
    assert client.get("/api/v1/summary", headers={"Authorization": f"Bearer {valid_hs}"}).status_code == 200

    wrong_hs = jwt.encode(
        {"sub": "hs-user", "aud": "authenticated", "role": "authenticated", "exp": now + 3600},
        "wrong-secret-key-at-least-32-bytes!",
        algorithm="HS256",
    )
    assert client.get("/api/v1/summary", headers={"Authorization": f"Bearer {wrong_hs}"}).status_code == 401

    monkeypatch.setattr(settings, "supabase_jwt_secret", None)
    assert client.get("/api/v1/summary", headers={"Authorization": f"Bearer {valid_hs}"}).status_code == 401


def test_per_user_isolation_and_non_destructive_uploads(isolated_auth_db):
    client, test_sessions, base_url, private_pem = isolated_auth_db

    # Seed shared system baseline
    db = test_sessions()
    db.add(Customer(customer_id="SYS-001", country="United Kingdom", name="Baseline Buyer"))
    db.add(
        CustomerMetric(
            customer_id="SYS-001",
            snapshot_date=date(2024, 12, 1),
            frequency=3,
            recency_days=5,
            monetary_value=Decimal("50.00"),
            historical_revenue=Decimal("150.00"),
            total_orders=3,
        )
    )
    db.add(
        ModelRun(
            model_run_id="sys-baseline-1",
            model_name="RandomForestRegressor",
            version="v1",
            cutoff_date=date(2024, 12, 1),
            horizon_days=90,
            currency="GBP",
            training_cohort_size=1,
        )
    )
    db.flush()
    db.add(
        Prediction(
            customer_id="SYS-001",
            model_run_id="sys-baseline-1",
            predicted_90d_revenue=Decimal("75.00"),
        )
    )
    db.commit()
    db.close()

    headers_a = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub='user-a')}"}
    headers_b = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub='user-b')}"}
    headers_c = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub='user-c')}"}

    # User A uploads dataset #1 with overlapping customer ID "CUST-001" in USD
    csv_a1 = _long_csv_for_user(customer_prefix="CUST", start_day=date(2025, 1, 1))
    res_a1 = client.post(
        "/api/v1/uploads/analyze",
        headers=headers_a,
        json={
            "filename": "a_first.csv",
            "csvText": csv_a1,
            "currency": "USD",
            "horizonDays": 90,
            "mapping": {
                "customerId": "client_id",
                "invoiceDate": "purchased_at",
                "invoiceId": "order_no",
                "amountMode": "line_total",
                "amountColumn": "order_total",
                "countryColumn": "region",
                "customerNameColumn": "full_name",
            },
        },
    )
    assert res_a1.status_code == 202
    job_a1 = res_a1.json()["jobId"]
    assert client.get(f"/api/v1/uploads/{job_a1}", headers=headers_a).json()["status"] == "completed"

    # User C (no uploads) still sees only shared system baseline, never User A's data
    summary_c = client.get("/api/v1/summary", headers=headers_c)
    assert summary_c.status_code == 200
    assert summary_c.json()["currency"] == "GBP"
    assert summary_c.json()["totalCustomers"] == 1
    assert client.get("/api/v1/customers/CUST-001", headers=headers_c).status_code == 404

    # User B cannot access User A's upload job (IDOR protection)
    assert client.get(f"/api/v1/uploads/{job_a1}", headers=headers_b).status_code == 404
    assert client.get("/api/v1/uploads", headers=headers_b).json() == []

    # User B uploads a CSV with the SAME customer_id ("CUST-001") in EUR -> no PK collision or wipe
    csv_b = "cid,dt,amt\nCUST-001,2025-05-01,250.00\nONLY-B,2025-05-02,120.00\n"
    res_b = client.post(
        "/api/v1/uploads/analyze",
        headers=headers_b,
        json={
            "filename": "b_data.csv",
            "csvText": csv_b,
            "currency": "EUR",
            "horizonDays": 90,
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "amountMode": "line_total",
                "amountColumn": "amt",
            },
        },
    )
    assert res_b.status_code == 202
    job_b = res_b.json()["jobId"]
    assert client.get(f"/api/v1/uploads/{job_b}", headers=headers_b).json()["status"] == "completed"

    # User A sees A's data (USD, 30), User B sees B's data (EUR, 2), User C still sees system (GBP, 1)
    assert client.get("/api/v1/summary", headers=headers_a).json()["currency"] == "USD"
    assert client.get("/api/v1/summary", headers=headers_a).json()["totalCustomers"] == 30
    assert client.get("/api/v1/summary", headers=headers_b).json()["currency"] == "EUR"
    assert client.get("/api/v1/summary", headers=headers_b).json()["totalCustomers"] == 2
    assert client.get("/api/v1/customers/ONLY-B", headers=headers_a).status_code == 404
    assert client.get("/api/v1/summary", headers=headers_c).json()["currency"] == "GBP"

    # User A uploads a 2nd CSV with an OLDER date range -> active view switches to #2, #1 is NOT wiped
    csv_a2 = "cid,dt,amt\nA2-1,2022-01-01,500.00\nA2-2,2022-01-05,300.00\n"
    res_a2 = client.post(
        "/api/v1/uploads/analyze",
        headers=headers_a,
        json={
            "filename": "a_second.csv",
            "csvText": csv_a2,
            "currency": "CAD",
            "horizonDays": 90,
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "amountMode": "line_total",
                "amountColumn": "amt",
            },
        },
    )
    assert res_a2.status_code == 202
    assert client.get(f"/api/v1/uploads/{res_a2.json()['jobId']}", headers=headers_a).json()["status"] == "completed"

    summary_a2 = client.get("/api/v1/summary", headers=headers_a).json()
    assert summary_a2["currency"] == "CAD"
    assert summary_a2["totalCustomers"] == 2

    # Verify DB still retains system baseline + User A run #1 + User B run + User A run #2
    db_verify = test_sessions()
    runs_count = db_verify.scalar(select(func.count()).select_from(ModelRun))
    assert runs_count == 4
    db_verify.close()


def test_alembic_0004_upgrade_backfills_and_downgrade_roundtrips():
    test_db_url = os.environ.get("TEST_DATABASE_URL") or settings.database_url
    normalized_url = Settings.normalize_postgres_url(test_db_url)
    schema_name = f"test_alembic_{uuid.uuid4().hex[:12]}"

    admin_engine = create_engine(normalized_url)
    with admin_engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema_name}"'))

    schema_engine = create_engine(
        normalized_url,
        connect_args={"options": f"-csearch_path={schema_name}"},
    )
    alembic_env = {
        **os.environ,
        "DATABASE_URL": test_db_url,
        "PGOPTIONS": f"-csearch_path={schema_name}",
    }

    try:
        up_0003 = subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "0003_upload_jobs"],
            env=alembic_env,
            capture_output=True,
            text=True,
            check=False,
        )
        assert up_0003.returncode == 0, up_0003.stderr + up_0003.stdout

        with schema_engine.begin() as conn:
            conn.execute(
                text("INSERT INTO customers (customer_id, country, name) VALUES ('C-1', 'UK', 'Legacy')")
            )
            conn.execute(
                text(
                    "INSERT INTO customer_metrics (customer_id, snapshot_date, frequency, recency_days, monetary_value, historical_revenue, total_orders) "
                    "VALUES ('C-1', '2024-12-01', 2, 10, 25.00, 50.00, 2)"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO model_runs (model_run_id, model_name, version, cutoff_date, horizon_days, currency) "
                    "VALUES ('run-legacy', 'RF', 'v1', '2024-12-01', 90, 'GBP')"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO predictions (customer_id, model_run_id, predicted_90d_revenue) "
                    "VALUES ('C-1', 'run-legacy', 60.00)"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO evaluation_metrics (model_run_id, split_name, metric_name, metric_value, sample_count, is_baseline) "
                    "VALUES ('run-legacy', 'test', 'RF.MAE', 5.0000, 1, false)"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO upload_jobs (job_id, filename, status, stage, currency, horizon_days) "
                    "VALUES ('job-legacy', 'legacy.csv', 'completed', 'completed', 'GBP', 90)"
                )
            )

        up_head = subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            env=alembic_env,
            capture_output=True,
            text=True,
            check=False,
        )
        assert up_head.returncode == 0, up_head.stderr + up_head.stdout

        with schema_engine.begin() as conn:
            row = conn.execute(
                text("SELECT owner_id, dataset_id FROM customers WHERE customer_id = 'C-1'")
            ).one()
            assert tuple(row) == ("system", "default")
            # Tenant users can also store colliding customer_id='C-1' after 0004
            conn.execute(
                text(
                    "INSERT INTO customers (owner_id, dataset_id, customer_id, country) "
                    "VALUES ('user-1', 'ds-1', 'C-1', 'US')"
                )
            )

        down_0003 = subprocess.run(
            [sys.executable, "-m", "alembic", "downgrade", "0003_upload_jobs"],
            env=alembic_env,
            capture_output=True,
            text=True,
            check=False,
        )
        assert down_0003.returncode == 0, down_0003.stderr + down_0003.stdout

        with schema_engine.connect() as conn:
            count = conn.execute(text("SELECT count(*) FROM customers")).scalar_one()
            assert count == 1
    finally:
        schema_engine.dispose()
        with admin_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema_name}" CASCADE'))
        admin_engine.dispose()


def test_clock_skew_compensation_accepts_valid_future_iat_and_rejects_server_expired(
    isolated_auth_db, monkeypatch
):
    client, _, base_url, private_pem = isolated_auth_db
    from backend.app.core import auth as auth_mod

    auth_mod.reset_jwks_cache()
    # Simulate Windows clock 5.5 hours behind real Supabase Auth server UTC (+19800s)
    monkeypatch.setattr(auth_mod, "_get_trusted_clock_offset", lambda url, force_refresh=False: 19800)

    now = int(time.time())
    server_now = now + 19800

    valid_google_style = jwt.encode(
        {
            "aud": "authenticated",
            "iss": f"{base_url}/auth/v1",
            "iat": server_now,
            "exp": server_now + 3600,
            "sub": "google-user-uuid",
            "role": "authenticated",
            "email": "shop@example.test",
        },
        private_pem,
        algorithm="ES256",
        headers={"kid": "test-es256-kid"},
    )
    ok_res = client.get("/api/v1/datasets", headers={"Authorization": f"Bearer {valid_google_style}"})
    assert ok_res.status_code == 200

    # Token expired relative to server_now (even though still > local now!) MUST still fail closed
    expired_on_server = jwt.encode(
        {
            "aud": "authenticated",
            "iss": f"{base_url}/auth/v1",
            "iat": server_now - 3660,
            "exp": server_now - 60,
            "sub": "google-user-uuid",
            "role": "authenticated",
        },
        private_pem,
        algorithm="ES256",
        headers={"kid": "test-es256-kid"},
    )
    bad_res = client.get("/api/v1/datasets", headers={"Authorization": f"Bearer {expired_on_server}"})
    assert bad_res.status_code == 401
    assert bad_res.json()["error"]["code"] == "UNAUTHORIZED"
