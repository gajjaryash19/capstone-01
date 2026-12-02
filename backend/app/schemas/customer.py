from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class CustomerSummary(BaseModel):
    id: str = Field(..., description="Customer identifier, e.g. CUST-1001 or UCI ID")
    name: str = Field(..., description="Customer full name")
    email: Optional[str] = None
    company: Optional[str] = None
    country: Optional[str] = None
    segment: str = Field("Standard", description="RFM Segment: Enterprise, Mid-Market, Growth, Standard")
    status: str = Field("active", description="Status: active, at-risk, dormant")
    predictedClv: Optional[float] = Field(None, description="Predicted 90-day forward CLV proxy (USD), null if no forecast")
    historicalRevenue: float = Field(0.0, description="Observed historical net revenue (USD)")
    totalOrders: int = Field(0, description="Observed order / purchase count")
    averageOrderValue: float = Field(0.0, description="Observed AOV (USD)")
    lastPurchaseDate: Optional[str] = Field(None, description="ISO date YYYY-MM-DD")
    joinedDate: Optional[str] = Field(None, description="ISO date YYYY-MM-DD")
    churnRisk: str = Field("low", description="low, moderate, high")
    churnProbability: float = Field(0.0, ge=0.0, le=1.0, description="Estimated churn probability 0.0 - 1.0")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class CustomerRfmMetrics(BaseModel):
    frequency: int = Field(0, description="Repeat purchase event count")
    recencyDays: int = Field(0, description="Days since last purchase as of cutoff")
    monetaryValue: float = Field(0.0, description="Average monetary spend per order")
    historicalRevenue: float = Field(0.0, description="Total historical spend")
    snapshotDate: str = Field(..., description="Date of calculation cutoff")
    pActive: Optional[float] = Field(None, description="P(Active) probability")


class CustomerPredictionDetails(BaseModel):
    modelRunId: str
    modelVersion: str
    predicted90dRevenue: float
    predictedOrders: Optional[float] = None
    confidenceLow: Optional[float] = None
    confidenceHigh: Optional[float] = None
    cutoffDate: str
    horizonDays: int = 90
    generatedAt: str


class CustomerDetail(CustomerSummary):
    rfm: Optional[CustomerRfmMetrics] = None
    prediction: Optional[CustomerPredictionDetails] = None
