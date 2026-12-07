"""initial schema for customers, metrics, predictions, and model evaluation

Revision ID: 0001_initial_schema
Revises: 
Create Date: 2026-11-23 10:00:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Customers Table
    op.create_table(
        "customers",
        sa.Column("customer_id", sa.String(length=64), primary_key=True, nullable=False),
        sa.Column("country", sa.String(length=100), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("company", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="active"),
        sa.Column("first_purchase_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_customers_customer_id", "customers", ["customer_id"])
    op.create_index("ix_customers_country", "customers", ["country"])
    op.create_index("ix_customers_status", "customers", ["status"])

    # 2. Model Runs Table
    op.create_table(
        "model_runs",
        sa.Column("model_run_id", sa.String(length=64), primary_key=True, nullable=False),
        sa.Column("model_name", sa.String(length=100), nullable=False),
        sa.Column("version", sa.String(length=50), nullable=False),
        sa.Column("cutoff_date", sa.Date(), nullable=False),
        sa.Column("horizon_days", sa.Integer(), nullable=False, server_default="90"),
        sa.Column("data_source_version", sa.String(length=100), nullable=False, server_default="UCI_Online_Retail_II_v1"),
        sa.Column("training_cohort_size", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="completed"),
        sa.Column("evaluation_summary", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_model_runs_model_run_id", "model_runs", ["model_run_id"])
    op.create_index("ix_model_runs_version", "model_runs", ["version"])
    op.create_index("ix_model_runs_cutoff_date", "model_runs", ["cutoff_date"])

    # 3. Customer Metrics Table
    op.create_table(
        "customer_metrics",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True, nullable=False),
        sa.Column("customer_id", sa.String(length=64), sa.ForeignKey("customers.customer_id", ondelete="CASCADE"), nullable=False),
        sa.Column("snapshot_date", sa.Date(), nullable=False),
        sa.Column("frequency", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("recency_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("monetary_value", sa.Numeric(precision=12, scale=2), nullable=False, server_default="0.00"),
        sa.Column("historical_revenue", sa.Numeric(precision=14, scale=2), nullable=False, server_default="0.00"),
        sa.Column("total_orders", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_purchase_date", sa.Date(), nullable=True),
        sa.Column("segment", sa.String(length=50), nullable=True),
        sa.Column("churn_risk", sa.String(length=20), nullable=True),
        sa.Column("churn_probability", sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column("p_active", sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("customer_id", "snapshot_date", name="uq_customer_metrics_customer_snapshot"),
    )
    op.create_index("ix_customer_metrics_customer_id", "customer_metrics", ["customer_id"])
    op.create_index("ix_customer_metrics_snapshot_date", "customer_metrics", ["snapshot_date"])
    op.create_index("ix_customer_metrics_segment", "customer_metrics", ["segment"])
    op.create_index("ix_customer_metrics_churn_risk", "customer_metrics", ["churn_risk"])
    op.create_index("ix_customer_metrics_segment_risk", "customer_metrics", ["segment", "churn_risk"])

    # 4. Predictions Table
    op.create_table(
        "predictions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True, nullable=False),
        sa.Column("customer_id", sa.String(length=64), sa.ForeignKey("customers.customer_id", ondelete="CASCADE"), nullable=False),
        sa.Column("model_run_id", sa.String(length=64), sa.ForeignKey("model_runs.model_run_id", ondelete="CASCADE"), nullable=False),
        sa.Column("predicted_90d_revenue", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("predicted_orders", sa.Numeric(precision=8, scale=2), nullable=True),
        sa.Column("confidence_low", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("confidence_high", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("generated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("customer_id", "model_run_id", name="uq_predictions_customer_model_run"),
    )
    op.create_index("ix_predictions_customer_id", "predictions", ["customer_id"])
    op.create_index("ix_predictions_model_run_id", "predictions", ["model_run_id"])
    op.create_index("ix_predictions_customer_model", "predictions", ["customer_id", "model_run_id"])
    op.create_index("ix_predictions_revenue", "predictions", ["predicted_90d_revenue"])

    # 5. Evaluation Metrics Table
    op.create_table(
        "evaluation_metrics",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True, nullable=False),
        sa.Column("model_run_id", sa.String(length=64), sa.ForeignKey("model_runs.model_run_id", ondelete="CASCADE"), nullable=False),
        sa.Column("split_name", sa.String(length=50), nullable=False),
        sa.Column("metric_name", sa.String(length=50), nullable=False),
        sa.Column("metric_value", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("sample_count", sa.Integer(), nullable=False),
        sa.Column("is_baseline", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("model_run_id", "split_name", "metric_name", "is_baseline", name="uq_eval_metrics_run_split_metric_baseline"),
    )
    op.create_index("ix_evaluation_metrics_model_run_id", "evaluation_metrics", ["model_run_id"])
    op.create_index("ix_evaluation_metrics_run_split", "evaluation_metrics", ["model_run_id", "split_name"])


def downgrade() -> None:
    op.drop_table("evaluation_metrics")
    op.drop_table("predictions")
    op.drop_table("customer_metrics")
    op.drop_table("model_runs")
    op.drop_table("customers")
