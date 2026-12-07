from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Numeric,
    ForeignKey,
    UniqueConstraint,
    Index,
    func,
)
from sqlalchemy.orm import relationship

from backend.app.db.session import Base


class Prediction(Base):
    """
    Batch-generated forward 90-day predictions produced by Member 2's offline model pipeline.
    Must never confuse predicted revenue with observed historical revenue.
    Unique constraint on (customer_id, model_run_id) guarantees no duplicate predictions
    for the same customer, cutoff date, and model version.
    """
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    customer_id = Column(
        String(64),
        ForeignKey("customers.customer_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    model_run_id = Column(
        String(64),
        ForeignKey("model_runs.model_run_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # 90-day forward forecasts (decimal-safe)
    predicted_90d_revenue = Column(Numeric(14, 2), nullable=False)
    predicted_orders = Column(Numeric(8, 2), nullable=True)
    confidence_low = Column(Numeric(14, 2), nullable=True)
    confidence_high = Column(Numeric(14, 2), nullable=True)

    generated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    customer = relationship("Customer", back_populates="predictions")
    model_run = relationship("ModelRun", back_populates="predictions")

    __table_args__ = (
        UniqueConstraint("customer_id", "model_run_id", name="uq_predictions_customer_model_run"),
        Index("ix_predictions_customer_model", "customer_id", "model_run_id"),
        Index("ix_predictions_revenue", "predicted_90d_revenue"),
    )
