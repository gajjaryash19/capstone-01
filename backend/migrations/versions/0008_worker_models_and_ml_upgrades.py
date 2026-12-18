"""Add worker job state, saved model artifact provenance, ML diagnostics, and workspace members.

Revision ID: 0008_worker_models_and_ml_upgrades
Revises: 0007_rls_audit_and_mappings
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from backend.app.db.rls import _apply_table_policies

revision: str = "0008_worker_models_and_ml_upgrades"
down_revision: Union[str, None] = "0007_rls_audit_and_mappings"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("upload_jobs", sa.Column("csv_text", sa.Text(), nullable=True))
    op.add_column("upload_jobs", sa.Column("mapping_json", sa.Text(), nullable=True))
    op.add_column(
        "upload_jobs",
        sa.Column("date_format", sa.String(length=20), server_default="auto", nullable=False),
    )
    op.add_column(
        "upload_jobs",
        sa.Column("decimal_separator", sa.String(length=4), server_default=".", nullable=False),
    )
    op.add_column("upload_jobs", sa.Column("dataset_name", sa.String(length=255), nullable=True))
    op.add_column(
        "upload_jobs",
        sa.Column(
            "cancel_requested",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    op.add_column("upload_jobs", sa.Column("worker_id", sa.String(length=64), nullable=True))
    op.add_column("upload_jobs", sa.Column("started_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("upload_jobs", sa.Column("heartbeat_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("upload_jobs", sa.Column("drift_json", sa.Text(), nullable=True))

    op.add_column("model_runs", sa.Column("seed", sa.Integer(), nullable=True))
    op.add_column("model_runs", sa.Column("data_hash", sa.String(length=64), nullable=True))
    op.add_column("model_runs", sa.Column("artifact_path", sa.String(length=512), nullable=True))
    op.add_column("model_runs", sa.Column("artifact_hash", sa.String(length=64), nullable=True))
    op.add_column("model_runs", sa.Column("artifact_size_bytes", sa.Integer(), nullable=True))
    op.add_column("model_runs", sa.Column("tuning_summary", sa.Text(), nullable=True))
    op.add_column("model_runs", sa.Column("drift_summary", sa.Text(), nullable=True))
    op.add_column("model_runs", sa.Column("diagnostics_json", sa.Text(), nullable=True))

    op.add_column("predictions", sa.Column("drivers_json", sa.Text(), nullable=True))
    op.add_column(
        "predictions",
        sa.Column(
            "insufficient_history",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )

    op.add_column(
        "datasets",
        sa.Column(
            "retrain_schedule",
            sa.String(length=16),
            server_default="manual",
            nullable=False,
        ),
    )
    op.add_column("datasets", sa.Column("next_retrain_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "workspace_members",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("owner_id", sa.String(length=64), server_default="system", nullable=False),
        sa.Column("workspace_id", sa.String(length=64), nullable=False),
        sa.Column("member_email", sa.String(length=255), nullable=False),
        sa.Column("member_user_id", sa.String(length=64), nullable=True),
        sa.Column("role", sa.String(length=32), server_default="editor", nullable=False),
        sa.Column("status", sa.String(length=32), server_default="invited", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name="fk_workspace_members_workspace",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_workspace_members"),
        sa.UniqueConstraint("workspace_id", "member_email", name="uq_workspace_members_ws_email"),
    )
    op.create_index("ix_workspace_members_owner", "workspace_members", ["owner_id"])
    op.create_index("ix_workspace_members_member_email", "workspace_members", ["member_email"])

    _apply_table_policies(op.get_bind(), "workspace_members", allow_system_read=False)


def downgrade() -> None:
    conn = op.get_bind()
    for suffix in ("select", "insert", "update", "delete"):
        conn.execute(sa.text(f'DROP POLICY IF EXISTS "vyora_workspace_members_{suffix}" ON "workspace_members"'))
    conn.execute(sa.text('ALTER TABLE "workspace_members" DISABLE ROW LEVEL SECURITY'))

    op.drop_index("ix_workspace_members_member_email", table_name="workspace_members")
    op.drop_index("ix_workspace_members_owner", table_name="workspace_members")
    op.drop_table("workspace_members")

    op.drop_column("datasets", "next_retrain_at")
    op.drop_column("datasets", "retrain_schedule")

    op.drop_column("predictions", "insufficient_history")
    op.drop_column("predictions", "drivers_json")

    for col in (
        "diagnostics_json",
        "drift_summary",
        "tuning_summary",
        "artifact_size_bytes",
        "artifact_hash",
        "artifact_path",
        "data_hash",
        "seed",
    ):
        op.drop_column("model_runs", col)

    for col in (
        "drift_json",
        "heartbeat_at",
        "started_at",
        "worker_id",
        "cancel_requested",
        "dataset_name",
        "decimal_separator",
        "date_format",
        "mapping_json",
        "csv_text",
    ):
        op.drop_column("upload_jobs", col)
