"""Typed application context stored on ``app.state`` and shared by routers."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker

from .adapters.bhashini import BhashiniAdapter
from .adapters.llm_base import LLMAdapter
from .config import Settings
from .middleware import RateLimiter
from .services.change_monitor import SourceFetcher

SessionFactory = sessionmaker[Session]


@dataclass
class AppContext:
    """Runtime collaborators created once per application instance.

    ``schemes`` is intentionally mutable through the admin rule service so an
    approved version or rollback takes effect without restarting the API.
    """

    settings: Settings
    schemes: tuple[dict[str, object], ...]
    engine: Engine
    session_factory: SessionFactory
    bhashini_adapter: BhashiniAdapter
    llm_adapter: LLMAdapter
    rate_limiter: RateLimiter
    source_fetcher: SourceFetcher
    rules_dir: Path | None = None
    scheme_yaml: dict[str, str] = field(default_factory=dict)


def get_context(request: Request) -> AppContext:
    """Return the application context attached by :func:`app.main.create_app`."""

    context = getattr(request.app.state, "context", None)
    if not isinstance(context, AppContext):
        raise RuntimeError("Application context is not initialised")
    return context


ContextDep = Annotated[AppContext, Depends(get_context)]

__all__ = ["AppContext", "ContextDep", "SessionFactory", "get_context"]
