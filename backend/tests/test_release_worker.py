"""Deterministic queue and scheduler tests using independent PostgreSQL transactions."""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select, text

from backend.app import worker
from backend.app.db.models import Dataset, ModelRun, UploadJob
from backend.app.db.queries import ensure_workspace_and_dataset
from backend.app.schemas.upload import CsvColumnMapping
from backend.app.services.csv_upload_service import cancel_upload_job, create_upload_job, reset_job_for_retry
from backend.tests.test_backend_contract import backend_db

pytestmark = pytest.mark.integration
NOW = datetime(2024, 2, 29, 12, tzinfo=timezone.utc)


def queue(db, owner="shop"):
    return create_upload_job(
        db, owner_id=owner, filename="shop.csv", currency="GBP", horizon_days=90,
        csv_text="cid,dt,total\n1,2024-01-01,25",
        mapping=CsvColumnMapping(customerId="cid", invoiceDate="dt", amountColumn="total"),
    )


def test_worker_skips_locked_and_rejects_duplicate_claims(backend_db):
    _, sessions = backend_db
    with sessions() as first, sessions() as second:
        one = queue(first).job_id
        two = queue(first).job_id
        first.get(UploadJob, one, with_for_update=True)
        assert worker.claim_next_queued_job(second, worker_id="b").job_id == two
        assert worker.claim_next_queued_job(second, worker_id="b") is None
        first.rollback()
        assert worker.claim_next_queued_job(first, worker_id="a").job_id == one
        assert not worker.process_one_queued_job(sessions)


@pytest.mark.parametrize("payload", [None, "{", "[]", "{}"])
def test_bad_mapping_does_not_strand_claim_or_stop_queue(backend_db, payload):
    _, sessions = backend_db
    with sessions() as db:
        job = queue(db)
        job.mapping_json = payload
        db.commit()
        key = job.job_id
        assert worker.process_one_queued_job(sessions, worker_id="test")
        db.refresh(job)
        assert job.status == job.stage == "failed"
        assert job.completed_at and job.error_message
        assert not db.scalar(select(ModelRun))
        assert db.get(UploadJob, key).worker_id == "test"
        assert not worker.process_one_queued_job(sessions)


def test_cancel_retry_transitions_are_owner_scoped(backend_db):
    _, sessions = backend_db
    with sessions() as db:
        key = queue(db).job_id
        for operation in (cancel_upload_job, reset_job_for_retry):
            with pytest.raises(ValueError, match="NOT_FOUND"):
                operation(db, owner_id="other", job_id=key)
        args = dict(owner_id="shop", job_id=key)
        assert cancel_upload_job(db, **args).status == "cancelled"
        with pytest.raises(RuntimeError, match="already"):
            cancel_upload_job(db, **args)
        job, mapping = reset_job_for_retry(db, **args)
        assert mapping.customerId == "cid" and job.stage == "queued"
        assert not job.cancel_requested and job.completed_at is None
        with pytest.raises(RuntimeError, match="Only failed"):
            reset_job_for_retry(db, **args)
        worker.claim_next_queued_job(db, worker_id="a")
        assert cancel_upload_job(db, **args).cancel_requested
        assert job.status == "processing"


@pytest.mark.parametrize("schedule,days", [("weekly", 7), ("monthly", 30), ("manual", 0)])
def test_retraining_respects_locks_due_time_and_active_jobs(backend_db, schedule, days):
    _, sessions = backend_db
    with sessions() as db, sessions() as other:
        job = queue(db)
        job.status = "completed"
        ds = ensure_workspace_and_dataset(db, owner_id="shop", dataset_id=job.dataset_id, name="Shop")
        ds.retrain_schedule = schedule
        ds.next_retrain_at = NOW
        db.commit()
        assert worker.enqueue_due_retrain_jobs(other, now=NOW - timedelta(seconds=1)) == 0
        db.scalar(select(Dataset).with_for_update())
        other.execute(text("SET LOCAL lock_timeout = '500ms'"))
        assert worker.enqueue_due_retrain_jobs(other, now=NOW) == 0
        db.rollback()
        assert worker.enqueue_due_retrain_jobs(other, now=NOW.replace(tzinfo=None)) == int(bool(days))
        db.refresh(ds)
        assert ds.next_retrain_at == NOW + timedelta(days=days)
        assert worker.enqueue_due_retrain_jobs(other, now=NOW + timedelta(days=40)) == 0


@pytest.mark.parametrize("stage", ["features", "training", "evaluating", "saving", "cancel"])
def test_failure_does_not_publish_partial_results(backend_db, tmp_path, monkeypatch, stage):
    from backend.app.services import csv_upload_service as uploads

    _, sessions = backend_db
    with sessions() as db:
        job = queue(db)
        job.csv_text = "cid,dt,total\n" + "".join(
            f"{i},2024-01-01,25\n{i},2024-01-15,-5\n" for i in range(20)
        )
        db.commit()
        key = job.job_id
    original = uploads.train_and_predict_clv
    observed = []

    def train(lines, horizon, stage_callback):
        for name in ("features", "training", "evaluating"):
            stage_callback(name)
            observed.append(name)
            if name == stage:
                raise RuntimeError("controlled stage failure")
        return original(lines, horizon)

    path = tmp_path / "bundle.joblib"

    def save(**kwargs):
        if stage == "cancel":
            with sessions() as other:
                cancel_upload_job(other, owner_id="shop", job_id=key)
            observed.append("cancel")
        path.write_bytes(b"test")
        return dict(artifact_path=str(path), artifact_hash="0" * 64, artifact_size_bytes=4)

    def fail(*args, **kwargs):
        observed.append("saving")
        raise RuntimeError("controlled persistence failure")

    monkeypatch.setattr(
        "backend.app.services.model_artifact_service.settings.model_artifacts_dir",
        str(tmp_path),
    )
    monkeypatch.setattr(uploads, "train_and_predict_clv", train)
    monkeypatch.setattr(uploads, "save_model_artifact", save)
    if stage == "saving":
        monkeypatch.setattr(uploads, "ensure_workspace_and_dataset", fail)
    assert worker.process_one_queued_job(sessions, worker_id="test")
    assert observed[-1] == stage
    with sessions() as db:
        expected = "cancelled" if stage == "cancel" else "failed"
        assert db.get(UploadJob, key).status == expected
        assert db.scalar(select(ModelRun)) is None
        assert not path.exists()


def test_poll_loop_recovers_after_scheduler_error_then_stops(monkeypatch):
    from contextlib import nullcontext
    from types import SimpleNamespace
    from unittest.mock import Mock

    handlers = {}
    ticks = []

    def pause(seconds):
        ticks.append(seconds)
        if len(ticks) == 2:
            handlers[worker.signal.SIGTERM](worker.signal.SIGTERM, None)
        if len(ticks) > 2:
            pytest.fail("worker ignored stop request")

    scheduler = Mock(side_effect=[ConnectionError("offline"), 0])
    process = Mock(return_value=False)
    monkeypatch.setattr(worker, "init_observability", lambda settings: None)
    monkeypatch.setattr(worker.signal, "signal", handlers.__setitem__)
    monkeypatch.setattr(worker, "time", SimpleNamespace(sleep=pause))
    monkeypatch.setattr(worker, "SessionLocal", lambda: nullcontext(object()))
    monkeypatch.setattr(worker, "enqueue_due_retrain_jobs", scheduler)
    monkeypatch.setattr(worker, "process_one_queued_job", process)
    assert worker.run_worker_loop() == 0
    assert scheduler.call_count == 2 and process.call_count == 1
    assert ticks == [worker.settings.worker_poll_interval_seconds] * 2
