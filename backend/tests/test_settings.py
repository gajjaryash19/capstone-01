import pytest
from pydantic import ValidationError

from backend.app.core.config import Settings


def test_database_url_is_required(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(ValidationError, match="database_url"):
        Settings(_env_file=None)


def test_database_url_rejects_sqlite(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///./valora.db")

    with pytest.raises(ValidationError, match="PostgreSQL"):
        Settings(_env_file=None)


def test_database_url_normalizes_postgres_schemes(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/clv")
    cfg = Settings(_env_file=None)
    assert cfg.sqlalchemy_database_url == "postgresql+psycopg2://user:pass@localhost:5432/clv"

    monkeypatch.setenv("DATABASE_URL", "postgres://user:pass@localhost:5432/clv")
    cfg_short = Settings(_env_file=None)
    assert cfg_short.sqlalchemy_database_url == "postgresql+psycopg2://user:pass@localhost:5432/clv"


def test_monitoring_is_opt_in_and_omits_upload_bodies_and_frame_locals(monkeypatch):
    import sentry_sdk

    from backend.app.core.config import settings
    from backend.app.core.observability import init_observability

    calls = []
    monkeypatch.setattr(sentry_sdk, "init", lambda **options: calls.append(options))
    assert not init_observability(settings.model_copy(update={"sentry_dsn": None}))
    assert calls == []
    assert init_observability(settings.model_copy(update={"sentry_dsn": "test-only"}))
    assert calls[0]["max_request_body_size"] == "never"
    assert calls[0]["include_local_variables"] is False
    assert calls[0]["send_default_pii"] is False
