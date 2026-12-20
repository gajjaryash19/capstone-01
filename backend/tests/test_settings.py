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
