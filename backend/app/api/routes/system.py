from fastapi import APIRouter, Response

from backend.app.core.config import settings
from backend.app.schemas.common import SystemResponse

router = APIRouter(tags=["System"])


@router.get("/system", response_model=SystemResponse)
def system_info(response: Response):
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return SystemResponse(
        app_name=settings.app_name,
        version=settings.app_version,
        status="healthy",
    )