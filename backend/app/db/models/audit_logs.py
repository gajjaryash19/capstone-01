from sqlalchemy import Column, DateTime, Index, String, Text, func

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class AuditLog(Base):
    """Tenant-scoped audit trail recording dataset uploads, updates, and deletions."""

    __tablename__ = "audit_logs"

    id = Column(String(64), primary_key=True)
    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    action = Column(String(64), nullable=False)
    resource_type = Column(String(32), nullable=False)
    resource_id = Column(String(64), nullable=True)
    resource_name = Column(String(255), nullable=True)
    details_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        Index("ix_audit_logs_owner_created", "owner_id", created_at.desc()),
    )
