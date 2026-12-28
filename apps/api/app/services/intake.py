"""Intake planning: highest-impact missing field, progress, and question.

Scoring is deterministic and explainable:

* Evaluate every scheme with the partial profile.
* Ignore schemes already decided as ``NOT_ELIGIBLE`` (missing data cannot
  change that outcome).
* Each missing primary field in a ``NEED_MORE_INFO`` result scores 2; each
  missing readiness/secondary field (``has_bank_account``, ``is_dbt_enabled``,
  ``district``) scores 1 because answering it alone rarely completes a match.
  Missing fields in ``LIKELY`` results score 1.
* Highest score wins; ties break by a fixed field priority order.

Completion percentage is the share of scheme-referenced profile fields that
have a non-missing answer in the partial profile.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import TypedDict

from ..rules_engine import SECONDARY_FIELDS, evaluate_all, is_missing_value
from .intake_questions import QUESTION_TEXT, IntakeQuestionDict, build_question

FIELD_PRIORITY: tuple[str, ...] = (
    "age",
    "state",
    "gender",
    "occupation",
    "annual_income_inr",
    "annual_income_range",
    "ration_card_type",
    "area_type",
    "family_size",
    "district",
    "is_student",
    "education_level",
    "land_holding_hectares",
    "has_bank_account",
    "is_dbt_enabled",
    "marital_status",
    "relationship_to_head",
    "social_category",
    "has_disability",
    "disability_percentage",
)
_PRIORITY_INDEX = {field: index for index, field in enumerate(FIELD_PRIORITY)}


class IntakePlan(TypedDict):
    question: IntakeQuestionDict | None
    missing_fields: list[str]
    progress_percent: int


def _priority(field: str) -> int:
    return _PRIORITY_INDEX.get(field, len(FIELD_PRIORITY))


def _is_answered(profile: Mapping[str, object], field: str) -> bool:
    return field in profile and not is_missing_value(profile.get(field))


def relevant_fields(schemes: Sequence[Mapping[str, object]]) -> tuple[str, ...]:
    """Return profile fields referenced by scheme rule clauses in priority order."""

    fields: set[str] = set()
    for scheme in schemes:
        clauses = scheme.get("rule_clauses")
        if not isinstance(clauses, list):
            continue
        for clause in clauses:
            if isinstance(clause, Mapping):
                raw_field = clause.get("field")
                if isinstance(raw_field, str) and raw_field in QUESTION_TEXT:
                    fields.add(raw_field)
    return tuple(sorted(fields, key=lambda field: (_priority(field), field)))


def intake_progress(
    profile: Mapping[str, object], schemes: Sequence[Mapping[str, object]]
) -> int:
    """Return intake completion percentage (0-100) for scheme-referenced fields."""

    fields = relevant_fields(schemes)
    if not fields:
        return 0
    answered = sum(1 for field in fields if _is_answered(profile, field))
    return (answered * 100 + len(fields) // 2) // len(fields)


def build_intake_plan(
    profile: Mapping[str, object],
    schemes: Sequence[Mapping[str, object]],
    lang: str = "en",
) -> IntakePlan:
    """Return the next localized question, missing fields, and progress."""

    scheme_list = list(schemes)
    summary = evaluate_all(profile, scheme_list, lang)
    scores: dict[str, int] = {}
    missing: set[str] = set()
    for result in summary["results"]:
        status = result["status"]
        if status == "NOT_ELIGIBLE":
            continue
        missing.update(result["missing_fields"])
        base_weight = 2 if status == "NEED_MORE_INFO" else 1
        for field in result["missing_fields"]:
            if field not in QUESTION_TEXT:
                continue
            weight = 1 if field in SECONDARY_FIELDS else base_weight
            scores[field] = scores.get(field, 0) + weight

    question: IntakeQuestionDict | None = None
    if scores:
        chosen = min(scores, key=lambda field: (-scores[field], _priority(field), field))
        question = build_question(chosen, lang)

    return {
        "question": question,
        "missing_fields": sorted(missing),
        "progress_percent": intake_progress(profile, scheme_list),
    }


__all__ = [
    "FIELD_PRIORITY",
    "IntakePlan",
    "build_intake_plan",
    "intake_progress",
    "relevant_fields",
]
