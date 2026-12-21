"""TDD tests for scheduled dataset retraining (F-109) in the background worker."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd

from backend.app.db.models import AuditLog, Dataset, ModelRun, UploadJob
from backend.app.worker import enqueue_due_retrain_jobs, process_one_queued_job
from backend.tests.test_auth_and_isolation import _sign_es256_token, isolated_auth_db, jwks_server  # noqa: F401


def _build_retrain_csv() -> str:
    rng = np.random.default_rng(19)
    start = pd.Timestamp("2024-02-01")
    rows = []
    for idx in range(1, 35):
        cid = f"RET-{idx:03d}"
        for step in range(12):
            dt = start + pd.Timedelta(days=step * 45 + int(rng.integers(0, 5)))
            if dt > pd.Timestamp("2025-11-15"):
                continue
            rows.append(
                {
                    "cid": cid,
                    "dt": dt.date().isoformat(),
                    "inv": f"INV-{idx}-{step}",
                    "amt": f"{90.0 + idx * 2.5:.2f}",
                }
            )
    return pd.DataFrame(rows).to_csv(index=False)


def test_enqueue_and_process_due_scheduled_retrain(isolated_auth_db, monkeypatch):
    from backend.app.core.config import settings
    from backend.app.core.rate_limit import reset_upload_rate_limiter

    reset_upload_rate_limiter()
    monkeypatch.setattr(settings, "use_external_worker", True)

    client, test_sessions, base_url, private_pem = isolated_auth_db
    owner_id = "user-retrain-1"
    headers = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub=owner_id)}"}

    # Initial upload & worker run
    res = client.post(
        "/api/v1/uploads/analyze",
        headers=headers,
        json={
            "filename": "retrain_shop.csv",
            "datasetName": "Retrain Shop",
            "csvText": _build_retrain_csv(),
            "currency": "GBP",
            "horizonDays": 90,
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "invoiceId": "inv",
                "amountMode": "line_total",
                "amountColumn": "amt",
            },
        },
    )
    assert res.status_code == 202
    dataset_id = res.json()["jobId"]
    assert process_one_queued_job(test_sessions, worker_id="worker-init") is True

    # Enable weekly schedule and move next_retrain_at into the past
    patch = client.patch(
        f"/api/v1/datasets/{dataset_id}",
        headers=headers,
        json={"retrainSchedule": "weekly"},
    )
    assert patch.status_code == 200
    assert patch.json()["retrainSchedule"] == "weekly"

    due_time = datetime.now(timezone.utc) - timedelta(minutes=5)
    with test_sessions() as db:
        ds = db.get(Dataset, (owner_id, dataset_id))
        assert ds is not None
        ds.next_retrain_at = due_time
        db.commit()

        # Saving unrelated settings with the current cadence must not postpone a due run.
        saved = client.patch(
            f"/api/v1/datasets/{dataset_id}",
            headers=headers,
            json={"name": "Renamed", "retrainSchedule": "weekly"},
        )
        assert saved.status_code == 200

        # First call enqueues exactly one job and advances next_retrain_at
        enqueued = enqueue_due_retrain_jobs(db, now=datetime.now(timezone.utc))
        assert enqueued == 1

        # Calling again immediately does not duplicate while active or before next due time
        assert enqueue_due_retrain_jobs(db, now=datetime.now(timezone.utc)) == 0

        queued_jobs = db.query(UploadJob).filter(
            UploadJob.owner_id == owner_id,
            UploadJob.dataset_id == dataset_id,
            UploadJob.status == "queued",
        ).all()
        assert len(queued_jobs) == 1
        retrain_job_id = queued_jobs[0].job_id
        assert retrain_job_id != dataset_id

        db.refresh(ds)
        assert ds.next_retrain_at is not None
        next_at = ds.next_retrain_at
        if next_at.tzinfo is None:
            next_at = next_at.replace(tzinfo=timezone.utc)
        assert next_at > datetime.now(timezone.utc) + timedelta(days=6)

        audit = db.query(AuditLog).filter(
            AuditLog.owner_id == owner_id,
            AuditLog.action == "dataset.auto_retrain_queued",
            AuditLog.resource_id == dataset_id,
        ).all()
        assert len(audit) == 1

    # Worker processes the queued retrain job onto the same dataset without PK conflict
    assert process_one_queued_job(test_sessions, worker_id="worker-retrain") is True

    with test_sessions() as db:
        retrain_job = db.get(UploadJob, retrain_job_id)
        assert retrain_job is not None
        assert retrain_job.status == "completed", retrain_job.error_message
        assert retrain_job.dataset_id == dataset_id
        assert retrain_job.csv_text == _build_retrain_csv()
        assert db.get(UploadJob, dataset_id).csv_text is None
        assert enqueue_due_retrain_jobs(db, now=next_at + timedelta(minutes=1)) == 1

        runs = db.query(ModelRun).filter(
            ModelRun.owner_id == owner_id,
            ModelRun.dataset_id == dataset_id,
        ).all()
        assert len(runs) == 2


def test_enqueue_due_retrain_skips_manual_and_future_and_active(isolated_auth_db, monkeypatch):
    from backend.app.core.config import settings
    from backend.app.core.rate_limit import reset_upload_rate_limiter

    reset_upload_rate_limiter()
    monkeypatch.setattr(settings, "use_external_worker", True)

    client, test_sessions, base_url, private_pem = isolated_auth_db
    owner_id = "user-retrain-2"
    headers = {"Authorization": f"Bearer {_sign_es256_token(private_pem, base_url, sub=owner_id)}"}

    res = client.post(
        "/api/v1/uploads/analyze",
        headers=headers,
        json={
            "filename": "skip_shop.csv",
            "csvText": _build_retrain_csv(),
            "currency": "EUR",
            "horizonDays": 90,
            "mapping": {
                "customerId": "cid",
                "invoiceDate": "dt",
                "invoiceId": "inv",
                "amountMode": "line_total",
                "amountColumn": "amt",
            },
        },
    )
    dataset_id = res.json()["jobId"]
    assert process_one_queued_job(test_sessions, worker_id="worker-init") is True

    now = datetime.now(timezone.utc)
    with test_sessions() as db:
        # Manual schedule is skipped
        assert enqueue_due_retrain_jobs(db, now=now) == 0

        # Future schedule is skipped
        ds = db.get(Dataset, (owner_id, dataset_id))
        assert ds is not None
        ds.retrain_schedule = "monthly"
        ds.next_retrain_at = now + timedelta(days=10)
        db.commit()
        assert enqueue_due_retrain_jobs(db, now=now) == 0

        # Due monthly schedule WITH an already queued job for same dataset is skipped
        ds.next_retrain_at = now - timedelta(minutes=1)
        db.add(
            UploadJob(
                job_id="active-job-for-skip-test",
                owner_id=owner_id,
                dataset_id=dataset_id,
                filename="skip_shop.csv",
                status="queued",
                stage="queued",
                currency="EUR",
                horizon_days=90,
            )
        )
        db.commit()
        assert enqueue_due_retrain_jobs(db, now=now) == 0
