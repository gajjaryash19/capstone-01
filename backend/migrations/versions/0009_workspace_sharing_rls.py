"""Upgrade PostgreSQL RLS policies for verified-email workspace team sharing (F-112).

Revision ID: 0009_workspace_sharing_rls
Revises: 0008_worker_ml_upgrades
"""
from typing import Sequence, Union

from alembic import op

from backend.app.db.rls import apply_rls_policies

revision: str = "0009_workspace_sharing_rls"
down_revision: Union[str, None] = "0008_worker_ml_upgrades"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    apply_rls_policies(op.get_bind(), enable_workspace_sharing=True)


def downgrade() -> None:
    apply_rls_policies(op.get_bind(), enable_workspace_sharing=False)
