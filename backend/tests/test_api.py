from fastapi.testclient import TestClient

from backend.app.db.session import get_db
from backend.app.main import app

client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert "running" in response.json()["message"]


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_health_endpoint_detailed():
    response = client.get("/health?detailed=true")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "database": "connected"}


def test_health_endpoint_degraded_when_database_fails():
    class BrokenSession:
        def execute(self, *_args, **_kwargs):
            raise RuntimeError("postgresql://user:secret@host:5432/db connection failed")

    def override_broken_db():
        yield BrokenSession()

    app.dependency_overrides[get_db] = override_broken_db
    try:
        response = client.get("/health")
    finally:
        app.dependency_overrides.pop(get_db, None)

    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "database": "disconnected"}


def test_system_endpoint():
    response = client.get("/api/v1/system")

    assert response.status_code == 200
    data = response.json()
    assert "app_name" in data
    assert "version" in data
    assert data["status"] == "healthy"


def test_access_logs_correlate_without_exposing_customer_paths_or_query_strings(caplog):
    import logging
    from backend.app.main import create_app

    application = create_app()

    @application.get("/shop/{buyer}")
    def shop(buyer: str):
        raise RuntimeError("private")

    with caplog.at_level(logging.INFO), TestClient(application, raise_server_exceptions=False) as test_client:
        for url, status, template in (
            ("/health?query=private", 200, "/health"),
            ("/api/v1/health?query=private", 200, "/api/v1/health"),
            ("/api/v1/customers/private", 401, "/api/v1/customers/{customer_id}"),
            ("/unknown-private", 404, "<unmatched>"),
            ("/shop/private", 500, "/shop/{buyer}"),
        ):
            caplog.clear()
            response = test_client.get(url)
            assert response.status_code == status
            records = [r for r in caplog.records if r.name.startswith("backend.app")]
            assert any(r.getMessage() == f"HTTP GET {template} {status}" for r in records)
            for record in records:
                assert record.request_id == response.headers["x-request-id"]
                assert "private" not in record.getMessage()


def test_unhandled_error_keeps_request_id_without_leaking_to_next_request():
    from backend.app.main import create_app
    from backend.app.core.logging import request_id_ctx

    application = create_app()

    @application.get("/broken")
    def broken():
        raise RuntimeError("sensitive detail")

    with TestClient(application, raise_server_exceptions=False) as test_client:
        response = test_client.get("/broken", headers={"X-Request-ID": "failure-42"})
        assert response.status_code == 500
        assert response.headers.get("x-request-id") == "failure-42"
        assert response.json()["error"]["requestId"] == "failure-42"
        assert "sensitive detail" not in response.text
        second = test_client.get("/broken", headers={"X-Request-ID": "invalid id"})
        assert second.headers["x-request-id"] == second.json()["error"]["requestId"]
        assert second.headers["x-request-id"] not in {"failure-42", "invalid id", "-"}
    assert request_id_ctx.get() == "-"
