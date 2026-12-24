import logging
from fastapi import Request, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend.app.core.logging import request_id_ctx

logger = logging.getLogger(__name__)


def _with_request_id(headers: dict | None) -> dict[str, str]:
    merged = {str(k): str(v) for k, v in (headers or {}).items()}
    req_id = request_id_ctx.get()
    if req_id and req_id != "-" and "x-request-id" not in {k.lower() for k in merged}:
        merged["X-Request-ID"] = req_id
    return merged


async def handle_http_exception(request: Request, exc: HTTPException) -> JSONResponse:
    """Format HTTPException with standardized error contract and request_id tracing."""
    req_id = request_id_ctx.get()
    headers = _with_request_id(exc.headers)
    if isinstance(exc.detail, dict) and "error" in exc.detail:
        payload = {
            **exc.detail,
            "error": {
                **exc.detail["error"],
                **({"requestId": req_id} if req_id and req_id != "-" else {}),
            },
        }
        return JSONResponse(
            status_code=exc.status_code,
            content=payload,
            headers=headers,
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": f"HTTP_{exc.status_code}",
                "message": str(exc.detail),
                "field": None,
                **({"requestId": req_id} if req_id and req_id != "-" else {}),
            }
        },
        headers=headers,
    )


async def handle_validation_exception(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    errors = exc.errors()
    field = ".".join(str(part) for part in errors[0].get("loc", ())) if errors else None
    req_id = request_id_ctx.get()
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Request validation failed.",
                "field": field,
                **({"requestId": req_id} if req_id and req_id != "-" else {}),
            }
        },
        headers=_with_request_id(None),
    )


async def handle_unhandled_exception(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    req_id = request_id_ctx.get()
    logger.exception(
        "Unhandled server exception on %s %s (%s)",
        request.method,
        getattr(request.scope.get("route"), "path", "<unmatched>"),
        type(exc).__name__,
    )

    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected server error occurred. Please try again later.",
                "field": None,
                **({"requestId": req_id} if req_id and req_id != "-" else {}),
            }
        },
        headers=_with_request_id(None),
    )
