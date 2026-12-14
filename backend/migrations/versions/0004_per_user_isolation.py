"""Add per-user owner_id and non-destructive dataset_id scoping across analytics tables.

Revision ID: 0004_per_user_isolation
Revises: 0003_upload_jobs
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_per_user_isolation"
down_revision: Union[str, None] = "0003_upload_jobs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _drop_all_fks(table_name: str) -> None:
    inspector = sa.inspect(op.get_bind())
    for fk in inspector.get_foreign_keys(table_name):
        if fk.get("name"):
            op.drop_constraint(fk["name"], table_name, type_="foreignkey")


def _drop_pk(table_name: str) -> None:
    inspector = sa.inspect(op.get_bind())
    pk = inspector.get_pk_constraint(table_name)
    if pk and pk.get("name"):
        op.drop_constraint(pk["name"], table_name, type_="primary")


def upgrade() -> None:
    # 1. Add owner_id and dataset_id columns with safe backfill defaults for existing rows
    for table in ("customers", "model_runs", "customer_metrics", "predictions"):
        op.add_column(
            table,
            sa.Column("owner_id", sa.String(length=64), nullable=False, server_default="system"),
        )
        op.add_column(
            table,
            sa.Column("dataset_id", sa.String(length=64), nullable=False, server_default="default"),
        )

    op.add_column(
        "evaluation_metrics",
        sa.Column("owner_id", sa.String(length=64), nullable=False, server_default="system"),
    )
    op.add_column(
        "upload_jobs",
        sa.Column("owner_id", sa.String(length=64), nullable=False, server_default="system"),
    )

    # 2. Drop legacy foreign keys & unique constraints before replacing parent primary keys
    _drop_all_fks("customer_metrics")
    _drop_all_fks("predictions")
    _drop_all_fks("evaluation_metrics")

    op.drop_constraint("uq_customer_metrics_customer_snapshot", "customer_metrics", type_="unique")
    op.drop_constraint("uq_predictions_customer_model_run", "predictions", type_="unique")
    op.drop_constraint(
        "uq_eval_metrics_run_split_metric_baseline", "evaluation_metrics", type_="unique"
    )

    _drop_pk("customers")
    _drop_pk("model_runs")

    # 3. Create scoped composite primary keys
    op.create_primary_key("pk_customers", "customers", ["owner_id", "dataset_id", "customer_id"])
    op.create_primary_key("pk_model_runs", "model_runs", ["owner_id", "model_run_id"])

    # 4. Recreate scoped composite foreign keys & unique constraints
    op.create_foreign_key(
        "fk_customer_metrics_customer",
        "customer_metrics",
        "customers",
        ["owner_id", "dataset_id", "customer_id"],
        ["owner_id", "dataset_id", "customer_id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "fk_predictions_customer",
        "predictions",
        "customers",
        ["owner_id", "dataset_id", "customer_id"],
        ["owner_id", "dataset_id", "customer_id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "fk_predictions_model_run",
        "predictions",
        "model_runs",
        ["owner_id", "model_run_id"],
        ["owner_id", "model_run_id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "fk_evaluation_metrics_model_run",
        "evaluation_metrics",
        "model_runs",
        ["owner_id", "model_run_id"],
        ["owner_id", "model_run_id"],
        ondelete="CASCADE",
    )

    op.create_unique_constraint(
        "uq_customer_metrics_owner_dataset_customer_snapshot",
        "customer_metrics",
        ["owner_id", "dataset_id", "customer_id", "snapshot_date"],
    )
    op.create_unique_constraint(
        "uq_predictions_owner_customer_model_run",
        "predictions",
        ["owner_id", "customer_id", "model_run_id"],
    )
    op.create_unique_constraint(
        "uq_eval_metrics_owner_run_split_metric_baseline",
        "evaluation_metrics",
        ["owner_id", "model_run_id", "split_name", "metric_name", "is_baseline"],
    )

    # 5. Refresh and add tenant-scoped indexes
    op.create_index("ix_customers_owner_id", "customers", ["owner_id"])
    op.create_index("ix_customers_dataset_id", "customers", ["dataset_id"])
    op.create_index("ix_customers_owner_dataset", "customers", ["owner_id", "dataset_id"])

    op.create_index("ix_model_runs_owner_id", "model_runs", ["owner_id"])
    op.create_index("ix_model_runs_dataset_id", "model_runs", ["dataset_id"])
    op.create_index(
        "ix_model_runs_owner_dataset_created",
        "model_runs",
        ["owner_id", "dataset_id", "created_at"],
    )

    op.create_index("ix_customer_metrics_owner_id", "customer_metrics", ["owner_id"])
    op.create_index("ix_customer_metrics_dataset_id", "customer_metrics", ["dataset_id"])
    op.create_index(
        "ix_customer_metrics_owner_dataset_snapshot",
        "customer_metrics",
        ["owner_id", "dataset_id", "snapshot_date"],
    )

    op.drop_index("ix_predictions_customer_model", table_name="predictions")
    op.create_index("ix_predictions_owner_id", "predictions", ["owner_id"])
    op.create_index("ix_predictions_dataset_id", "predictions", ["dataset_id"])
    op.create_index(
        "ix_predictions_customer_model",
        "predictions",
        ["owner_id", "customer_id", "model_run_id"],
    )

    op.drop_index("ix_evaluation_metrics_run_split", table_name="evaluation_metrics")
    op.create_index("ix_evaluation_metrics_owner_id", "evaluation_metrics", ["owner_id"])
    op.create_index(
        "ix_evaluation_metrics_run_split",
        "evaluation_metrics",
        ["owner_id", "model_run_id", "split_name"],
    )

    op.create_index("ix_upload_jobs_owner_id", "upload_jobs", ["owner_id"])
    op.create_index("ix_upload_jobs_owner_created", "upload_jobs", ["owner_id", "created_at"])


def downgrade() -> None:
    # Keep only shared system/default data before restoring single-tenant keys
    op.execute("DELETE FROM evaluation_metrics WHERE owner_id <> 'system'")
    op.execute("DELETE FROM predictions WHERE owner_id <> 'system' OR dataset_id <> 'default'")
    op.execute("DELETE FROM customer_metrics WHERE owner_id <> 'system' OR dataset_id <> 'default'")
    op.execute("DELETE FROM model_runs WHERE owner_id <> 'system' OR dataset_id <> 'default'")
    op.execute("DELETE FROM customers WHERE owner_id <> 'system' OR dataset_id <> 'default'")

    op.drop_index("ix_upload_jobs_owner_created", table_name="upload_jobs")
    op.drop_index("ix_upload_jobs_owner_id", table_name="upload_jobs")

    op.drop_index("ix_evaluation_metrics_run_split", table_name="evaluation_metrics")
    op.drop_index("ix_evaluation_metrics_owner_id", table_name="evaluation_metrics")
    op.create_index(
        "ix_evaluation_metrics_run_split",
        "evaluation_metrics",
        ["model_run_id", "split_name"],
    )

    op.drop_index("ix_predictions_customer_model", table_name="predictions")
    op.drop_index("ix_predictions_dataset_id", table_name="predictions")
    op.drop_index("ix_predictions_owner_id", table_name="predictions")
    op.create_index(
        "ix_predictions_customer_model",
        "predictions",
        ["customer_id", "model_run_id"],
    )

    op.drop_index("ix_customer_metrics_owner_dataset_snapshot", table_name="customer_metrics")
    op.drop_index("ix_customer_metrics_dataset_id", table_name="customer_metrics")
    op.drop_index("ix_customer_metrics_owner_id", table_name="customer_metrics")

    op.drop_index("ix_model_runs_owner_dataset_created", table_name="model_runs")
    op.drop_index("ix_model_runs_dataset_id", table_name="model_runs")
    op.drop_index("ix_model_runs_owner_id", table_name="model_runs")

    op.drop_index("ix_customers_owner_dataset", table_name="customers")
    op.drop_index("ix_customers_dataset_id", table_name="customers")
    op.drop_index("ix_customers_owner_id", table_name="customers")

    _drop_all_fks("customer_metrics")
    _drop_all_fks("predictions")
    _drop_all_fks("evaluation_metrics")

    op.drop_constraint(
        "uq_eval_metrics_owner_run_split_metric_baseline",
        "evaluation_metrics",
        type_="unique",
    )
    op.drop_constraint("uq_predictions_owner_customer_model_run", "predictions", type_="unique")
    op.drop_constraint(
        "uq_customer_metrics_owner_dataset_customer_snapshot",
        "customer_metrics",
        type_="unique",
    )

    _drop_pk("customers")
    _drop_pk("model_runs")

    op.create_primary_key("customers_pkey", "customers", ["customer_id"])
    op.create_primary_key("model_runs_pkey", "model_runs", ["model_run_id"])

    op.create_foreign_key(
        "customer_metrics_customer_id_fkey",
        "customer_metrics",
        "customers",
        ["customer_id"],
        ["customer_id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "predictions_customer_id_fkey",
        "predictions",
        "customers",
        ["customer_id"],
        ["customer_id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "predictions_model_run_id_fkey",
        "predictions",
        "model_runs",
        ["model_run_id"],
        ["model_run_id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "evaluation_metrics_model_run_id_fkey",
        "evaluation_metrics",
        "model_runs",
        ["model_run_id"],
        ["model_run_id"],
        ondelete="CASCADE",
    )

    op.create_unique_constraint(
        "uq_customer_metrics_customer_snapshot",
        "customer_metrics",
        ["customer_id", "snapshot_date"],
    )
    op.create_unique_constraint(
        "uq_predictions_customer_model_run",
        "predictions",
        ["customer_id", "model_run_id"],
    )
    op.create_unique_constraint(
        "uq_eval_metrics_run_split_metric_baseline",
        "evaluation_metrics",
        ["model_run_id", "split_name", "metric_name", "is_baseline"],
    )

    op.drop_column("upload_jobs", "owner_id")
    op.drop_column("evaluation_metrics", "owner_id")
    for table in ("predictions", "customer_metrics", "model_runs", "customers"):
        op.drop_column(table, "dataset_id")
        op.drop_column(table, "owner_id")
