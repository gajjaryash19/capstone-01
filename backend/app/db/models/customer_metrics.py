from sqlalchemy import (
    Column,
    Integer,
    String,
    Date,
    DateTime,
    Numeric,
    ForeignKey,
    UniqueConstraint,
    Index,
    func,
)
from sqlalchemy.orm import relationship

from backend.app.db.session import Base


class CustomerMetric(Base):
    """
    Customer-level historical metrics and RFM attributes computed as of a specific cutoff/snapshot date.
    Unique constraint ensures one metric record per (customer_id, snapshot_date).
    """
    __tablename__ = "customer_metrics"

    id = Column(Integer, primary_key=True, autoincrement=True)
    customer_id = Column(
        String(64),
        ForeignKey("customers.customer_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    snapshot_date = Column(Date, nullable=False, index=True)

    # Core RFM Features & Historical Financials (using decimal-safe Numeric)
    frequency = Column(Integer, nullable=False, default=0)
    recency_days = Column(Integer, nullable=False, default=0)
    monetary_value = Column(Numeric(12, 2), nullable=False, default=0.00)  # Average order value
    historical_revenue = Column(Numeric(14, 2), nullable=False, default=0.00)  # Total historical spend
    total_orders = Column(Integer, nullable=False, default=0)
    last_purchase_date = Column(Date, nullable=True)

    # Descriptive RFM segment & churn risk status
    segment = Column(String(50), nullable=True, index=True)
    churn_risk = Column(String(20), nullable=True, index=True)  # "low", "moderate", "high"
    churn_probability = Column(Numeric(5, 4), nullable=True)  # 0.0000 - 1.0000
    p_active = Column(Numeric(5, 4), nullable=True)  # P(Active) = 1 - churn_probability

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    customer = relationship("Customer", back_populates="metrics")

    __table_args__ = (
        UniqueConstraint("customer_id", "snapshot_date", name="uq_customer_metrics_customer_snapshot"),
        Index("ix_customer_metrics_segment_risk", "segment", "churn_risk"),
    )
