from sqlalchemy import Column, DateTime, ForeignKey, Index, String, Text, func

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class ValidationReport(Base):
    """Persisted CSV validation verdict and per-check metrics stored with upload jobs."""

    __tablename__ = "validation_reports"

    report_id = Column(String(64), primary_key=True)
    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    dataset_id = Column(String(64), nullable=True)
    job_id = Column(
        String(64),
        ForeignKey("upload_jobs.job_id", ondelete="CASCADE"),
        nullable=True,
        unique=True,
    )
    verdict = Column(String(16), nullable=False)
    checks_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        Index("ix_validation_reports_owner_dataset", "owner_id", "dataset_id"),
    )
