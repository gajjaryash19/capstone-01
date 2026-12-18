from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ForecastDriverItem(BaseModel):
    feature: str
    label: str
    value: float
    cohortMedian: float
    direction: str


class CustomerSummary(BaseModel):
    id: str = Field(..., description="Customer identifier, e.g. CUST-1001 or UCI ID")
    name: Optional[str] = Field(None, description="Source-provided customer name, when available")
    email: Optional[str] = None
    company: Optional[str] = None
    country: Optional[str] = None
    segment: Optional[str] = Field(None, description="Source-provided segment, when calculated")
    status: Optional[str] = Field(None, description="Source-provided customer status, when available")
    predictedClv: Optional[float] = Field(None, description="Predicted signed 90-day revenue proxy (GBP), null if no forecast")
    historicalRevenue: Optional[float] = Field(None, description="Observed signed historical net revenue (GBP)")
    totalOrders: Optional[int] = Field(None, description="Observed distinct purchase count")
    averageOrderValue: Optional[float] = Field(None, description="Observed average order value (GBP)")
    lastPurchaseDate: Optional[str] = Field(None, description="ISO date YYYY-MM-DD")
    joinedDate: Optional[str] = Field(None, description="ISO date YYYY-MM-DD")
    churnRisk: Optional[str] = Field(None, description="Source-provided churn risk, when calculated")
    churnProbability: Optional[float] = Field(None, ge=0.0, le=1.0, description="Estimated churn probability, when calculated")
    insufficientHistory: bool = False

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class CustomerRfmMetrics(BaseModel):
    frequency: int = Field(0, description="Distinct purchase count as of cutoff")
    recencyDays: int = Field(0, description="Days since last purchase as of cutoff")
    monetaryValue: float = Field(0.0, description="Average monetary value per order (GBP)")
    historicalRevenue: float = Field(0.0, description="Signed historical net revenue (GBP)")
    snapshotDate: str = Field(..., description="Date of calculation cutoff")
    pActive: Optional[float] = Field(None, description="P(Active) probability")


class CustomerPredictionDetails(BaseModel):
    modelRunId: str
    modelVersion: str
    predicted90dRevenue: float
    predictedOrders: Optional[float] = None
    confidenceLow: Optional[float] = None
    confidenceHigh: Optional[float] = None
    drivers: List[ForecastDriverItem] = Field(default_factory=list)
    insufficientHistory: bool = False
    cutoffDate: str
    horizonDays: int = 90
    generatedAt: str


class CustomerDetail(CustomerSummary):
    rfm: Optional[CustomerRfmMetrics] = None
    prediction: Optional[CustomerPredictionDetails] = None
