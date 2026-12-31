"""Deterministic evaluation, assistive intake extraction, and explanations."""

from __future__ import annotations

from collections.abc import Mapping

from fastapi import APIRouter
from pydantic import ValidationError

from ..adapters.llm_base import (
    ExtractionResult,
    LLMAdapterError,
    build_fallback_explanation,
    degraded_follow_up,
    sanitize_extracted_fields,
)
from ..context import AppContext, ContextDep
from ..db import session_scope
from ..rules_engine import evaluate_all
from ..schemas import (
    EvaluateRequest,
    EvaluateResponse,
    EvaluationResultModel,
    ExplainRequest,
    ExplainResponse,
    IntakeExtractRequest,
    IntakeExtractResponse,
    ProfileModel,
    ScalarValue,
)
from ..services.analytics import record_evaluation_metrics
from ..services.catalog import find_scheme_by_id, localized_title
from ..services.intake import build_intake_plan
from ..services.privacy import redact_pii

router = APIRouter(tags=["eligibility"])


@router.post("/evaluate", response_model=EvaluateResponse)
def evaluate(payload: EvaluateRequest, context: ContextDep) -> EvaluateResponse:
    """Run the deterministic rules engine and record aggregate-only counters."""

    profile = payload.profile.model_dump(exclude_none=True)
    summary = evaluate_all(profile, list(context.schemes), payload.lang)
    with session_scope(context.session_factory) as session:
        record_evaluation_metrics(session, summary["results"])
    results = [EvaluationResultModel.model_validate(item) for item in summary["results"]]
    return EvaluateResponse(
        results=results,
        total_estimated_annual_benefit_inr=summary["total_estimated_annual_benefit_inr"],
    )


def _run_extraction(
    context: AppContext,
    text: str,
    base_profile: dict[str, object],
    lang: str,
) -> ExtractionResult:
    """Call the configured adapter and degrade cleanly on transport failures."""

    try:
        return context.llm_adapter.extract_profile_fields(
            redact_pii(text), dict(base_profile), lang
        )
    except LLMAdapterError:
        return ExtractionResult(
            extracted_fields={},
            degraded=True,
            follow_up_question=degraded_follow_up(lang),
        )


def _merge_profile(
    base_profile: Mapping[str, object], candidate: Mapping[str, object]
) -> tuple[dict[str, object], dict[str, ScalarValue]]:
    """Validate candidate fields strictly and merge only accepted values."""

    sanitized = sanitize_extracted_fields(candidate)
    merged: dict[str, object] = dict(base_profile)
    accepted: dict[str, ScalarValue] = {}
    for key, value in sanitized.fields.items():
        try:
            validated = ProfileModel.model_validate({**merged, key: value})
        except ValidationError:
            continue
        merged = validated.model_dump(exclude_none=True)
        accepted[key] = value
    return merged, accepted


@router.post("/intake/extract", response_model=IntakeExtractResponse)
def extract_intake(payload: IntakeExtractRequest, context: ContextDep) -> IntakeExtractResponse:
    """Extract non-PII profile fields from free text and pick the next question."""

    base_profile = payload.current_profile.model_dump(exclude_none=True)
    extraction = _run_extraction(context, payload.text, base_profile, payload.lang)
    merged, accepted = _merge_profile(base_profile, extraction.extracted_fields)
    plan = build_intake_plan(merged, context.schemes, payload.lang)

    degraded = extraction.degraded
    follow_up = extraction.follow_up_question if degraded else None
    if degraded and not follow_up:
        follow_up = degraded_follow_up(payload.lang)

    merged_values: dict[str, ScalarValue] = {
        key: value
        for key, value in merged.items()
        if isinstance(value, (str, int, float, bool))
    }
    return IntakeExtractResponse(
        extracted_fields=accepted,
        merged_profile=merged_values,
        next_question=plan["question"],
        missing_fields=plan["missing_fields"],
        progress_percent=plan["progress_percent"],
        degraded=degraded,
        follow_up_question=follow_up,
    )


@router.post("/explain", response_model=ExplainResponse)
def explain(payload: ExplainRequest, context: ContextDep) -> ExplainResponse:
    """Explain an already-decided result using only its deterministic reasons."""

    result = payload.evaluation_result
    result_dict = result.model_dump()
    scheme = find_scheme_by_id(context.schemes, result.scheme_id)
    title = localized_title(scheme, payload.lang, fallback=result.scheme_id)
    fallback = build_fallback_explanation(result_dict, title, payload.lang)
    try:
        explained = context.llm_adapter.explain_result(result_dict, title, payload.lang)
    except LLMAdapterError:
        return ExplainResponse(
            scheme_id=result.scheme_id,
            scheme_title=title,
            status=result.status,
            explanation=fallback,
            degraded=True,
        )
    text = explained.explanation.strip()
    if not text:
        return ExplainResponse(
            scheme_id=result.scheme_id,
            scheme_title=title,
            status=result.status,
            explanation=fallback,
            degraded=True,
        )
    return ExplainResponse(
        scheme_id=result.scheme_id,
        scheme_title=title,
        status=result.status,
        explanation=text,
        degraded=explained.degraded,
    )
