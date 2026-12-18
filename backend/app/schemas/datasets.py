from typing import List, Optional
from pydantic import BaseModel, Field


class WorkspaceDatasetItem(BaseModel):
    datasetId: str
    ownerId: str
    name: str
    sourceFilename: Optional[str] = None
    currency: str = "GBP"
    horizonDays: int = 90
    dateMin: Optional[str] = None
    dateMax: Optional[str] = None
    status: str = "ready"
    customerCount: int = 0
    modelRunId: Optional[str] = None
    isDemo: bool = False
    isEditable: bool = False
    createdAt: Optional[str] = None


class DatasetListResponse(BaseModel):
    workspaceName: str
    activeDatasetId: str
    activeOwnerId: str
    datasets: List[WorkspaceDatasetItem] = Field(default_factory=list)


class DatasetUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    currency: Optional[str] = Field(None, min_length=3, max_length=3, pattern="^[A-Za-z]{3}$")
    horizonDays: Optional[int] = Field(None, ge=30, le=365)


class ActionCustomerItem(BaseModel):
    customerId: str
    name: Optional[str] = None
    country: Optional[str] = None
    segment: Optional[str] = None
    churnRisk: Optional[str] = None
    recencyDays: int
    totalOrders: int
    historicalRevenue: float
    predictedClv: Optional[float] = None
    pActive: Optional[float] = None
    reason: str


class ActionCenterResponse(BaseModel):
    datasetId: str
    currency: str = "GBP"
    cutoffDate: Optional[str] = None
    bestGoingQuiet: List[ActionCustomerItem] = Field(default_factory=list)
    likelyToBuySoon: List[ActionCustomerItem] = Field(default_factory=list)
    sleepingCustomers: List[ActionCustomerItem] = Field(default_factory=list)
