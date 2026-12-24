"""Per-user rate limiting for CSV upload and preview endpoints."""
from __future__ import annotations

import math
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Callable, Dict

from fastapi import HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.db.models import UploadJob


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by user/action."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._lock = threading.Lock()
        self._buckets: Dict[str, deque[float]] = {}

    def check_and_record(self, key: str, *, max_requests: int, window_seconds: int) -> int | None:
        """Record an attempt if allowed, or return Retry-After seconds when rate-limited."""
        now = self._clock()
        cutoff = now - float(window_seconds)
        with self._lock:
            # Periodically prune stale idle buckets to bound memory usage
            if len(self._buckets) > 256:
                stale_keys = [
                    k for k, dq in self._buckets.items() if not dq or dq[-1] <= cutoff
                ]
                for stale_key in stale_keys:
                    del self._buckets[stale_key]
            bucket = self._buckets.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = max(1, math.ceil(bucket[0] + float(window_seconds) - now))
                return retry_after
            bucket.append(now)
            return None

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


_rate_limiter = SlidingWindowRateLimiter()


def reset_upload_rate_limiter() -> None:
    """Reset the in-memory sliding-window upload limiter (used in automated tests)."""
    _rate_limiter.reset()


def _rate_limit_exception(
    *,
    code: str,
    message: str,
    retry_after: int,
) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        headers={"Retry-After": str(max(1, retry_after))},
        detail={
            "error": {
                "code": code,
                "message": message,
                "field": None,
            }
        },
    )


def enforce_preview_rate_limit(owner_id: str) -> None:
    """Throttle rapid CSV preview bursts per authenticated user."""
    retry_after = _rate_limiter.check_and_record(
        f"preview:{owner_id}",
        max_requests=settings.preview_rate_limit_max_requests,
        window_seconds=settings.preview_rate_limit_window_seconds,
    )
    if retry_after is not None:
        raise _rate_limit_exception(
            code="PREVIEW_RATE_LIMITED",
            message=(
                f"Too many CSV preview requests. Please wait {retry_after} seconds before retrying."
            ),
            retry_after=retry_after,
        )


def enforce_upload_rate_limit(db: Session, owner_id: str) -> None:
    """Prevent accidental or abusive rapid repeat CSV uploads per authenticated user."""
    # Serialize admission until create_upload_job commits the reservation.
    if db.get_bind().dialect.name == "postgresql":
        db.execute(
            text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))"),
            {"key": f"vyora:upload:{owner_id}"},
        )
    active_jobs = db.scalar(
        select(func.count())
        .select_from(UploadJob)
        .where(
            UploadJob.owner_id == owner_id,
            UploadJob.status.in_(("queued", "processing")),
        )
    )
    if int(active_jobs or 0) >= settings.upload_max_concurrent_jobs:
        raise _rate_limit_exception(
            code="UPLOAD_CONCURRENCY_LIMIT",
            message=(
                "You already have CSV uploads running in the background. "
                "Wait for them to finish before starting another upload."
            ),
            retry_after=10,
        )

    window_sec = settings.upload_rate_limit_window_seconds
    max_req = settings.upload_rate_limit_max_requests
    window_start = datetime.now(timezone.utc) - timedelta(seconds=window_sec)

    recent_rows = list(
        db.scalars(
            select(UploadJob.created_at)
            .where(
                UploadJob.owner_id == owner_id,
                UploadJob.created_at > window_start,
            )
            .order_by(UploadJob.created_at.asc())
        ).all()
    )
    if len(recent_rows) >= max_req:
        oldest = recent_rows[0]
        if oldest.tzinfo is None:
            oldest = oldest.replace(tzinfo=timezone.utc)
        elapsed = (datetime.now(timezone.utc) - oldest).total_seconds()
        retry_after = max(1, math.ceil(window_sec - elapsed))
        raise _rate_limit_exception(
            code="UPLOAD_RATE_LIMITED",
            message=(
                f"Upload limit reached ({max_req} uploads per {window_sec} seconds). "
                f"Please wait {retry_after} seconds before starting another upload."
            ),
            retry_after=retry_after,
        )

    retry_after = _rate_limiter.check_and_record(
        f"analyze:{owner_id}",
        max_requests=max_req,
        window_seconds=window_sec,
    )
    if retry_after is not None:
        raise _rate_limit_exception(
            code="UPLOAD_RATE_LIMITED",
            message=(
                f"Too many CSV uploads started in a short time. "
                f"Please wait {retry_after} seconds before starting another upload."
            ),
            retry_after=retry_after,
        )
