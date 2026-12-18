from sqlalchemy import Column, DateTime, ForeignKey, Index, String, UniqueConstraint, func

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class WorkspaceMember(Base):
    """Shared team collaborator invited to a store workspace."""

    __tablename__ = "workspace_members"

    id = Column(String(64), primary_key=True)
    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    workspace_id = Column(
        String(64),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    member_email = Column(String(255), nullable=False)
    member_user_id = Column(String(64), nullable=True)
    role = Column(String(32), nullable=False, default="editor", server_default="editor")
    status = Column(String(32), nullable=False, default="invited", server_default="invited")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        UniqueConstraint("workspace_id", "member_email", name="uq_workspace_members_ws_email"),
        Index("ix_workspace_members_owner", "owner_id"),
        Index("ix_workspace_members_member_email", "member_email"),
    )
