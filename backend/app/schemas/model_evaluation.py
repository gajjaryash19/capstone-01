from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class SplitMetric(BaseModel):
    metricName: str
    metricValue: float
    sampleCount: int
    isBaseline: bool = False


class MetricComparison(BaseModel):
    metric: str
    baselineName: str
    baseline: float
    model: float
    improvementPct: Optional[float] = None


class ModelEvaluationResponse(BaseModel):
    modelRunId: str
    modelName: Optional[str] = None
    version: Optional[str] = None
    cutoffDate: Optional[str] = None
    horizonDays: Optional[int] = None
    dataSourceVersion: Optional[str] = None
    policyVersion: Optional[str] = None
    policyStatus: Optional[str] = None
    currency: Optional[str] = None
    trainingCohortSize: int
    status: str
    splits: Dict[str, List[SplitMetric]]
    comparison: List[MetricComparison]
    limitations: List[str] = Field(
        default_factory=lambda: [
            "90-day forward revenue is a fixed-horizon CLV proxy, not lifetime profit.",
            "This dataset represents one retailer and does not establish campaign effectiveness.",
        ]
    )
