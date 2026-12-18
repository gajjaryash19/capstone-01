from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import relationship

from backend.app.db.models._constants import DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.session import Base


class Prediction(Base):
    """
    Forward 90-day revenue predictions scoped to (owner_id, dataset_id, customer_id, model_run_id).
    Must never confuse predicted revenue with observed historical revenue.
    """

    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    owner_id = Column(
        String(64),
        nullable=False,
        default=SYSTEM_OWNER_ID,
        server_default=SYSTEM_OWNER_ID,
    )
    dataset_id = Column(
        String(64),
        nullable=False,
        default=DEFAULT_DATASET_ID,
        server_default=DEFAULT_DATASET_ID,
    )
    customer_id = Column(String(64), nullable=False)
    model_run_id = Column(String(64), nullable=False)

    # 90-day forward forecasts (decimal-safe)
    predicted_90d_revenue = Column(Numeric(14, 2), nullable=False)
    predicted_orders = Column(Numeric(8, 2), nullable=True)
    confidence_low = Column(Numeric(14, 2), nullable=True)
    confidence_high = Column(Numeric(14, 2), nullable=True)
    drivers_json = Column(Text, nullable=True)
    insufficient_history = Column(Boolean, nullable=False, default=False, server_default=text("false"))

    generated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    customer = relationship("Customer", back_populates="predictions")
    model_run = relationship(
        "ModelRun",
        back_populates="predictions",
        overlaps="customer,predictions",
    )

    __table_args__ = (
        ForeignKeyConstraint(
            ["owner_id", "dataset_id", "customer_id"],
            ["customers.owner_id", "customers.dataset_id", "customers.customer_id"],
            ondelete="CASCADE",
            name="fk_predictions_customer",
        ),
        ForeignKeyConstraint(
            ["owner_id", "model_run_id"],
            ["model_runs.owner_id", "model_runs.model_run_id"],
            ondelete="CASCADE",
            name="fk_predictions_model_run",
        ),
        UniqueConstraint(
            "owner_id",
            "customer_id",
            "model_run_id",
            name="uq_predictions_owner_customer_model_run",
        ),
        Index("ix_predictions_owner_model_run", "owner_id", "model_run_id"),
        Index(
            "ix_predictions_scope_run_rev_cust",
            "owner_id",
            "dataset_id",
            "model_run_id",
            predicted_90d_revenue.desc(),
            "customer_id",
        ),
    )
