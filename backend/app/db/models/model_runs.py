from sqlalchemy import Column, String, Integer, Date, DateTime, Text, func
from sqlalchemy.orm import relationship

from backend.app.db.session import Base


class ModelRun(Base):
    """
    Reproducible metadata for each trained or batch-published model run.
    Stores prediction cutoff, forecast horizon, model version, and data-source version.
    """
    __tablename__ = "model_runs"

    model_run_id = Column(String(64), primary_key=True, index=True)
    model_name = Column(String(100), nullable=False)
    version = Column(String(50), nullable=False, index=True)
    cutoff_date = Column(Date, nullable=False, index=True)
    horizon_days = Column(Integer, nullable=False, default=90)
    data_source_version = Column(String(100), nullable=False, default="UCI_Online_Retail_II_v1")
    policy_version = Column(String(100), nullable=True)
    policy_status = Column(String(50), nullable=True)
    currency = Column(String(3), nullable=False, default="GBP")
    training_cohort_size = Column(Integer, nullable=True)
    status = Column(String(50), nullable=False, default="completed")
    evaluation_summary = Column(Text, nullable=True)  # JSON-encoded summary metrics
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    predictions = relationship("Prediction", back_populates="model_run", cascade="all, delete-orphan")
    evaluation_metrics = relationship("EvaluationMetric", back_populates="model_run", cascade="all, delete-orphan")
