"""Shared fixtures for Phase 2 API integration tests.

Every test gets a fresh temporary SQLite database and an application instance
in ``MOCK_MODE``. No fixture touches the repository database file or network.
"""

from __future__ import annotations

import itertools
import sys
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


def make_settings(db_path: Path, **overrides: object) -> Settings:
    """Build isolated test settings that ignore any developer ``.env`` values."""

    values: dict[str, object] = {
        "app_name": "YojanaSetu",
        "env": "test",
        "mock_mode": True,
        "use_sqlite": True,
        "database_url": f"sqlite:///{db_path.as_posix()}",
        "redis_url": "",
        "cors_origins": ["http://localhost:5173", "http://127.0.0.1:5173"],
        "rate_limit_per_minute": 10_000,
        "bhashini_user_id": "",
        "bhashini_api_key": "",
        "llm_provider": "mock",
        "llm_api_key": "",
        "llm_base_url": "",
        "llm_model": "",
        "sentry_dsn": "",
    }
    values.update(overrides)
    return Settings.model_validate(values)


@pytest.fixture
def settings_factory(tmp_path: Path) -> Callable[..., Settings]:
    """Return a factory producing unique per-call SQLite settings."""

    counter = itertools.count(1)

    def factory(**overrides: object) -> Settings:
        db_path = tmp_path / f"yojanasetu-test-{next(counter)}.db"
        return make_settings(db_path, **overrides)

    return factory


@pytest.fixture
def app_factory(settings_factory: Callable[..., Settings]) -> Iterator[Callable[..., FastAPI]]:
    """Return a factory for isolated app instances and dispose their engines."""

    created: list[FastAPI] = []

    def factory(*, settings: Settings | None = None, **overrides: object) -> FastAPI:
        application = create_app(settings=settings or settings_factory(), **overrides)
        created.append(application)
        return application

    yield factory
    for application in created:
        context = application.state.context
        context.engine.dispose()


@pytest.fixture
def app(app_factory: Callable[..., FastAPI]) -> FastAPI:
    """A default mock-mode application backed by a temporary SQLite file."""

    return app_factory()


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    """A context-managed test client running the application lifespan."""

    with TestClient(app) as test_client:
        yield test_client
