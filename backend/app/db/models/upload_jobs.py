from sqlalchemy import Column, Date, DateTime, Integer, String, Text, func

from backend.app.db.session import Base


class UploadJob(Base):
    """Tracks asynchronous CSV dataset ingestion, model training, and RFM scoring jobs."""

    __tablename__ = "upload_jobs"

    job_id = Column(String(64), primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    status = Column(String(32), nullable=False, default="queued", index=True)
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
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
