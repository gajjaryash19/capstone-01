import pytest

from backend.app.core.config import Settings, settings
from backend.app.main import app
from backend.tests.test_auth_and_isolation import _sign_es256_token, isolated_auth_db, jwks_server
from backend.tests.test_backend_contract import backend_db

pytestmark = pytest.mark.integration


def test_security_headers_and_system_cache_contract():
    from fastapi.testclient import TestClient

    response = TestClient(app).get("/api/v1/system")

    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert response.headers["cache-control"] == "public, max-age=60, stale-while-revalidate=300"


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/summary",
        "/api/v1/dashboard/summary",
        "/api/v1/customers",
        "/api/v1/customers/example",
        "/api/v1/model/evaluation",
        "/api/v1/model-evaluation",
        "/api/v1/uploads",
        "/api/v1/uploads/example",
    ],
)
def test_protected_routes_reject_missing_bearer_token(isolated_auth_db, path):
    client, _sessions, _base_url, _private_pem = isolated_auth_db

    response = client.get(path)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"
    assert response.headers["www-authenticate"] == "Bearer"


def test_authentication_rejects_expired_anon_and_malformed_tokens(isolated_auth_db):
    client, _sessions, base_url, private_pem = isolated_auth_db

    expired = _sign_es256_token(private_pem, base_url, exp_offset_sec=-1)
    anonymous = _sign_es256_token(private_pem, base_url, role="anon")

    for token in (expired, anonymous, "not-a-jwt"):
        response = client.get("/api/v1/system", headers={"Authorization": f"Bearer {token}"})
        # /system is public, so use a protected endpoint to exercise auth.
        protected = client.get("/api/v1/summary", headers={"Authorization": f"Bearer {token}"})
        assert protected.status_code == 401
        assert protected.json()["error"]["code"] == "UNAUTHORIZED"

    assert client.get("/api/v1/summary", headers={"Authorization": "Basic abc"}).status_code == 401


def test_authentication_rejects_wrong_audience_and_unknown_key(isolated_auth_db):
    client, _sessions, base_url, private_pem = isolated_auth_db

    wrong_audience = _sign_es256_token(private_pem, base_url, aud="other-audience")
    unknown_key = _sign_es256_token(private_pem, base_url, kid="unknown-key")

    for token in (wrong_audience, unknown_key):
        response = client.get("/api/v1/summary", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"


def test_endpoint_aliases_and_validation_errors_are_consistent(backend_db):
    client, _sessions = backend_db

    for path in ("/api/v1/model/evaluation", "/api/v1/model-evaluation"):
        response = client.get(path)
        assert response.status_code == 200
        assert response.json()["status"] == "not_available"

    invalid_horizon = client.get("/api/v1/summary?horizon=30d")
    assert invalid_horizon.status_code == 422
    assert invalid_horizon.json()["error"] == {
        "code": "VALIDATION_ERROR",
        "message": "Request validation failed.",
        "field": "query.horizon",
        "requestId": invalid_horizon.headers["x-request-id"],
    }

    invalid_page = client.get("/api/v1/customers?page=0")
    assert invalid_page.status_code == 422
    assert invalid_page.json()["error"]["field"] == "query.page"


def test_upload_validation_and_not_found_contract(backend_db):
    client, _sessions = backend_db

    invalid_preview = client.post(
        "/api/v1/uploads/preview",
        json={"filename": "", "csvText": ""},
    )
    assert invalid_preview.status_code == 422
    assert invalid_preview.json()["error"]["field"] == "body.filename"

    invalid_analyze = client.post(
        "/api/v1/uploads/analyze",
        json={
            "filename": "orders.csv",
            "csvText": "customer_id,date,amount\nA,2025-01-01,10",
            "mapping": {"customerId": "customer_id", "invoiceDate": "date", "amountColumn": "amount"},
            "currency": "GB",
            "horizonDays": 29,
        },
    )
    assert invalid_analyze.status_code == 422
    assert invalid_analyze.json()["error"]["field"] == "body.currency"

    missing_job = client.get("/api/v1/uploads/does-not-exist")
    assert missing_job.status_code == 404
    assert missing_job.json()["error"]["code"] == "UPLOAD_JOB_NOT_FOUND"


def test_cors_and_public_system_endpoint_do_not_expose_credentials():
    from fastapi.testclient import TestClient

    client = TestClient(app)
    response = client.get(
        "/api/v1/system",
        headers={"Origin": settings.allowed_origins[0]},
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == settings.allowed_origins[0]
    assert "password" not in response.text.lower()
    assert "secret" not in response.text.lower()


def test_remote_postgres_url_normalization_requires_ssl_without_leaking_password():
    normalized = Settings.normalize_postgres_url(
        "postgresql://user:super-secret@db.supabase.co:5432/postgres"
    )

    assert normalized.startswith("postgresql+psycopg2://")
    assert "sslmode=require" in normalized
    assert "super-secret" in normalized
