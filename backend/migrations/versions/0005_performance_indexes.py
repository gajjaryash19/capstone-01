"""Drop redundant single-column indexes and add query-aligned composite/trigram indexes.

Revision ID: 0005_performance_indexes
Revises: 0004_per_user_isolation
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_performance_indexes"
down_revision: Union[str, None] = "0004_per_user_isolation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _drop_index_if_exists(table_name: str, index_name: str) -> None:
    inspector = sa.inspect(op.get_bind())
    existing = {idx["name"] for idx in inspector.get_indexes(table_name)}
    if index_name in existing:
        op.drop_index(index_name, table_name=table_name)


def upgrade() -> None:
    bind = op.get_bind()
    is_postgres = bind.dialect.name == "postgresql"

    # Drop duplicate and prefix-redundant indexes
    for table_name, index_name in (
        ("customers", "ix_customers_owner_id"),
        ("customers", "ix_customers_dataset_id"),
        ("customers", "ix_customers_customer_id"),
        ("customers", "ix_customers_country"),
        ("customers", "ix_customers_status"),
        ("customers", "ix_customers_owner_dataset"),
        ("customer_metrics", "ix_customer_metrics_owner_id"),
        ("customer_metrics", "ix_customer_metrics_dataset_id"),
        ("customer_metrics", "ix_customer_metrics_customer_id"),
        ("customer_metrics", "ix_customer_metrics_snapshot_date"),
        ("customer_metrics", "ix_customer_metrics_segment"),
        ("customer_metrics", "ix_customer_metrics_churn_risk"),
        ("customer_metrics", "ix_customer_metrics_segment_risk"),
        ("predictions", "ix_predictions_owner_id"),
        ("predictions", "ix_predictions_dataset_id"),
        ("predictions", "ix_predictions_customer_id"),
        ("predictions", "ix_predictions_model_run_id"),
        ("predictions", "ix_predictions_customer_model"),
        ("predictions", "ix_predictions_revenue"),
        ("model_runs", "ix_model_runs_owner_id"),
        ("model_runs", "ix_model_runs_dataset_id"),
        ("model_runs", "ix_model_runs_model_run_id"),
        ("model_runs", "ix_model_runs_version"),
        ("model_runs", "ix_model_runs_cutoff_date"),
        ("model_runs", "ix_model_runs_owner_dataset_created"),
        ("evaluation_metrics", "ix_evaluation_metrics_owner_id"),
        ("evaluation_metrics", "ix_evaluation_metrics_run_split"),
        ("upload_jobs", "ix_upload_jobs_job_id"),
        ("upload_jobs", "ix_upload_jobs_owner_id"),
        ("upload_jobs", "ix_upload_jobs_status"),
        ("upload_jobs", "ix_upload_jobs_owner_created"),
    ):
        _drop_index_if_exists(table_name, index_name)

    # Create composite indexes aligned with workspace scope, summary rollups, and directory sorts
    op.create_index(
        "ix_customers_owner_dataset_country",
        "customers",
        ["owner_id", "dataset_id", sa.text("lower(country)")],
    )
    op.create_index(
        "ix_customer_metrics_scope_seg_risk",
        "customer_metrics",
        ["owner_id", "dataset_id", "snapshot_date", "segment", "churn_risk"],
    )
    op.create_index(
        "ix_predictions_owner_model_run",
        "predictions",
        ["owner_id", "model_run_id"],
    )
    op.create_index(
        "ix_predictions_scope_run_rev_cust",
        "predictions",
        [
            "owner_id",
            "dataset_id",
            "model_run_id",
            sa.text("predicted_90d_revenue DESC"),
            "customer_id",
        ],
    )
    op.create_index(
        "ix_model_runs_owner_created",
        "model_runs",
        [
            "owner_id",
            sa.text("created_at DESC"),
            sa.text("cutoff_date DESC"),
            "model_run_id",
        ],
    )
    op.create_index(
        "ix_model_runs_owner_dataset_created",
        "model_runs",
        [
            "owner_id",
            "dataset_id",
            sa.text("cutoff_date DESC"),
            sa.text("created_at DESC"),
            "model_run_id",
        ],
    )
    op.create_index(
        "ix_upload_jobs_owner_created",
        "upload_jobs",
        ["owner_id", sa.text("created_at DESC")],
    )

    if is_postgres:
        op.execute(
            """
            DO $$
            BEGIN
                CREATE EXTENSION IF NOT EXISTS pg_trgm;
            EXCEPTION WHEN insufficient_privilege THEN
                NULL;
            END $$;
            """
        )
        trgm_schema = bind.execute(
            sa.text(
                """
                SELECT n.nspname
                FROM pg_opclass oc
                JOIN pg_namespace n ON n.oid = oc.opcnamespace
                WHERE oc.opcname = 'gin_trgm_ops'
                LIMIT 1
                """
            )
        ).scalar()
        if trgm_schema:
            quoted_schema = str(trgm_schema).replace('"', '""')
            opclass = f'"{quoted_schema}".gin_trgm_ops'
            op.execute(
                f"""
                DO $$
                BEGIN
                    CREATE INDEX IF NOT EXISTS ix_customers_search_trgm
                    ON customers
                    USING gin (
                        customer_id {opclass},
                        name {opclass},
                        email {opclass},
                        company {opclass}
                    );
                EXCEPTION WHEN insufficient_privilege OR undefined_object THEN
                    NULL;
                END $$;
                """
            )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_customers_search_trgm")

    for table_name, index_name in (
        ("upload_jobs", "ix_upload_jobs_owner_created"),
        ("model_runs", "ix_model_runs_owner_dataset_created"),
        ("model_runs", "ix_model_runs_owner_created"),
        ("predictions", "ix_predictions_scope_run_rev_cust"),
        ("predictions", "ix_predictions_owner_model_run"),
        ("customer_metrics", "ix_customer_metrics_scope_seg_risk"),
        ("customers", "ix_customers_owner_dataset_country"),
    ):
        _drop_index_if_exists(table_name, index_name)

    op.create_index("ix_upload_jobs_owner_created", "upload_jobs", ["owner_id", "created_at"])
    op.create_index("ix_upload_jobs_status", "upload_jobs", ["status"])
    op.create_index("ix_upload_jobs_owner_id", "upload_jobs", ["owner_id"])
    op.create_index("ix_upload_jobs_job_id", "upload_jobs", ["job_id"])

    op.create_index(
        "ix_evaluation_metrics_run_split",
        "evaluation_metrics",
        ["owner_id", "model_run_id", "split_name"],
    )
    op.create_index("ix_evaluation_metrics_owner_id", "evaluation_metrics", ["owner_id"])

    op.create_index(
        "ix_model_runs_owner_dataset_created",
        "model_runs",
        ["owner_id", "dataset_id", "created_at"],
    )
    op.create_index("ix_model_runs_cutoff_date", "model_runs", ["cutoff_date"])
    op.create_index("ix_model_runs_version", "model_runs", ["version"])
    op.create_index("ix_model_runs_model_run_id", "model_runs", ["model_run_id"])
    op.create_index("ix_model_runs_dataset_id", "model_runs", ["dataset_id"])
    op.create_index("ix_model_runs_owner_id", "model_runs", ["owner_id"])

    op.create_index("ix_predictions_revenue", "predictions", ["predicted_90d_revenue"])
    op.create_index(
        "ix_predictions_customer_model",
        "predictions",
        ["owner_id", "customer_id", "model_run_id"],
    )
    op.create_index("ix_predictions_model_run_id", "predictions", ["model_run_id"])
    op.create_index("ix_predictions_customer_id", "predictions", ["customer_id"])
    op.create_index("ix_predictions_dataset_id", "predictions", ["dataset_id"])
    op.create_index("ix_predictions_owner_id", "predictions", ["owner_id"])

    op.create_index("ix_customer_metrics_segment_risk", "customer_metrics", ["segment", "churn_risk"])
    op.create_index("ix_customer_metrics_churn_risk", "customer_metrics", ["churn_risk"])
    op.create_index("ix_customer_metrics_segment", "customer_metrics", ["segment"])
    op.create_index("ix_customer_metrics_snapshot_date", "customer_metrics", ["snapshot_date"])
    op.create_index("ix_customer_metrics_customer_id", "customer_metrics", ["customer_id"])
    op.create_index("ix_customer_metrics_dataset_id", "customer_metrics", ["dataset_id"])
    op.create_index("ix_customer_metrics_owner_id", "customer_metrics", ["owner_id"])

    op.create_index("ix_customers_owner_dataset", "customers", ["owner_id", "dataset_id"])
    op.create_index("ix_customers_status", "customers", ["status"])
    op.create_index("ix_customers_country", "customers", ["country"])
    op.create_index("ix_customers_customer_id", "customers", ["customer_id"])
    op.create_index("ix_customers_dataset_id", "customers", ["dataset_id"])
    op.create_index("ix_customers_owner_id", "customers", ["owner_id"])
