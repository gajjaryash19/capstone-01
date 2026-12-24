"""Dedicated PostgreSQL-backed background worker for CSV cleaning and ML training."""
from __future__ import annotations

import signal
import socket
import sys
import time
from time import monotonic
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from backend.app.core.config import settings
from backend.app.core.logging import configure_logging, get_logger
from backend.app.core.observability import init_observability
from backend.app.db.models import SYSTEM_OWNER_ID, Dataset, UploadJob
from backend.app.db.session import SessionLocal
from backend.app.schemas.upload import (
    CsvColumnMapping,
    DateFormatChoice,
    DecimalSeparatorChoice,
)
from backend.app.services.audit_service import record_audit_event
from backend.app.services.csv_upload_service import process_csv_upload_job

configure_logging()
logger = get_logger("vyora.worker")


def enqueue_due_retrain_jobs(
    db: Session,
    *,
    now: Optional[datetime] = None,
) -> int:
    """Enqueue queued UploadJobs for user datasets whose scheduled retrain time is due."""
    effective_now = now or datetime.now(timezone.utc)
    if effective_now.tzinfo is None:
        effective_now = effective_now.replace(tzinfo=timezone.utc)

    due_datasets = list(
        db.scalars(
            select(Dataset).where(
                Dataset.owner_id != SYSTEM_OWNER_ID,
                Dataset.status == "ready",
                Dataset.retrain_schedule.in_(("weekly", "monthly")),
                Dataset.next_retrain_at.is_not(None),
                Dataset.next_retrain_at <= effective_now,
            ).with_for_update(skip_locked=True)
        ).all()
    )
    enqueued = 0
    for ds in due_datasets:
        active_job = db.scalars(
            select(UploadJob.job_id)
            .where(
                UploadJob.owner_id == ds.owner_id,
                UploadJob.dataset_id == ds.dataset_id,
                UploadJob.status.in_(("queued", "processing")),
            )
            .limit(1)
        ).first()
        if active_job is not None:
            continue

        source_job = db.scalars(
            select(UploadJob)
            .where(
                UploadJob.owner_id == ds.owner_id,
                UploadJob.dataset_id == ds.dataset_id,
                UploadJob.status == "completed",
                UploadJob.csv_text.is_not(None),
                UploadJob.mapping_json.is_not(None),
            )
            .order_by(UploadJob.completed_at.desc(), UploadJob.created_at.desc())
            .limit(1)
        ).first()
        if source_job is None:
            continue

        new_job_id = uuid.uuid4().hex
        db.add(
            UploadJob(
                job_id=new_job_id,
                owner_id=ds.owner_id,
                dataset_id=ds.dataset_id,
                filename=source_job.filename,
                status="queued",
                stage="queued",
                currency=ds.currency,
                horizon_days=ds.horizon_days,
                csv_text=source_job.csv_text,
                mapping_json=source_job.mapping_json,
                date_format=source_job.date_format,
                decimal_separator=source_job.decimal_separator,
                dataset_name=ds.name,
            )
        )
        interval_days = 7 if ds.retrain_schedule == "weekly" else 30
        ds.next_retrain_at = effective_now + timedelta(days=interval_days)
        record_audit_event(
            db,
            owner_id=ds.owner_id,
            action="dataset.auto_retrain_queued",
            resource_type="dataset",
            resource_id=ds.dataset_id,
            resource_name=ds.name,
            details={"jobId": new_job_id, "schedule": ds.retrain_schedule},
        )
        enqueued += 1

    if enqueued > 0:
        db.commit()
        logger.info("Enqueued %d scheduled retrain job(s).", enqueued)
    return enqueued


def claim_next_queued_job(db: Session, *, worker_id: str) -> Optional[UploadJob]:
    """Atomically claim the oldest queued UploadJob using SKIP LOCKED when available."""
    stmt = (
        select(UploadJob)
        .where(UploadJob.status == "queued", UploadJob.cancel_requested.is_(False))
        .order_by(UploadJob.created_at.asc())
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    job = db.scalars(stmt).first()
    if job is None:
        return None
    now = datetime.now(timezone.utc)
    job.status = "processing"
    job.stage = "validating"
    job.worker_id = worker_id[:64]
    job.started_at = now
    job.heartbeat_at = now
    db.commit()
    db.refresh(job)
    return job


def process_one_queued_job(
    session_factory: sessionmaker = SessionLocal,
    *,
    worker_id: Optional[str] = None,
) -> bool:
    """Claim and process a single queued UploadJob. Returns True if a job was processed."""
    resolved_worker = worker_id or f"{socket.gethostname()}-{uuid.uuid4().hex[:6]}"
    db = session_factory()
    try:
        job = claim_next_queued_job(db, worker_id=resolved_worker)
        if job is None:
            return False
        if not job.csv_text or not job.mapping_json:
            job.status = "failed"
            job.stage = "failed"
            job.error_message = "Queued upload job is missing CSV payload or column mapping."
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
            return True

        try:
            mapping = CsvColumnMapping.model_validate_json(job.mapping_json)
        except ValidationError:
            job.status = job.stage = "failed"
            job.error_message = "Queued upload job has an invalid column mapping."
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
            return True
        date_fmt: DateFormatChoice = (
            job.date_format if job.date_format in {"auto", "day_first", "month_first"} else "auto"  # type: ignore[assignment]
        )
        dec_sep: DecimalSeparatorChoice = (
            job.decimal_separator if job.decimal_separator in {".", ","} else "."  # type: ignore[assignment]
        )
        logger.info("Worker %s claimed job %s (%s)", resolved_worker, job.job_id, job.filename)
        process_csv_upload_job(
            db,
            job_id=job.job_id,
            csv_text=job.csv_text,
            mapping=mapping,
            currency=job.currency,
            horizon_days=job.horizon_days,
            date_format=date_fmt,
            decimal_separator=dec_sep,
            dataset_name=job.dataset_name,
            worker_id=resolved_worker,
        )
        return True
    finally:
        db.close()


def run_worker_loop() -> int:
    """Run the continuous polling worker loop until SIGINT/SIGTERM."""
    init_observability(settings)
    worker_id = f"{socket.gethostname()}-{uuid.uuid4().hex[:6]}"
    stopping = False

    def _handle_stop(signum, _frame):
        nonlocal stopping
        logger.info("Worker %s received signal %s; shutting down after current job.", worker_id, signum)
        stopping = True

    signal.signal(signal.SIGINT, _handle_stop)
    signal.signal(signal.SIGTERM, _handle_stop)

    logger.info(
        "Vyora background worker %s started (poll_interval=%.1fs).",
        worker_id,
        settings.worker_poll_interval_seconds,
    )
    last_retrain_check: Optional[float] = None
    retrain_interval_seconds = 30.0
    while not stopping:
        try:
            now = monotonic()
            if last_retrain_check is None or now - last_retrain_check >= retrain_interval_seconds:
                with SessionLocal() as scheduler_db:
                    enqueue_due_retrain_jobs(scheduler_db)
                last_retrain_check = now
            processed = process_one_queued_job(SessionLocal, worker_id=worker_id)
            if not processed:
                time.sleep(settings.worker_poll_interval_seconds)
        except Exception as exc:
            logger.error("Worker loop iteration failed (%s): %s", type(exc).__name__, exc)
            time.sleep(settings.worker_poll_interval_seconds)

    logger.info("Vyora background worker %s stopped cleanly.", worker_id)
    return 0


if __name__ == "__main__":
    sys.exit(run_worker_loop())
