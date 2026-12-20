from sqlalchemy import (
    Column,
    Date,
    DateTime,
    Index,
    Integer,
    PrimaryKeyConstraint,
    String,
    Text,
    func,
)
from sqlalchemy.orm import relationship

from backend.app.db.models._constants import DEFAULT_DATASET_ID, SYSTEM_OWNER_ID
from backend.app.db.session import Base


class ModelRun(Base):
    """
    Reproducible metadata for each trained or batch-published model run,
    scoped to an owner and dataset.
    """

    __tablename__ = "model_runs"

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
    model_run_id = Column(String(64), nullable=False)
    model_name = Column(String(100), nullable=False)
    version = Column(String(50), nullable=False)
    cutoff_date = Column(Date, nullable=False)
    horizon_days = Column(Integer, nullable=False, default=90)
    data_source_version = Column(String(100), nullable=False, default="UCI_Online_Retail_II_v1")
    policy_version = Column(String(100), nullable=True)
    policy_status = Column(String(50), nullable=True)
    currency = Column(String(3), nullable=False, default="GBP")
    training_cohort_size = Column(Integer, nullable=True)
    status = Column(String(50), nullable=False, default="completed")
    evaluation_summary = Column(Text, nullable=True)  # JSON-encoded summary metrics
    seed = Column(Integer, nullable=True)
    data_hash = Column(String(64), nullable=True)
    artifact_path = Column(String(512), nullable=True)
    artifact_hash = Column(String(64), nullable=True)
    artifact_size_bytes = Column(Integer, nullable=True)
    tuning_summary = Column(Text, nullable=True)
    drift_summary = Column(Text, nullable=True)
    diagnostics_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    predictions = relationship(
        "Prediction",
        back_populates="model_run",
        cascade="all, delete-orphan",
        overlaps="customer,predictions",
    )
    evaluation_metrics = relationship(
        "EvaluationMetric",
        back_populates="model_run",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        PrimaryKeyConstraint("owner_id", "model_run_id", name="pk_model_runs"),
        Index(
            "ix_model_runs_owner_created",
            "owner_id",
            created_at.desc(),
            cutoff_date.desc(),
            "model_run_id",
        ),
        Index(
            "ix_model_runs_owner_dataset_created",
            "owner_id",
            "dataset_id",
            cutoff_date.desc(),
            created_at.desc(),
            "model_run_id",
        ),
    )
