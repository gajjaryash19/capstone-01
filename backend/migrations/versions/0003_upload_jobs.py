"""Add upload_jobs table for user CSV ingestion and dynamic training tracking.

Revision ID: 0003_upload_jobs
Revises: 0002_model_run_provenance
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_upload_jobs"
down_revision: Union[str, None] = "0002_model_run_provenance"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "upload_jobs",
        sa.Column("job_id", sa.String(length=64), primary_key=True, nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="queued"),
        sa.Column("stage", sa.String(length=64), nullable=False, server_default="queued"),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="GBP"),
        sa.Column("horizon_days", sa.Integer(), nullable=False, server_default="90"),
        sa.Column("raw_rows", sa.Integer(), nullable=True),
        sa.Column("clean_rows", sa.Integer(), nullable=True),
        sa.Column("customers_processed", sa.Integer(), nullable=True),
        sa.Column("model_run_id", sa.String(length=64), nullable=True),
        sa.Column("cutoff_date", sa.Date(), nullable=True),
        sa.Column("evaluation_mode", sa.String(length=64), nullable=True),
        sa.Column("summary_notes", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_upload_jobs_job_id", "upload_jobs", ["job_id"])
    op.create_index("ix_upload_jobs_status", "upload_jobs", ["status"])


def downgrade() -> None:
    op.drop_index("ix_upload_jobs_status", table_name="upload_jobs")
    op.drop_index("ix_upload_jobs_job_id", table_name="upload_jobs")
    op.drop_table("upload_jobs")
