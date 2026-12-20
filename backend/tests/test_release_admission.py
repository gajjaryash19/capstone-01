"""Upload admission must be atomic across sessions sharing PostgreSQL."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import pytest
from fastapi import HTTPException
from sqlalchemy import select

from backend.app.core import rate_limit
from backend.app.core.config import settings
from backend.app.db.models import UploadJob
from backend.app.schemas.upload import CsvColumnMapping
from backend.app.services.csv_upload_service import create_upload_job, save_column_mapping_preset
from backend.tests.test_backend_contract import backend_db

pytestmark = pytest.mark.integration


@pytest.fixture
def admission(monkeypatch):
    monkeypatch.setattr(settings, "upload_max_concurrent_jobs", 1)
    monkeypatch.setattr(settings, "upload_rate_limit_max_requests", 10)
    monkeypatch.setattr(rate_limit, "_rate_limiter", rate_limit.SlidingWindowRateLimiter())


def test_parallel_database_admission(backend_db, admission):
    _, sessions = backend_db
    start = Barrier(3)

    def submit(owner):
        with sessions() as db:
            start.wait(timeout=15)
            try:
                rate_limit.enforce_upload_rate_limit(db, owner)
            except HTTPException as exc:
                assert exc.status_code == 429
                assert exc.headers["Retry-After"] == "10"
                return "limited"
            save_column_mapping_preset(
                db, owner_id=owner, columns=["id", "date", "amount"],
                mapping=CsvColumnMapping(customerId="id", invoiceDate="date", amountColumn="amount"),
                currency="GBP", date_format="auto", decimal_separator=".",
            )
            create_upload_job(db, owner_id=owner, filename="data.csv", currency="GBP", horizon_days=90)
            return "accepted"

    with ThreadPoolExecutor(max_workers=3) as pool:
        result = list(pool.map(submit, ["a", "a", "b"]))
    assert result.count("accepted") == 2
    with sessions() as db:
        assert sorted(db.scalars(select(UploadJob.owner_id))) == ["a", "b"]


def test_exact_database_window_matches_memory_limiter(backend_db, admission, monkeypatch):
    _, sessions = backend_db
    now = datetime(2025, 1, 1, tzinfo=timezone.utc)

    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return now

    monkeypatch.setattr(rate_limit, "datetime", Clock)
    monkeypatch.setattr(settings, "upload_rate_limit_max_requests", 3)
    monkeypatch.setattr(settings, "upload_rate_limit_window_seconds", 60)
    with sessions() as db:
        for status in ("failed", "cancelled", "completed"):
            db.add(UploadJob(job_id=status, owner_id="a", filename="x", status=status,
                             created_at=now - timedelta(seconds=59)))
        db.commit()
        with pytest.raises(HTTPException) as caught:
            rate_limit.enforce_upload_rate_limit(db, "a")
        assert caught.value.headers["Retry-After"] == "1"
        now += timedelta(seconds=1)
        rate_limit.enforce_upload_rate_limit(db, "a")
        rate_limit.enforce_upload_rate_limit(db, "b")


def test_mapping_preferences_update_without_crossing_owners(backend_db):
    from backend.app.services.csv_upload_service import find_saved_column_mapping_preset

    _, sessions = backend_db
    columns = ["id", "dt", "amt", "sku"]
    with sessions() as db:
        for owner, code in [("a", "GBP"), ("b", "USD"), ("a", "EUR")]:
            save_column_mapping_preset(
                db, owner_id=owner, columns=columns,
                mapping=CsvColumnMapping(customerId="id", invoiceDate="dt", amountColumn="amt",
                                         productColumn="sku"),
                currency=code, date_format="day_first", decimal_separator=",",
            )
            db.commit()
        assert find_saved_column_mapping_preset(db, owner_id="c", columns=columns) is None
        for owner, code in [("a", "EUR"), ("b", "USD")]:
            prefs = find_saved_column_mapping_preset(db, owner_id=owner, columns=columns)
            assert (prefs.currency, prefs.dateFormat, prefs.decimalSeparator) == (code, "day_first", ",")
            assert prefs.mapping.productColumn == "sku"
            partial = find_saved_column_mapping_preset(db, owner_id=owner, columns=columns[:-1])
            assert partial.mapping.productColumn is None
