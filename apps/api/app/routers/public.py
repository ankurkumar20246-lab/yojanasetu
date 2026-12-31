"""Public read-only scheme API with cache headers and aggregate stats."""

from __future__ import annotations

from collections import Counter

from fastapi import APIRouter, HTTPException, Query, Response

from ..context import ContextDep
from ..rules_engine import freshness_status
from ..schemas import (
    LanguageCode,
    PublicSchemeListResponse,
    PublicStatsResponse,
    SchemeDetailModel,
    SchemeSummary,
)
from ..services.catalog import filter_schemes, find_scheme_by_slug, scheme_detail

router = APIRouter(prefix="/public", tags=["public"])

PUBLIC_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=60"


@router.get("/schemes", response_model=PublicSchemeListResponse)
def public_schemes(
    response: Response,
    context: ContextDep,
    state: str | None = Query(default=None, max_length=3),
    category: str | None = Query(default=None, max_length=40),
    level: str | None = Query(default=None, max_length=16),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    lang: LanguageCode = "en",
) -> PublicSchemeListResponse:
    """Paginated read-only scheme catalog for public consumers."""

    response.headers["Cache-Control"] = PUBLIC_CACHE_CONTROL
    summaries = filter_schemes(
        context.schemes,
        state=state,
        category=category,
        level=level,
        lang=lang,
    )
    total = len(summaries)
    page = summaries[offset : offset + limit]
    validated = [SchemeSummary.model_validate(summary) for summary in page]
    return PublicSchemeListResponse(
        schemes=validated,
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/schemes/{slug}", response_model=SchemeDetailModel)
def public_scheme(
    slug: str,
    response: Response,
    context: ContextDep,
    lang: LanguageCode = "en",
) -> SchemeDetailModel:
    """Return one public localized scheme record."""

    response.headers["Cache-Control"] = PUBLIC_CACHE_CONTROL
    scheme = find_scheme_by_slug(context.schemes, slug)
    if scheme is None:
        raise HTTPException(status_code=404, detail="Scheme not found")
    return SchemeDetailModel.model_validate(scheme_detail(scheme, lang))


@router.get("/stats", response_model=PublicStatsResponse)
def public_stats(response: Response, context: ContextDep) -> PublicStatsResponse:
    """Aggregate-only counts and freshness; never includes citizen data."""

    response.headers["Cache-Control"] = PUBLIC_CACHE_CONTROL
    level_counts: Counter[str] = Counter()
    category_counts: Counter[str] = Counter()
    freshness_counts: Counter[str] = Counter()
    verified_dates: list[str] = []
    needs_verification = 0
    for scheme in context.schemes:
        level = scheme.get("level")
        category = scheme.get("category")
        if isinstance(level, str):
            level_counts[level] += 1
        if isinstance(category, str):
            category_counts[category] += 1
        last_verified = scheme.get("last_verified")
        if isinstance(last_verified, str):
            verified_dates.append(last_verified)
            freshness_counts[freshness_status(last_verified)] += 1
        if scheme.get("needs_verification") is True:
            needs_verification += 1
    return PublicStatsResponse(
        total_schemes=len(context.schemes),
        needs_verification=needs_verification,
        by_level=dict(sorted(level_counts.items())),
        by_category=dict(sorted(category_counts.items())),
        freshness={
            "current": freshness_counts.get("current", 0),
            "due_soon": freshness_counts.get("due_soon", 0),
            "stale": freshness_counts.get("stale", 0),
        },
        latest_verified=max(verified_dates) if verified_dates else None,
        oldest_verified=min(verified_dates) if verified_dates else None,
    )
