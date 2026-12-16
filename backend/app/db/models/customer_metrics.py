from sqlalchemy import (
    Column,
    Date,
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

from backend.app.db.models._constants import DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.session import Base


class CustomerMetric(Base):
    """
    Customer-level historical metrics and RFM attributes computed as of a specific cutoff/snapshot date.
    Unique constraint ensures one metric record per (owner_id, dataset_id, customer_id, snapshot_date).
    """

    __tablename__ = "customer_metrics"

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
    snapshot_date = Column(Date, nullable=False)

    # Core RFM Features & Historical Financials (using decimal-safe Numeric)
    frequency = Column(Integer, nullable=False, default=0)
    recency_days = Column(Integer, nullable=False, default=0)
    monetary_value = Column(Numeric(12, 2), nullable=False, default=0.00)  # Average order value
    historical_revenue = Column(Numeric(14, 2), nullable=False, default=0.00)  # Total historical spend
    total_orders = Column(Integer, nullable=False, default=0)
    last_purchase_date = Column(Date, nullable=True)

    # Descriptive RFM segment & churn risk status
    segment = Column(String(50), nullable=True)
    churn_risk = Column(String(20), nullable=True)  # "low", "moderate", "high"
    churn_probability = Column(Numeric(5, 4), nullable=True)  # 0.0000 - 1.0000
    p_active = Column(Numeric(5, 4), nullable=True)  # P(Active) = 1 - churn_probability

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    customer = relationship("Customer", back_populates="metrics")

    __table_args__ = (
        ForeignKeyConstraint(
            ["owner_id", "dataset_id", "customer_id"],
            ["customers.owner_id", "customers.dataset_id", "customers.customer_id"],
            ondelete="CASCADE",
            name="fk_customer_metrics_customer",
        ),
        UniqueConstraint(
            "owner_id",
            "dataset_id",
            "customer_id",
            "snapshot_date",
            name="uq_customer_metrics_owner_dataset_customer_snapshot",
        ),
        Index(
            "ix_customer_metrics_scope_seg_risk",
            "owner_id",
            "dataset_id",
            "snapshot_date",
            "segment",
            "churn_risk",
        ),
        Index("ix_customer_metrics_owner_dataset_snapshot", "owner_id", "dataset_id", "snapshot_date"),
    )
