"""Phase 4 coverage for backend error contracts and operational CLI paths."""

import asyncio
import json
import sys
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from starlette.requests import Request

from backend.app.cli import _bootstrap, import_pipeline, score_segments, seed
from backend.app.core import exceptions, logging as app_logging
from backend.app.services.importer import (
    CustomerMetricRecord,
    EvaluationMetricRecord,
    ModelRunRecord,
    PredictionRecord,
)


def _request(path="/test"):
    return Request({"type": "http", "method": "GET", "path": path, "headers": []})


def _json_body(response):
    return json.loads(response.body.decode("utf-8"))


def test_exception_handlers_preserve_contract_and_hide_internal_details():
    wrapped = asyncio.run(exceptions.handle_http_exception(_request(), HTTPException(404, "gone")))
    assert wrapped.status_code == 404
    assert _json_body(wrapped)["error"]["code"] == "HTTP_404"

    structured = asyncio.run(
        exceptions.handle_http_exception(
            _request(), HTTPException(409, {"error": {"code": "CONFLICT", "message": "duplicate"}})
        )
    )
    assert _json_body(structured)["error"]["code"] == "CONFLICT"

    validation = asyncio.run(
        exceptions.handle_validation_exception(
            _request(), RequestValidationError([{"loc": ("body", "amount"), "msg": "bad", "type": "value_error"}])
        )
    )
    assert validation.status_code == 422
    assert _json_body(validation)["error"]["field"] == "body.amount"

    internal = asyncio.run(exceptions.handle_unhandled_exception(_request("/secret"), RuntimeError("secret")))
    assert internal.status_code == 500
    assert "secret" not in internal.body.decode("utf-8")


def test_import_cli_dry_run_reports_validation_without_commit(monkeypatch, tmp_path, capsys):
    metrics = tmp_path / "metrics.json"
    predictions = tmp_path / "predictions.json"
    metrics.write_text("[]", encoding="utf-8")
    predictions.write_text("{}", encoding="utf-8")

    class FakeDb:
        def close(self):
            self.closed = True

    class FakeImporter:
        def __init__(self, db):
            self.db = db

        def import_from_files(self, *args, **kwargs):
            assert kwargs == {"commit": False}
            return SimpleNamespace(
                status="validated", customers_processed=0, predictions_imported=0,
                total_historical_revenue=0, total_predicted_revenue=0,
            )

    monkeypatch.setattr(import_pipeline, "SessionLocal", lambda: FakeDb())
    monkeypatch.setattr(import_pipeline, "PipelineImporter", FakeImporter)
    monkeypatch.setattr(sys, "argv", ["import_pipeline", "--metrics", str(metrics), "--predictions", str(predictions), "--dry-run"])

    import_pipeline.main()
    output = capsys.readouterr().out
    assert "Status: validated" in output
    assert "No database changes committed" in output


def test_import_cli_missing_file_exits_without_opening_database(monkeypatch, tmp_path):
    monkeypatch.setattr(sys, "argv", ["import_pipeline", "--metrics", str(tmp_path / "missing.json"), "--predictions", str(tmp_path / "also-missing.json")])
    monkeypatch.setattr(import_pipeline, "SessionLocal", lambda: pytest.fail("database must not open"))
    with pytest.raises(SystemExit, match="1"):
        import_pipeline.main()


def test_import_cli_import_failure_closes_database(monkeypatch, tmp_path):
    metrics = tmp_path / "metrics.json"
    predictions = tmp_path / "predictions.json"
    metrics.write_text("[]", encoding="utf-8")
    predictions.write_text("{}", encoding="utf-8")

    class FakeDb:
        closed = False

        def close(self):
            self.closed = True

    db = FakeDb()

    class FailingImporter:
        def __init__(self, _db):
            pass

        def import_from_files(self, *args, **kwargs):
            raise ValueError("bad artifact")

    monkeypatch.setattr(import_pipeline, "SessionLocal", lambda: db)
    monkeypatch.setattr(import_pipeline, "PipelineImporter", FailingImporter)
    monkeypatch.setattr(sys, "argv", ["import_pipeline", "--metrics", str(metrics), "--predictions", str(predictions)])
    with pytest.raises(SystemExit, match="1"):
        import_pipeline.main()
    assert db.closed


def test_score_segments_dry_run_rolls_back_and_closes(monkeypatch, capsys):
    class FakeDb:
        rolled_back = False
        closed = False

        def rollback(self):
            self.rolled_back = True

        def close(self):
            self.closed = True

    db = FakeDb()
    monkeypatch.setattr(score_segments, "SessionLocal", lambda: db)
    monkeypatch.setattr(score_segments, "score_snapshot_metrics", lambda *args, **kwargs: 3)
    monkeypatch.setattr(sys, "argv", ["score_segments", "--dry-run", "--overwrite"])

    score_segments.main()
    assert "Would update 3" in capsys.readouterr().out
    assert db.rolled_back and db.closed


def test_score_segments_failure_rolls_back_and_exits(monkeypatch):
    class FakeDb:
        rolled_back = False
        closed = False

        def rollback(self):
            self.rolled_back = True

        def close(self):
            self.closed = True

    db = FakeDb()
    monkeypatch.setattr(score_segments, "SessionLocal", lambda: db)
    monkeypatch.setattr(score_segments, "score_snapshot_metrics", lambda *args, **kwargs: (_ for _ in ()).throw(RuntimeError("db")))
    monkeypatch.setattr(sys, "argv", ["score_segments"])
    with pytest.raises(SystemExit, match="1"):
        score_segments.main()
    assert db.rolled_back and db.closed


def test_seed_failure_closes_database_and_exits(monkeypatch):
    class FakeDb:
        closed = False

        def close(self):
            self.closed = True

    db = FakeDb()
    monkeypatch.setattr(seed, "run_migrations", lambda: None)
    monkeypatch.setattr(seed, "SessionLocal", lambda: db)
    monkeypatch.setattr(seed, "seed_pipeline_exports", lambda _db: (_ for _ in ()).throw(RuntimeError("invalid exports")))
    with pytest.raises(SystemExit, match="1"):
        seed.seed_database()
    assert db.closed


def test_bootstrap_reports_missing_exports(tmp_path, monkeypatch):
    monkeypatch.setattr(_bootstrap, "REPO_ROOT", tmp_path)
    with pytest.raises(FileNotFoundError, match="Required pipeline export files missing"):
        _bootstrap.seed_pipeline_exports(object())


def test_importer_record_validators_reject_invalid_values_and_normalize_precision():
    base = {
        "customer_id": "c1", "snapshot_date": date(2025, 1, 1), "frequency": 1,
        "recency_days": 2, "monetary_value": "-1.235", "historical_revenue": "2.345",
        "total_orders": 1,
    }
    record = CustomerMetricRecord(**base)
    assert str(record.monetary_value) == "-1.24"
    assert str(record.historical_revenue) == "2.35"
    with pytest.raises(ValueError):
        CustomerMetricRecord(**{**base, "frequency": -1})
    with pytest.raises(ValueError):
        ModelRunRecord(model_run_id="", model_name="rf", version="1", cutoff_date=date.today())
    with pytest.raises(ValueError):
        PredictionRecord(customer_id="c1", predicted_90d_revenue="NaN")
    with pytest.raises(ValueError):
        EvaluationMetricRecord(split_name="holdout", metric_name="MAE", metric_value=1, sample_count=1)


def test_logging_returns_named_logger():
    logger = app_logging.get_logger("phase4")
    assert logger.name == "phase4"
