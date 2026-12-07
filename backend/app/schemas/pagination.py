from typing import Generic, List, TypeVar
from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int = Field(..., ge=0, description="Total matching records before pagination")
    page: int = Field(..., ge=1, description="1-based current page number")
    pageSize: int = Field(..., ge=1, le=100, description="Page size limit")
    totalPages: int = Field(..., ge=0, description="Total pages available")
