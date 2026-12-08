"""SQLAlchemy database base and model registry."""
from backend.app.db.session import Base
from backend.app.db.models.customers import Customer
from backend.app.db.models.model_runs import ModelRun
from backend.app.db.models.customer_metrics import CustomerMetric
from backend.app.db.models.predictions import Prediction
from backend.app.db.models.evaluation_metrics import EvaluationMetric
from backend.app.db.models.upload_jobs import UploadJob

__all__ = [
    "Base",
    "Customer",
    "ModelRun",
    "CustomerMetric",
    "Prediction",
    "EvaluationMetric",
    "UploadJob",
]
