from sqlalchemy import Boolean, Column, Date, DateTime, Index, Integer, String, Text, func, text

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class UploadJob(Base):
    """Tracks asynchronous CSV dataset ingestion, model training, and RFM scoring jobs per user."""

    __tablename__ = "upload_jobs"

    job_id = Column(String(64), primary_key=True)
    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    dataset_id = Column(String(64), nullable=True)
    filename = Column(String(255), nullable=False)
    status = Column(String(32), nullable=False, default="queued")
    stage = Column(String(64), nullable=False, default="queued")
    currency = Column(String(3), nullable=False, default="GBP")
    horizon_days = Column(Integer, nullable=False, default=90)
    raw_rows = Column(Integer, nullable=True)
    clean_rows = Column(Integer, nullable=True)
    customers_processed = Column(Integer, nullable=True)
    model_run_id = Column(String(64), nullable=True)
    cutoff_date = Column(Date, nullable=True)
    evaluation_mode = Column(String(64), nullable=True)
    summary_notes = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)
    csv_text = Column(Text, nullable=True)
    mapping_json = Column(Text, nullable=True)
    date_format = Column(String(20), nullable=False, default="auto", server_default="auto")
    decimal_separator = Column(String(4), nullable=False, default=".", server_default=".")
    dataset_name = Column(String(255), nullable=True)
    cancel_requested = Column(Boolean, nullable=False, default=False, server_default=text("false"))
    worker_id = Column(String(64), nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    heartbeat_at = Column(DateTime(timezone=True), nullable=True)
    drift_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        Index("ix_upload_jobs_owner_created", "owner_id", created_at.desc()),
        Index("ix_upload_jobs_owner_dataset", "owner_id", "dataset_id"),
    )
