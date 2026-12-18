"""Dedicated PostgreSQL-backed background worker for CSV cleaning and ML training."""
from __future__ import annotations

import json
import signal
import socket
import sys
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from backend.app.core.config import settings
from backend.app.core.logging import configure_logging, get_logger
from backend.app.core.observability import init_observability
from backend.app.db.models import UploadJob
from backend.app.db.session import SessionLocal
from backend.app.schemas.upload import (
    CsvColumnMapping,
    DateFormatChoice,
    DecimalSeparatorChoice,
)
from backend.app.services.csv_upload_service import process_csv_upload_job

configure_logging()
logger = get_logger("vyora.worker")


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

        mapping = CsvColumnMapping(**json.loads(job.mapping_json))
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
    while not stopping:
        try:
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
