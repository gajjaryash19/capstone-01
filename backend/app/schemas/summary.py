from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class KpiItem(BaseModel):
    id: str
    title: str
    value: str
    numericValue: Optional[float] = None
    change: str = "Not available"
    changeType: str = "neutral"
    period: str
    secondaryContext: str
    icon: str


class TrajectoryPoint(BaseModel):
    month: str
    observedClv: Optional[float] = None
    predictedClv: Optional[float] = None
    confidenceLow: Optional[float] = None
    confidenceHigh: Optional[float] = None


class TierDistributionItem(BaseModel):
    tier: str
    label: str
    customerShare: Optional[float] = None
    revenueShare: Optional[float] = None
    customerCount: int
    totalRevenue: Optional[float] = None
    avgClv: Optional[float] = None


class SegmentHealthItem(BaseModel):
    id: str
    name: str
    tier: str
    customerCount: int
    averageSpend: Optional[float] = None
    retentionRate: Optional[float] = None
    churnRisk: Optional[str] = None
    clvGrowth: Optional[str] = None
    status: Optional[str] = None


class ActionableInsightItem(BaseModel):
    id: str
    type: str
    severity: str
    title: str
    description: str
    impactEstimate: str
    recommendedAction: str
    cohortTarget: str


class ModelSummaryMetadata(BaseModel):
    name: str
    version: str
    lastRunTimestamp: str
    trainingCohortSize: int
    cutoffDate: str
    horizonDays: int = 90
    evaluationStatus: str = "not_available"
    policyVersion: Optional[str] = None
    policyStatus: Optional[str] = None
    currency: str = "GBP"


class DashboardSummaryResponse(BaseModel):
    cutoffDate: Optional[str] = Field(None, description="Snapshot cutoff date YYYY-MM-DD")
    currency: str = Field("GBP", description="Currency code for all monetary fields")
    totalCustomers: int = Field(..., description="Total identified valid customers")
    historicalRevenue: Optional[float] = Field(None, description="Observed signed historical net revenue (GBP)")
    predictedClvTotal: Optional[float] = Field(None, description="Total predicted signed revenue for the model run's horizon (GBP)")
    averageClv: Optional[float] = Field(None, description="Mean predicted revenue among customers with a forecast (GBP)")
    repeatPurchaseRate: Optional[float] = Field(None, description="Percentage with more than one distinct purchase")
    highValueCount: Optional[int] = Field(None, description="Unavailable unless an approved high-value definition exists")
    atRiskCount: Optional[int] = Field(None, description="Unavailable unless churn-risk labels were calculated")
    kpis: List[KpiItem] = Field(default_factory=list)
    trajectory: List[TrajectoryPoint] = Field(default_factory=list)
    tierDistribution: List[TierDistributionItem] = Field(default_factory=list)
    segmentHealth: List[SegmentHealthItem] = Field(default_factory=list)
    actionableInsights: List[ActionableInsightItem] = Field(default_factory=list)
    modelMetadata: Optional[ModelSummaryMetadata] = None
    driftSummary: Optional[Dict[str, Any]] = None
    topProducts: Optional[Dict[str, Any]] = None
