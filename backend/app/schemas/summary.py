from typing import List, Optional
from pydantic import BaseModel, Field


class KpiItem(BaseModel):
    id: str
    title: str
    value: str
    numericValue: float
    change: str
    changeType: str = "positive"
    period: str
    secondaryContext: str
    icon: str


class TrajectoryPoint(BaseModel):
    month: str
    observedClv: Optional[float] = None
    predictedClv: float
    confidenceLow: Optional[float] = None
    confidenceHigh: Optional[float] = None


class TierDistributionItem(BaseModel):
    tier: str
    label: str
    customerShare: float
    revenueShare: float
    customerCount: int
    totalRevenue: float
    avgClv: float


class SegmentHealthItem(BaseModel):
    id: str
    name: str
    tier: str
    customerCount: int
    averageSpend: float
    retentionRate: float
    churnRisk: str
    clvGrowth: str
    status: str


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
    evaluationStatus: str = "evaluated"


class DashboardSummaryResponse(BaseModel):
    cutoffDate: str = Field(..., description="Snapshot cutoff date YYYY-MM-DD")
    currency: str = Field("USD", description="Currency code for all monetary fields")
    totalCustomers: int = Field(..., description="Total identified valid customers")
    historicalRevenue: float = Field(..., description="Observed historical net revenue")
    predictedClvTotal: float = Field(..., description="Aggregated 90-day forward CLV proxy")
    averageClv: float = Field(..., description="Mean predicted 90-day CLV per account")
    repeatPurchaseRate: float = Field(..., description="Percentage of customers with frequency >= 1")
    highValueCount: int = Field(..., description="Customers in top tiers")
    atRiskCount: int = Field(..., description="Customers flagged with high churn risk")
    kpis: List[KpiItem] = []
    trajectory: List[TrajectoryPoint] = []
    tierDistribution: List[TierDistributionItem] = []
    segmentHealth: List[SegmentHealthItem] = []
    actionableInsights: List[ActionableInsightItem] = []
    modelMetadata: Optional[ModelSummaryMetadata] = None
