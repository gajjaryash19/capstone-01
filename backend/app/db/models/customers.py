from sqlalchemy import Column, Date, DateTime, Index, PrimaryKeyConstraint, String, func
from sqlalchemy.orm import relationship

from backend.app.db.models._constants import DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.session import Base


class Customer(Base):
    """
    Core customer entity representing one valid identified customer scoped to an owner + dataset.
    No invented IDs for unassigned rows (as per data policy).
    """

    __tablename__ = "customers"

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
    country = Column(String(100), nullable=True)
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    company = Column(String(255), nullable=True)
    status = Column(String(50), nullable=True)
    first_purchase_date = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    metrics = relationship(
        "CustomerMetric",
        back_populates="customer",
        cascade="all, delete-orphan",
    )
    predictions = relationship(
        "Prediction",
        back_populates="customer",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        PrimaryKeyConstraint("owner_id", "dataset_id", "customer_id", name="pk_customers"),
        Index(
            "ix_customers_owner_dataset_country",
            "owner_id",
            "dataset_id",
            func.lower(country),
        ),
    )
