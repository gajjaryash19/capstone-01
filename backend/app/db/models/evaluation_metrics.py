from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Numeric,
    Boolean,
    ForeignKey,
    UniqueConstraint,
    Index,
    func,
)
from sqlalchemy.orm import relationship

from backend.app.db.session import Base


class EvaluationMetric(Base):
    """
    Offline model evaluation metrics and baseline comparisons across chronological splits.
    Stores MAE, RMSE, and error metrics for train, validation, and holdout test periods.
    """
    __tablename__ = "evaluation_metrics"

    id = Column(Integer, primary_key=True, autoincrement=True)
    model_run_id = Column(
        String(64),
        ForeignKey("model_runs.model_run_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    split_name = Column(String(50), nullable=False)  # "train", "validation", "test"
    metric_name = Column(String(50), nullable=False)  # "MAE", "RMSE", "MAPE", "Pearson_R"
    metric_value = Column(Numeric(12, 4), nullable=False)
    sample_count = Column(Integer, nullable=False)
    is_baseline = Column(Boolean, nullable=False, default=False)  # True = naive baseline, False = trained model

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    model_run = relationship("ModelRun", back_populates="evaluation_metrics")

    __table_args__ = (
        UniqueConstraint(
            "model_run_id",
            "split_name",
            "metric_name",
            "is_baseline",
            name="uq_eval_metrics_run_split_metric_baseline",
        ),
        Index("ix_evaluation_metrics_run_split", "model_run_id", "split_name"),
    )
