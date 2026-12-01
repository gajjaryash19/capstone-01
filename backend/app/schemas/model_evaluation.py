from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class SplitMetric(BaseModel):
    metricName: str
    metricValue: float
    sampleCount: int
    isBaseline: bool = False


class MetricComparison(BaseModel):
    metric: str
    baseline: float
    model: float
    improvementPct: float


class ModelEvaluationResponse(BaseModel):
    modelRunId: str
    modelName: str
    version: str
    cutoffDate: str
    horizonDays: int = 90
    dataSourceVersion: str
    trainingCohortSize: int
    status: str
    splits: Dict[str, List[SplitMetric]]
    comparison: List[MetricComparison]
    limitations: List[str] = Field(
        default_factory=lambda: [
            "90-day forward revenue is a fixed-horizon CLV proxy, not lifetime profit.",
            "Predictions exclude unassigned customer IDs and non-customer wholesale invoices.",
            "Historical reversals and cancellations are reconciled as signed net values up to cutoff.",
            "Out-of-sample performance was measured on an untouched holdout chronological period.",
        ]
    )
