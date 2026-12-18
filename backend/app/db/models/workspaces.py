from sqlalchemy import Column, DateTime, String, func
from sqlalchemy.orm import relationship

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class Workspace(Base):
    """Logical workspace container grouping datasets owned by a user or system demo."""

    __tablename__ = "workspaces"

    id = Column(String(64), primary_key=True)
    owner_id = Column(
        String(64),
        nullable=False,
        unique=True,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    name = Column(String(120), nullable=False, default="Default Workspace")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    datasets = relationship(
        "Dataset",
        back_populates="workspace",
        cascade="all, delete-orphan",
    )
