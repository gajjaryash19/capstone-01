"""Add audit_logs, column_mapping_presets, and PostgreSQL Row-Level Security (RLS).

Revision ID: 0007_rls_audit_and_mappings
Revises: 0006_schema_v2_datasets
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from backend.app.db.rls import apply_rls_policies, remove_rls_policies

revision: str = "0007_rls_audit_and_mappings"
down_revision: Union[str, None] = "0006_schema_v2_datasets"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "audit_logs",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("owner_id", sa.String(length=64), server_default="system", nullable=False),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("resource_type", sa.String(length=32), nullable=False),
        sa.Column("resource_id", sa.String(length=64), nullable=True),
        sa.Column("resource_name", sa.String(length=255), nullable=True),
        sa.Column("details_json", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_audit_logs"),
    )
    op.create_index(
        "ix_audit_logs_owner_created",
        "audit_logs",
        ["owner_id", sa.text("created_at DESC")],
    )

    op.create_table(
        "column_mapping_presets",
        sa.Column("owner_id", sa.String(length=64), server_default="system", nullable=False),
        sa.Column("header_signature", sa.String(length=64), nullable=False),
        sa.Column("columns_json", sa.Text(), nullable=False),
        sa.Column("mapping_json", sa.Text(), nullable=False),
        sa.Column("currency", sa.String(length=3), server_default="GBP", nullable=False),
        sa.Column("date_format", sa.String(length=20), server_default="auto", nullable=False),
        sa.Column("decimal_separator", sa.String(length=4), server_default=".", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("owner_id", "header_signature", name="pk_column_mapping_presets"),
    )
    op.create_index(
        "ix_column_mapping_presets_owner_updated",
        "column_mapping_presets",
        ["owner_id", sa.text("updated_at DESC")],
    )

    apply_rls_policies(op.get_bind(), exclude_tables=frozenset({"workspace_members"}))


def downgrade() -> None:
    remove_rls_policies(op.get_bind(), exclude_tables=frozenset({"workspace_members"}))

    op.drop_index("ix_column_mapping_presets_owner_updated", table_name="column_mapping_presets")
    op.drop_table("column_mapping_presets")

    op.drop_index("ix_audit_logs_owner_created", table_name="audit_logs")
    op.drop_table("audit_logs")
