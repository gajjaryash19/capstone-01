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
