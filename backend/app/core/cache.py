"""Thread-safe short-lived in-memory TTL cache for summary endpoints."""
from __future__ import annotations

import threading
import time
from typing import Any, Callable, Dict, Tuple


class TTLCache:
    """Bounded thread-safe TTL cache keyed by arbitrary hashable tuples."""

    def __init__(self, *, max_entries: int = 256, clock: Callable[[], float] = time.monotonic) -> None:
        self._max_entries = max_entries
        self._clock = clock
        self._lock = threading.Lock()
        self._store: Dict[Tuple[Any, ...], Tuple[float, Any]] = {}

    def get(self, key: Tuple[Any, ...], *, ttl_seconds: int) -> Any | None:
        if ttl_seconds <= 0:
            return None
        now = self._clock()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                self._store.pop(key, None)
                return None
            return value

    def set(self, key: Tuple[Any, ...], value: Any, *, ttl_seconds: int) -> None:
        if ttl_seconds <= 0:
            return
        now = self._clock()
        with self._lock:
            if key not in self._store and len(self._store) >= self._max_entries:
                expired = [k for k, (exp, _) in self._store.items() if now >= exp]
                for k in expired:
                    self._store.pop(k, None)
                if len(self._store) >= self._max_entries:
                    oldest_key = next(iter(self._store))
                    self._store.pop(oldest_key, None)
            self._store[key] = (now + float(ttl_seconds), value)

    def invalidate_prefix(self, prefix: Tuple[Any, ...]) -> None:
        with self._lock:
            for k in [k for k in self._store if k[: len(prefix)] == prefix]:
                self._store.pop(k, None)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()


summary_cache = TTLCache()


def invalidate_owner_summary_cache(owner_id: str) -> None:
    """Drop cached summary payloads for an owner whenever datasets change."""
    summary_cache.invalidate_prefix((owner_id,))
