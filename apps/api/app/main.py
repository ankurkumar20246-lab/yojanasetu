"""FastAPI application factory for the optional YojanaSetu backend.

The backend is local-first: SQLite, mock adapters, and deterministic rules by
default. Eligibility is always computed by :mod:`app.rules_engine`; adapters
only propose profile fields or explain an already-decided result.
"""

from __future__ import annotations

from collections.abc import AsyncIterator, Mapping, Sequence
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .adapters.bhashini import BhashiniAdapter, get_bhashini_adapter
from .adapters.llm import get_llm_adapter
from .adapters.llm_base import LLMAdapter
from .config import Settings, get_settings
from .context import AppContext
from .db import (
    build_engine,
    create_session_factory,
    initialize_database,
    seed_help_centers,
    session_scope,
)
from .middleware import (
    InMemorySlidingWindowRateLimiter,
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
)
from .routers import admin, bot, catalog, community, eligibility, public, qa, voice
from .rules_engine import load_schemes
from .services.admin_rules import active_scheme_sequence, load_source_yaml_texts
from .services.change_monitor import SourceFetcher, get_source_fetcher

API_PREFIX = "/api/v1"
APP_VERSION = "0.1.0"


def _init_sentry(settings: Settings) -> None:
    """Initialise optional error reporting without PII, only when configured."""

    if not settings.sentry_dsn.strip():
        return
    try:
        import sentry_sdk
    except ImportError:
        return
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.env,
        traces_sample_rate=0.0,
        send_default_pii=False,
    )


def create_app(
    settings: Settings | None = None,
    schemes: Sequence[Mapping[str, object]] | None = None,
    bhashini_adapter: BhashiniAdapter | None = None,
    llm_adapter: LLMAdapter | None = None,
    source_fetcher: SourceFetcher | None = None,
    rules_dir: Path | None = None,
) -> FastAPI:
    """Create a configured application instance.

    Tests pass isolated ``settings`` (temporary SQLite URL), loaded schemes, and
    adapter doubles. Production-style callers omit every argument.
    """

    resolved_settings = settings or get_settings()
    raw_schemes = schemes if schemes is not None else load_schemes()
    resolved_schemes = tuple(active_scheme_sequence(raw_schemes))
    resolved_bhashini = bhashini_adapter or get_bhashini_adapter(resolved_settings)
    resolved_llm = llm_adapter or get_llm_adapter(resolved_settings)
    resolved_fetcher = source_fetcher or get_source_fetcher(resolved_settings.mock_mode)
    resolved_rules_dir = rules_dir
    if resolved_rules_dir is None and resolved_settings.admin_rules_dir.strip():
        resolved_rules_dir = Path(resolved_settings.admin_rules_dir.strip())

    _init_sentry(resolved_settings)

    engine = build_engine(resolved_settings.database_uri)
    initialize_database(engine)
    session_factory = create_session_factory(engine)
    with session_scope(session_factory) as session:
        seed_help_centers(session)

    rate_limiter = InMemorySlidingWindowRateLimiter(
        limit=resolved_settings.rate_limit_per_minute
    )
    context = AppContext(
        settings=resolved_settings,
        schemes=resolved_schemes,
        engine=engine,
        session_factory=session_factory,
        bhashini_adapter=resolved_bhashini,
        llm_adapter=resolved_llm,
        rate_limiter=rate_limiter,
        source_fetcher=resolved_fetcher,
        rules_dir=resolved_rules_dir,
        scheme_yaml=load_source_yaml_texts(resolved_schemes),
    )

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        try:
            yield
        finally:
            engine.dispose()

    app = FastAPI(
        title=resolved_settings.app_name,
        version=APP_VERSION,
        description=(
            "Optional local-first backend for YojanaSetu. Eligibility is computed only by the "
            "deterministic rules engine. No citizen profiles or identifying numbers are stored."
        ),
        lifespan=lifespan,
    )
    app.state.context = context

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        _: Request, exc: RequestValidationError
    ) -> JSONResponse:
        # Never echo rejected input values: a 422 for a PII key must not repeat
        # the identifier back in the response body or in any error report.
        errors = [
            {
                "loc": [str(part) for part in error.get("loc", ())],
                "msg": str(error.get("msg", "Invalid value")),
                "type": str(error.get("type", "value_error")),
            }
            for error in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": errors})

    # Starlette applies the last-added middleware outermost:
    # CORS -> security headers -> rate limit -> exception handling -> routes.
    app.add_middleware(RateLimitMiddleware, limiter=rate_limiter)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(resolved_settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Admin-Token"],
        expose_headers=["Retry-After", "Cache-Control"],
    )

    app.include_router(catalog.router, prefix=API_PREFIX)
    app.include_router(eligibility.router, prefix=API_PREFIX)
    app.include_router(voice.router, prefix=API_PREFIX)
    app.include_router(community.router, prefix=API_PREFIX)
    app.include_router(qa.router, prefix=API_PREFIX)
    app.include_router(public.router, prefix=API_PREFIX)
    app.include_router(bot.router, prefix=API_PREFIX)
    app.include_router(admin.router, prefix=API_PREFIX)
    return app


__all__ = ["API_PREFIX", "create_app"]
