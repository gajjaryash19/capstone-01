"""Exercise CLI diagnostics without network access or real credentials."""

import sys
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from sqlalchemy import create_engine, event

from backend.app.cli import verify_supabase as cli
from backend.app.db.models import Customer


@pytest.fixture
def diagnostic(monkeypatch):
    engine = create_engine("sqlite://")
    # The PostgreSQL diagnostic starts with SELECT version().
    with engine.connect() as conn:
        conn.connection.driver_connection.create_function("version", 0, lambda: "test")

    @event.listens_for(engine, "before_cursor_execute", retval=True)
    def emulate_pg_tables(conn, cursor, statement, parameters, context, executemany):
        if "FROM pg_tables" in statement:
            return (
                "SELECT name AS tablename, 1 AS rowsecurity FROM sqlite_master WHERE type='table'",
                (),
            )
        return statement, parameters

    monkeypatch.setattr(cli, "create_engine", lambda *args, **kwargs: engine)
    monkeypatch.setattr(cli, "settings", SimpleNamespace(
        sqlalchemy_database_url="postgresql://user:private@db.example.invalid/db",
        supabase_url=None,
        supabase_key="hidden-token",
    ))
    monkeypatch.setattr(cli, "SessionLocal", Mock())
    monkeypatch.setattr(cli, "seed_pipeline_exports", Mock())

    def migrate():
        with engine.begin() as conn:
            for table in Customer.metadata.tables:
                conn.exec_driver_sql(f"CREATE TABLE {table} (id INTEGER)")

    monkeypatch.setattr(cli, "run_migrations", Mock(side_effect=migrate))
    yield engine
    engine.dispose()


@pytest.mark.parametrize("failure", [None, "migration", "seed"])
def test_diagnostic_migrates_before_seeding(diagnostic, failure, capsys):
    if failure == "migration":
        cli.run_migrations.side_effect = RuntimeError("private")
    if failure == "seed":
        cli.seed_pipeline_exports.side_effect = RuntimeError("private")
    cli.seed_pipeline_exports.return_value = (
        SimpleNamespace(customers_processed=3, predictions_imported=3), 2
    )
    assert cli.check_supabase_connection(True, True) is (failure is None)
    cli.run_migrations.assert_called_once_with()
    if failure == "migration":
        cli.SessionLocal.assert_not_called()
    else:
        db = cli.SessionLocal.return_value
        cli.seed_pipeline_exports.assert_called_once_with(db)
        db.close.assert_called_once_with()
    output = capsys.readouterr().out
    assert "private" not in output
    assert "hidden-token" not in output
    if failure is None:
        assert "Row-Level Security (RLS) enabled" in output
        assert "Processed 3 customers" in output


def test_missing_tables_exit_without_implicit_migration(diagnostic, monkeypatch):
    monkeypatch.setattr(sys, "argv", ["verify_supabase"])
    with pytest.raises(SystemExit) as error:
        cli.main()
    assert error.value.code == 1
    cli.run_migrations.assert_not_called()
    cli.SessionLocal.assert_not_called()


def test_connection_failure_redacts_details(diagnostic, monkeypatch, capsys, caplog):
    monkeypatch.setattr(diagnostic, "connect", Mock(side_effect=OSError("private")))
    assert cli.check_supabase_connection() is False
    assert "private" not in capsys.readouterr().out + caplog.text


def test_env_update_preserves_other_entries(tmp_path, monkeypatch):
    monkeypatch.setattr(cli, "REPO_ROOT", tmp_path)
    path = tmp_path / ".env"
    path.write_text("OTHER=keep\nDATABASE_URL=old\n", encoding="utf-8")
    cli.update_env_file("new", "https://example.invalid", "example")
    cli.update_env_file("updated")
    lines = path.read_text(encoding="utf-8").splitlines()
    assert [line for line in lines if line.startswith("DATABASE_URL=")] == ["DATABASE_URL=updated"]
    assert "OTHER=keep" in lines
    assert "VITE_SUPABASE_PUBLISHABLE_KEY=example" in lines
