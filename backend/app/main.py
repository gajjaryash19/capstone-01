from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from fastapi.routing import APIRoute

from backend.app.core.config import settings
from backend.app.core.logging import configure_logging, get_logger
from backend.app.core.exceptions import (
    handle_unhandled_exception,
    handle_http_exception,
    handle_validation_exception,
)
from fastapi.exceptions import RequestValidationError
from backend.app.api.router import api_router

configure_logging()
logger = get_logger(__name__)


def custom_generate_unique_id(route: APIRoute) -> str:
    tag = route.tags[0].lower().replace(" ", "_") if route.tags else "api"
    clean_path = route.path_format.strip("/").replace("/", "_").replace("{", "").replace("}", "")
    return f"{tag}_{route.name}_{clean_path}"


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Application starting up: %s (v%s)", settings.app_name, settings.app_version)
    yield
    logger.info("Application shutting down: %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    description=settings.app_description,
    version=settings.app_version,
    lifespan=lifespan,
    generate_unique_id_function=custom_generate_unique_id,
)

# Exception handlers
app.add_exception_handler(HTTPException, handle_http_exception)
app.add_exception_handler(RequestValidationError, handle_validation_exception)
app.add_exception_handler(Exception, handle_unhandled_exception)

# Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response

# Include API router under /api/v1 and root for maximum client compatibility
app.include_router(api_router, prefix="/api/v1")
app.include_router(api_router)


@app.get("/")
def root():
    logger.info("Root endpoint accessed")
    return {"message": f"{settings.app_name} is running"}
