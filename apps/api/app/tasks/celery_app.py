"""Import-safe optional Celery application and beat schedule stub.

Celery is intentionally not a dependency of the local-first API. When the
package is installed, this module exposes a real Celery app; otherwise it
exposes a tiny compatible stub so imports and tests work with zero services.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from ..config import get_settings

try:  # pragma: no cover - exercised only when Celery is installed
    from celery import Celery  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - default local-first path
    Celery = None  # type: ignore[assignment,misc]

BEAT_SCHEDULE: dict[str, dict[str, object]] = {
    "change-monitor-hourly": {
        "task": "yojanasetu.change_monitor.run",
        "schedule": 3600.0,
    }
}


class _StubTask:
    """Callable wrapper matching the small subset of the Celery task API we use."""

    def __init__(self, func: Callable[..., Any]) -> None:
        self.func = func
        self.name = f"{func.__module__}.{func.__name__}"

    def __call__(self, *args: Any, **kwargs: Any) -> Any:
        return self.func(*args, **kwargs)

    def delay(self, *args: Any, **kwargs: Any) -> Any:
        return self(*args, **kwargs)


class _StubConf:
    beat_schedule = BEAT_SCHEDULE
    timezone = "UTC"


class _StubCelery:
    """Minimal stand-in used when Celery is not installed."""

    def __init__(self, main: str) -> None:
        self.main = main
        self.conf = _StubConf()

    def task(self, func: Callable[..., Any]) -> _StubTask:
        return _StubTask(func)

    def autodiscover_tasks(self, packages: list[str] | None = None) -> None:
        _ = packages


def create_celery_app() -> Any:
    """Create the Celery app when available, otherwise return the stub."""

    settings = get_settings()
    if Celery is None:
        return _StubCelery("yojanasetu")

    app = Celery(
        "yojanasetu",
        broker=settings.redis_url or "redis://localhost:6379/0",
        backend=settings.redis_url or "redis://localhost:6379/1",
    )
    app.conf.beat_schedule = BEAT_SCHEDULE
    app.conf.timezone = "UTC"
    return app


celery_app = create_celery_app()


@celery_app.task
def run_change_monitor_task() -> dict[str, object]:
    """Placeholder periodic task that returns local configuration only.

    The real run requires a database session and active scheme store; the API
    endpoint ``POST /api/v1/admin/change-monitor/run`` is the local-first path.
    """

    settings = get_settings()
    return {
        "task": "change_monitor",
        "mock_mode": settings.mock_mode,
        "database_uri": settings.database_uri,
        "note": "Invoke POST /api/v1/admin/change-monitor/run to execute with app context.",
    }


__all__ = ["BEAT_SCHEDULE", "celery_app", "create_celery_app", "run_change_monitor_task"]
