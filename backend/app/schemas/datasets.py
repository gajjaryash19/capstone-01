from typing import Any, Dict, List, Literal, Optional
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
    retrainSchedule: str = "manual"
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
    retrainSchedule: Optional[Literal["manual", "weekly", "monthly"]] = None


class ActionCustomerItem(BaseModel):
    email: Optional[str] = None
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


class AuditLogItem(BaseModel):
    id: str
    action: str
    resourceType: str
    resourceId: Optional[str] = None
    resourceName: Optional[str] = None
    details: Optional[Dict[str, Any]] = None
    createdAt: str


class AuditLogListResponse(BaseModel):
    events: List[AuditLogItem] = Field(default_factory=list)


class WorkspaceDeleteResponse(BaseModel):
    status: str = "deleted"
    datasetsDeleted: int = 0
    uploadJobsDeleted: int = 0
    customersDeleted: int = 0


class WorkspaceMemberInviteRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    role: Literal["viewer", "editor"] = "editor"


class WorkspaceMemberItem(BaseModel):
    id: str
    memberEmail: str
    role: str
    status: str
    createdAt: str


class WorkspaceMemberListResponse(BaseModel):
    members: List[WorkspaceMemberItem] = Field(default_factory=list)
