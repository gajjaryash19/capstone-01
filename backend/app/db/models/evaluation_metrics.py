from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship

from backend.app.db.models._constants import SYSTEM_OWNER_ID
from backend.app.db.session import Base


class EvaluationMetric(Base):
    """
    Model evaluation metrics and baseline comparisons across chronological splits,
    scoped to an owner and model_run_id.
    """

    __tablename__ = "evaluation_metrics"

    id = Column(Integer, primary_key=True, autoincrement=True)
    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
        index=True,
    )
    model_run_id = Column(String(64), nullable=False, index=True)
    split_name = Column(String(50), nullable=False)  # "train", "validation", "test"
    metric_name = Column(String(50), nullable=False)  # "MAE", "RMSE", "MAPE", "Pearson_R"
    metric_value = Column(Numeric(12, 4), nullable=False)
    sample_count = Column(Integer, nullable=False)
    is_baseline = Column(Boolean, nullable=False, default=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    model_run = relationship("ModelRun", back_populates="evaluation_metrics")

    __table_args__ = (
        ForeignKeyConstraint(
            ["owner_id", "model_run_id"],
            ["model_runs.owner_id", "model_runs.model_run_id"],
            ondelete="CASCADE",
            name="fk_evaluation_metrics_model_run",
        ),
        UniqueConstraint(
            "owner_id",
            "model_run_id",
            "split_name",
            "metric_name",
            "is_baseline",
            name="uq_eval_metrics_owner_run_split_metric_baseline",
        ),
        Index("ix_evaluation_metrics_run_split", "owner_id", "model_run_id", "split_name"),
    )
