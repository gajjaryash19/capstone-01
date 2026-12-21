"""Optional Sentry error monitoring hook activated when SENTRY_DSN is configured."""
from __future__ import annotations

from backend.app.core.config import Settings
from backend.app.core.logging import get_logger

logger = get_logger(__name__)


def init_observability(app_settings: Settings) -> bool:
    """Initialize Sentry SDK if SENTRY_DSN is configured and sentry_sdk is installed."""
    if not app_settings.sentry_dsn:
        return False
    try:
        import sentry_sdk  # type: ignore[import-not-found]
    except ImportError:
        logger.warning("SENTRY_DSN is configured, but sentry-sdk is not installed.")
        return False

    sentry_sdk.init(
        dsn=app_settings.sentry_dsn,
        environment=app_settings.environment,
        release=app_settings.app_version,
        traces_sample_rate=app_settings.sentry_traces_sample_rate,
        send_default_pii=False,
        max_request_body_size="never",
        include_local_variables=False,
    )
    logger.info("Sentry observability initialized for environment=%s", app_settings.environment)
    return True
