"""Health, language, and scheme catalog endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..context import ContextDep
from ..schemas import (
    HealthResponse,
    LanguageCode,
    SchemeDetailModel,
    SchemeListResponse,
    SchemeSummary,
)
from ..services.catalog import (
    filter_schemes,
    find_scheme_by_slug,
    languages_payload,
    scheme_detail,
)

router = APIRouter(tags=["catalog"])


def _db_backend(database_uri: str) -> str:
    """Return a short backend label such as ``sqlite`` or ``postgresql``."""

    scheme = database_uri.split("://", 1)[0]
    return scheme.split("+", 1)[0]


@router.get("/health", response_model=HealthResponse)
def health(context: ContextDep) -> HealthResponse:
    """Report service status without touching any citizen data."""

    settings = context.settings
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        mock_mode=settings.mock_mode,
        db_backend=_db_backend(settings.database_uri),
        schemes_loaded=len(context.schemes),
    )


@router.get("/languages")
def languages() -> dict[str, object]:
    """Return the canonical language registry from ``packages/rules-schema``."""

    return languages_payload()


@router.get("/schemes", response_model=SchemeListResponse)
def list_schemes(
    context: ContextDep,
    state: str | None = Query(default=None, max_length=3),
    category: str | None = Query(default=None, max_length=40),
    level: str | None = Query(default=None, max_length=16),
    q: str | None = Query(default=None, max_length=120),
    lang: LanguageCode = "en",
) -> SchemeListResponse:
    """List scheme summaries filtered by state, category, level, or text query."""

    summaries = filter_schemes(
        context.schemes, state=state, category=category, level=level, q=q, lang=lang
    )
    validated = [SchemeSummary.model_validate(summary) for summary in summaries]
    return SchemeListResponse(schemes=validated, total=len(validated))


@router.get("/schemes/{slug}", response_model=SchemeDetailModel)
def get_scheme(
    slug: str,
    context: ContextDep,
    lang: LanguageCode = "en",
) -> SchemeDetailModel:
    """Return one localized scheme record with clauses, documents, and steps."""

    scheme = find_scheme_by_slug(context.schemes, slug)
    if scheme is None:
        raise HTTPException(status_code=404, detail="Scheme not found")
    return SchemeDetailModel.model_validate(scheme_detail(scheme, lang))
