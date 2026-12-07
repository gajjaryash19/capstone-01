"""Store policy and currency provenance for model runs.

Revision ID: 0002_model_run_provenance
Revises: 0001_initial_schema
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_model_run_provenance"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("model_runs", sa.Column("policy_version", sa.String(length=100), nullable=True))
    op.add_column("model_runs", sa.Column("policy_status", sa.String(length=50), nullable=True))
    op.add_column(
        "model_runs",
        sa.Column("currency", sa.String(length=3), server_default="GBP", nullable=False),
    )
    with op.batch_alter_table("customers") as batch_op:
        batch_op.alter_column(
            "status",
            existing_type=sa.String(length=50),
            existing_nullable=False,
            existing_server_default="active",
            nullable=True,
            server_default=None,
        )


def downgrade() -> None:
    op.execute("UPDATE customers SET status = 'active' WHERE status IS NULL")
    with op.batch_alter_table("customers") as batch_op:
        batch_op.alter_column(
            "status",
            existing_type=sa.String(length=50),
            existing_nullable=True,
            nullable=False,
            server_default="active",
        )
    op.drop_column("model_runs", "currency")
    op.drop_column("model_runs", "policy_status")
    op.drop_column("model_runs", "policy_version")
