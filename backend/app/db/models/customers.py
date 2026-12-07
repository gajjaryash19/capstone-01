from datetime import datetime, timezone
from sqlalchemy import Column, String, Date, DateTime, func
from sqlalchemy.orm import relationship

from backend.app.db.session import Base


class Customer(Base):
    """
    Core customer entity representing one valid identified customer.
    No invented IDs for unassigned rows (as per data policy).
    """
    __tablename__ = "customers"

    customer_id = Column(String(64), primary_key=True, index=True)
    country = Column(String(100), nullable=True, index=True)
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    company = Column(String(255), nullable=True)
    status = Column(String(50), nullable=True, index=True)
    first_purchase_date = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    metrics = relationship("CustomerMetric", back_populates="customer", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="customer", cascade="all, delete-orphan")
