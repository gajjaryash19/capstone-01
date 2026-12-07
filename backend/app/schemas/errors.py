from typing import Optional
from pydantic import BaseModel


class ErrorDetail(BaseModel):
    code: str
    message: str
    field: Optional[str] = None


class StandardErrorResponse(BaseModel):
    error: ErrorDetail
