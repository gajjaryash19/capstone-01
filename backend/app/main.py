from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.routing import APIRoute

from backend.app.api.router import api_router
from backend.app.core.config import settings
from backend.app.core.exceptions import (
    handle_http_exception,
    handle_unhandled_exception,
    handle_validation_exception,
)
from backend.app.core.logging import configure_logging, get_logger

configure_logging()
logger = get_logger(__name__)

_SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
]


class SecurityHeadersMiddleware:
    """Pure ASGI middleware appending standard security headers without response buffering."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                raw_headers = list(message.get("headers", ()))
                present = {name.lower() for name, _ in raw_headers}
                for key, value in _SECURITY_HEADERS:
                    if key not in present:
                        raw_headers.append((key, value))
                message = {**message, "headers": raw_headers}
            await send(message)

        await self.app(scope, receive, send_with_headers)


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

# Middleware (LIFO: CORSMiddleware runs outermost)
app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API router under /api/v1 and root (hidden from OpenAPI) for client compatibility
app.include_router(api_router, prefix="/api/v1")
app.include_router(api_router, include_in_schema=False)


@app.get("/")
def root():
    logger.info("Root endpoint accessed")
    return {"message": f"{settings.app_name} is running"}
