from sqlalchemy import Column, DateTime, Index, PrimaryKeyConstraint, String, Text, func

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class ColumnMappingPreset(Base):
    """Remembered CSV column mapping and formatting preferences per user and header signature."""

    __tablename__ = "column_mapping_presets"

    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    header_signature = Column(String(64), nullable=False)
    columns_json = Column(Text, nullable=False)
    mapping_json = Column(Text, nullable=False)
    currency = Column(String(3), nullable=False, default="GBP", server_default="GBP")
    date_format = Column(String(20), nullable=False, default="auto", server_default="auto")
    decimal_separator = Column(String(4), nullable=False, default=".", server_default=".")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    __table_args__ = (
        PrimaryKeyConstraint("owner_id", "header_signature", name="pk_column_mapping_presets"),
        Index("ix_column_mapping_presets_owner_updated", "owner_id", updated_at.desc()),
    )
