from sqlalchemy import (
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    PrimaryKeyConstraint,
    String,
    func,
)
from sqlalchemy.orm import relationship

from backend.app.db.models._constants import DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.session import Base


class Dataset(Base):
    """Metadata registry for each uploaded or baseline dataset scoped by (owner_id, dataset_id)."""

    __tablename__ = "datasets"

    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    dataset_id = Column(
        String(64),
        nullable=False,
        default=DEFAULT_DATASET_ID,
        server_default=DEFAULT_DATASET_ID,
    )
    workspace_id = Column(
        String(64),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    name = Column(String(255), nullable=False)
    source_filename = Column(String(255), nullable=True)
    currency = Column(String(3), nullable=False, default="GBP", server_default="GBP")
    horizon_days = Column(Integer, nullable=False, default=90, server_default="90")
    date_min = Column(Date, nullable=True)
    date_max = Column(Date, nullable=True)
    status = Column(String(32), nullable=False, default="ready", server_default="ready")
    retrain_schedule = Column(String(16), nullable=False, default="manual", server_default="manual")
    next_retrain_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    workspace = relationship("Workspace", back_populates="datasets")

    __table_args__ = (
        PrimaryKeyConstraint("owner_id", "dataset_id", name="pk_datasets"),
        Index("ix_datasets_owner_created", "owner_id", created_at.desc()),
        Index("ix_datasets_workspace", "workspace_id"),
    )
