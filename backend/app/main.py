from contextlib import asynccontextmanager
import re
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.routing import APIRoute

from backend.app.api.router import api_router
from backend.app.core.config import Settings, settings
from backend.app.core.exceptions import (
    handle_http_exception,
    handle_unhandled_exception,
    handle_validation_exception,
)
from backend.app.core.logging import configure_logging, get_logger, request_id_ctx
from backend.app.core.observability import init_observability

configure_logging()
logger = get_logger(__name__)

_SAFE_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._\-]{1,64}$")

_SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'"),
]
_PROD_HSTS_HEADER = (b"strict-transport-security", b"max-age=31536000; includeSubDomains")


class RequestIdMiddleware:
    """Pure ASGI middleware attaching an X-Request-ID to logs and responses."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        req_id: str | None = None
        for name, value in scope.get("headers", ()):
            if name.lower() == b"x-request-id":
                candidate = value.decode("latin-1").strip()
                if _SAFE_REQUEST_ID_RE.match(candidate):
                    req_id = candidate
                break
        if req_id is None:
            req_id = uuid.uuid4().hex[:16]

        scope.setdefault("state", {})["request_id"] = req_id
        token = request_id_ctx.set(req_id)
        status = 500

        async def send_with_request_id(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                raw_headers = list(message.get("headers", ()))
                present = {name.lower() for name, _ in raw_headers}
                if b"x-request-id" not in present:
                    raw_headers.append((b"x-request-id", req_id.encode("ascii")))
                message = {**message, "headers": raw_headers}
            await send(message)

        try:
            await self.app(scope, receive, send_with_request_id)
        finally:
            # Log only the route template. Raw paths and queries may contain customer data.
            route = getattr(scope.get("route"), "path", "<unmatched>")
            # FastAPI can expose the child router's template without its include prefix.
            if (
                scope["path"].startswith("/api/v1/")
                and route.startswith("/")
                and not route.startswith("/api/v1/")
            ):
                route = "/api/v1" + route
            logger.info("HTTP %s %s %s", scope["method"], route, status)
            request_id_ctx.reset(token)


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
                if settings.is_production and _PROD_HSTS_HEADER[0] not in present:
                    raw_headers.append(_PROD_HSTS_HEADER)
                path = scope.get("path", "")
                if path.startswith("/api/v1/") and b"cache-control" not in present:
                    raw_headers.append((b"cache-control", b"private, no-store"))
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


def create_app(app_settings: Settings = settings) -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    init_observability(app_settings)
    docs_enabled = app_settings.api_docs_enabled
    application = FastAPI(
        title=app_settings.app_name,
        description=app_settings.app_description,
        version=app_settings.app_version,
        lifespan=lifespan,
        generate_unique_id_function=custom_generate_unique_id,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url="/openapi.json" if docs_enabled else None,
    )

    # Exception handlers
    application.add_exception_handler(HTTPException, handle_http_exception)
    application.add_exception_handler(RequestValidationError, handle_validation_exception)
    # Starlette handles uncaught exceptions outside the user middleware stack,
    # after the request ContextVar was reset. Rebind only for logging and rendering.
    @application.exception_handler(Exception)
    async def report_server_error(request: Request, exc: Exception):
        token = request_id_ctx.set(getattr(request.state, "request_id", "-"))
        try:
            return await handle_unhandled_exception(request, exc)
        finally:
            request_id_ctx.reset(token)

    # Middleware (LIFO: RequestIdMiddleware added last runs outermost, wrapping CORSMiddleware)
    application.add_middleware(GZipMiddleware, minimum_size=1024)
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )
    application.add_middleware(RequestIdMiddleware)

    # Include API router under /api/v1 and root (hidden from OpenAPI) for client compatibility
    application.include_router(api_router, prefix="/api/v1")
    application.include_router(api_router, include_in_schema=False)

    @application.get("/")
    def root():
        return {"message": f"{app_settings.app_name} is running"}

    return application


app = create_app(settings)
