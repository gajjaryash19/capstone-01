"""Add Schema v2 tables (workspaces, datasets, validation_reports) and upload_jobs.dataset_id.

Revision ID: 0006_schema_v2_datasets
Revises: 0005_performance_indexes
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_schema_v2_datasets"
down_revision: Union[str, None] = "0005_performance_indexes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "workspaces",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("owner_id", sa.String(length=64), server_default="system", nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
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
        sa.PrimaryKeyConstraint("id", name="pk_workspaces"),
        sa.UniqueConstraint("owner_id", name="uq_workspaces_owner_id"),
    )

    op.create_table(
        "datasets",
        sa.Column("owner_id", sa.String(length=64), server_default="system", nullable=False),
        sa.Column("dataset_id", sa.String(length=64), server_default="default", nullable=False),
        sa.Column("workspace_id", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("source_filename", sa.String(length=255), nullable=True),
        sa.Column("currency", sa.String(length=3), server_default="GBP", nullable=False),
        sa.Column("horizon_days", sa.Integer(), server_default="90", nullable=False),
        sa.Column("date_min", sa.Date(), nullable=True),
        sa.Column("date_max", sa.Date(), nullable=True),
        sa.Column("status", sa.String(length=32), server_default="ready", nullable=False),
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
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name="fk_datasets_workspace",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("owner_id", "dataset_id", name="pk_datasets"),
    )
    op.create_index("ix_datasets_owner_created", "datasets", ["owner_id", sa.text("created_at DESC")])
    op.create_index("ix_datasets_workspace", "datasets", ["workspace_id"])

    op.create_table(
        "validation_reports",
        sa.Column("report_id", sa.String(length=64), nullable=False),
        sa.Column("owner_id", sa.String(length=64), server_default="system", nullable=False),
        sa.Column("dataset_id", sa.String(length=64), nullable=True),
        sa.Column("job_id", sa.String(length=64), nullable=True),
        sa.Column("verdict", sa.String(length=16), nullable=False),
        sa.Column("checks_json", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["job_id"],
            ["upload_jobs.job_id"],
            name="fk_validation_reports_upload_job",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("report_id", name="pk_validation_reports"),
        sa.UniqueConstraint("job_id", name="uq_validation_reports_job_id"),
    )
    op.create_index(
        "ix_validation_reports_owner_dataset",
        "validation_reports",
        ["owner_id", "dataset_id"],
    )

    op.add_column("upload_jobs", sa.Column("dataset_id", sa.String(length=64), nullable=True))
    op.create_index("ix_upload_jobs_owner_dataset", "upload_jobs", ["owner_id", "dataset_id"])

    # Backfill existing owners into workspaces
    op.execute(
        """
        INSERT INTO workspaces (id, owner_id, name)
        SELECT DISTINCT owner_id, owner_id,
               CASE WHEN owner_id = 'system' THEN 'Demo Workspace' ELSE 'My Workspace' END
        FROM (
            SELECT owner_id FROM customers
            UNION
            SELECT owner_id FROM model_runs
            UNION
            SELECT owner_id FROM upload_jobs
        ) AS owners
        ON CONFLICT (id) DO NOTHING
        """
    )

    # Backfill upload_jobs.dataset_id for completed CSV upload jobs
    op.execute(
        """
        UPDATE upload_jobs
        SET dataset_id = job_id
        WHERE dataset_id IS NULL AND status = 'completed'
        """
    )

    # Backfill existing datasets from model_runs and customers
    op.execute(
        """
        INSERT INTO datasets (owner_id, dataset_id, workspace_id, name, source_filename, currency, horizon_days, status)
        SELECT
            src.owner_id,
            src.dataset_id,
            src.owner_id,
            CASE
                WHEN src.owner_id = 'system' AND src.dataset_id = 'default' THEN 'UCI Online Retail Demo'
                ELSE COALESCE(uj.filename, src.dataset_id)
            END,
            uj.filename,
            COALESCE(mr.currency, 'GBP'),
            COALESCE(mr.horizon_days, 90),
            'ready'
        FROM (
            SELECT owner_id, dataset_id FROM model_runs
            UNION
            SELECT owner_id, dataset_id FROM customers
        ) AS src
        LEFT JOIN LATERAL (
            SELECT currency, horizon_days
            FROM model_runs r
            WHERE r.owner_id = src.owner_id AND r.dataset_id = src.dataset_id
            ORDER BY r.cutoff_date DESC, r.created_at DESC
            LIMIT 1
        ) AS mr ON TRUE
        LEFT JOIN upload_jobs uj
            ON uj.owner_id = src.owner_id AND uj.job_id = src.dataset_id
        ON CONFLICT (owner_id, dataset_id) DO NOTHING
        """
    )


def downgrade() -> None:
    op.drop_index("ix_upload_jobs_owner_dataset", table_name="upload_jobs")
    op.drop_column("upload_jobs", "dataset_id")

    op.drop_index("ix_validation_reports_owner_dataset", table_name="validation_reports")
    op.drop_table("validation_reports")

    op.drop_index("ix_datasets_workspace", table_name="datasets")
    op.drop_index("ix_datasets_owner_created", table_name="datasets")
    op.drop_table("datasets")

    op.drop_table("workspaces")
