from fastapi import APIRouter

from backend.app.api.routes.health import router as health_router
from backend.app.api.routes.system import router as system_router
from backend.app.api.routes.summary import router as summary_router
from backend.app.api.routes.customers import router as customers_router
from backend.app.api.routes.datasets import router as datasets_router
from backend.app.api.routes.model_evaluation import router as model_evaluation_router
from backend.app.api.routes.uploads import router as uploads_router

api_router = APIRouter()

api_router.include_router(health_router)
api_router.include_router(system_router)
api_router.include_router(datasets_router)
api_router.include_router(summary_router)
api_router.include_router(customers_router)
api_router.include_router(model_evaluation_router)
api_router.include_router(uploads_router)
