"""Tri-state, zero-coercion clause evaluator and deterministic result builder.

Expression semantics live in :mod:`app.rules_engine.json_logic`; this module
turns atomic clauses into ``PASS`` / ``FAIL`` / ``MISSING`` and resolves the
final status, confidence, reasons, missing fields, and batch summary.

Status precedence (ADR-007):
* Any ``FAIL`` -> ``NOT_ELIGIBLE``, even when other clauses are ``MISSING``.
* Else all ``PASS`` -> ``ELIGIBLE`` with confidence ``1.0``.
* Else (zero failures, at least one missing clause): ``LIKELY`` when at least
  70% passed and every missing field is a secondary/readiness field
  (``has_bank_account``, ``is_dbt_enabled``, ``district``); otherwise
  ``NEED_MORE_INFO``. Confidence is passed/total rounded half-up to 2 decimals.
* ``needs_verification`` is copied metadata and never changes status.
"""

from __future__ import annotations

from collections.abc import Mapping
from enum import StrEnum
from typing import TypedDict

from .json_logic import (
    RuleExpressionError,
    evaluate_json_logic,
    is_json_number,
    is_missing_value,
)

__all__ = [
    "ACTIVE_STATUSES",
    "ClauseState",
    "EvaluationResult",
    "EvaluationSummary",
    "RuleExpressionError",
    "SECONDARY_FIELDS",
    "STATUS_ORDER",
    "evaluate_all",
    "evaluate_clause",
    "evaluate_json_logic",
    "evaluate_scheme",
    "is_missing_value",
]


class ClauseState(StrEnum):
    """Possible outcomes of one atomic rule clause."""

    PASS = "PASS"
    FAIL = "FAIL"
    MISSING = "MISSING"


class EvaluationResult(TypedDict):
    """Shared evaluation contract emitted by both rules engines."""

    scheme_id: str
    slug: str
    status: str
    confidence: float
    reasons_passed: list[str]
    reasons_failed: list[str]
    missing_fields: list[str]
    estimated_annual_benefit_inr: int | float | None
    mutually_exclusive_conflicts: list[str]
    source_url: str
    last_verified: str
    needs_verification: bool


class EvaluationSummary(TypedDict):
    """Batch evaluation output."""

    results: list[EvaluationResult]
    total_estimated_annual_benefit_inr: int | float


SECONDARY_FIELDS = frozenset({"has_bank_account", "is_dbt_enabled", "district"})
STATUS_ORDER = {
    "ELIGIBLE": 0,
    "LIKELY": 1,
    "NEED_MORE_INFO": 2,
    "NOT_ELIGIBLE": 3,
}
ACTIVE_STATUSES = frozenset({"ELIGIBLE", "LIKELY"})


def evaluate_clause(
    profile: Mapping[str, object], clause: Mapping[str, object]
) -> ClauseState:
    """Evaluate one atomic rule clause into PASS, FAIL, or MISSING."""

    field = clause.get("field")
    if not isinstance(field, str):
        raise RuleExpressionError("Rule clause is missing a string 'field'")
    if field not in profile or is_missing_value(profile[field]):
        return ClauseState.MISSING

    condition = clause.get("condition")
    if not isinstance(condition, Mapping):
        raise RuleExpressionError("Rule clause is missing a condition object")
    value = evaluate_json_logic(condition, profile)
    if value is None:
        return ClauseState.MISSING
    return ClauseState.PASS if value else ClauseState.FAIL


def _reason(clause: Mapping[str, object], outcome: str, lang: str) -> str:
    if lang == "hi":
        hi_value = clause.get(f"{outcome}_reason_hi")
        if isinstance(hi_value, str) and hi_value:
            return hi_value
    en_value = clause.get(f"{outcome}_reason_en")
    if not isinstance(en_value, str) or not en_value:
        raise RuleExpressionError(f"Rule clause lacks an English {outcome} reason")
    return en_value


def _round_ratio(passed: int, total: int) -> float:
    """Round passed/total to 2 decimals with half-up, using integer math."""

    if total <= 0:
        raise RuleExpressionError("Scheme must contain at least one rule clause")
    hundredths = (passed * 200 + total) // (2 * total)
    return hundredths / 100.0


def _require_string(mapping: Mapping[str, object], key: str) -> str:
    value = mapping.get(key)
    if not isinstance(value, str):
        raise RuleExpressionError(f"Scheme field '{key}' must be a string")
    return value


def evaluate_scheme(
    profile: Mapping[str, object],
    scheme: Mapping[str, object],
    lang: str = "en",
) -> EvaluationResult:
    """Evaluate one scheme and return a schema-valid result object."""

    raw_clauses = scheme.get("rule_clauses")
    if not isinstance(raw_clauses, list) or not raw_clauses:
        raise RuleExpressionError("Scheme must contain at least one rule clause")

    reasons_passed: list[str] = []
    reasons_failed: list[str] = []
    missing_fields: set[str] = set()
    passed_count = 0
    failed_count = 0
    missing_count = 0

    for raw_clause in raw_clauses:
        if not isinstance(raw_clause, Mapping):
            raise RuleExpressionError("Each rule clause must be an object")
        field = raw_clause.get("field")
        if not isinstance(field, str):
            raise RuleExpressionError("Rule clause field must be a string")
        state = evaluate_clause(profile, raw_clause)
        if state is ClauseState.PASS:
            passed_count += 1
            reasons_passed.append(_reason(raw_clause, "pass", lang))
        elif state is ClauseState.FAIL:
            failed_count += 1
            reasons_failed.append(_reason(raw_clause, "fail", lang))
        else:
            missing_count += 1
            missing_fields.add(field)

    total = len(raw_clauses)
    ordered_missing = sorted(missing_fields)
    confidence = _round_ratio(passed_count, total)

    if failed_count > 0:
        status = "NOT_ELIGIBLE"
    elif missing_count == 0:
        status = "ELIGIBLE"
        confidence = 1.0
    elif (
        passed_count * 10 >= 7 * total
        and bool(ordered_missing)
        and all(field in SECONDARY_FIELDS for field in ordered_missing)
    ):
        status = "LIKELY"
    else:
        status = "NEED_MORE_INFO"

    benefit = scheme.get("estimated_annual_benefit_inr")
    if benefit is not None and not is_json_number(benefit):
        raise RuleExpressionError("estimated_annual_benefit_inr must be a number or null")
    needs_verification = scheme.get("needs_verification")
    if not isinstance(needs_verification, bool):
        raise RuleExpressionError("needs_verification must be a boolean")

    return {
        "scheme_id": _require_string(scheme, "id"),
        "slug": _require_string(scheme, "slug"),
        "status": status,
        "confidence": confidence,
        "reasons_passed": reasons_passed,
        "reasons_failed": reasons_failed,
        "missing_fields": ordered_missing,
        "estimated_annual_benefit_inr": benefit,
        "mutually_exclusive_conflicts": [],
        "source_url": _require_string(scheme, "source_url"),
        "last_verified": _require_string(scheme, "last_verified"),
        "needs_verification": needs_verification,
    }


def evaluate_all(
    profile: Mapping[str, object],
    schemes: list[Mapping[str, object]] | tuple[Mapping[str, object], ...],
    lang: str = "en",
) -> EvaluationSummary:
    """Evaluate all schemes, annotate conflicts, sort, and total benefits.

    A conflict is flagged symmetrically when two active (``ELIGIBLE`` or
    ``LIKELY``) schemes reference each other through ``mutually_exclusive_with``
    (a declaration by either side is sufficient). For the benefit total, every
    connected conflict group contributes only its single largest non-null
    annual benefit so mutually exclusive schemes are never double-counted.
    Results sort by status priority then ``scheme_id``.
    """

    scheme_list = list(schemes)
    scheme_by_id: dict[str, Mapping[str, object]] = {}
    for scheme in scheme_list:
        scheme_id = _require_string(scheme, "id")
        if scheme_id in scheme_by_id:
            raise RuleExpressionError(f"Duplicate scheme id: {scheme_id}")
        scheme_by_id[scheme_id] = scheme

    results = [evaluate_scheme(profile, scheme, lang) for scheme in scheme_list]
    result_by_id = {result["scheme_id"]: result for result in results}
    active_ids = {
        scheme_id
        for scheme_id, result in result_by_id.items()
        if result["status"] in ACTIVE_STATUSES
    }

    adjacency: dict[str, set[str]] = {scheme_id: set() for scheme_id in active_ids}
    for scheme_id in active_ids:
        exclusive = scheme_by_id[scheme_id].get("mutually_exclusive_with")
        if not isinstance(exclusive, list):
            raise RuleExpressionError("mutually_exclusive_with must be a list")
        for other in exclusive:
            if not isinstance(other, str):
                raise RuleExpressionError("mutually_exclusive_with entries must be strings")
            if other != scheme_id and other in active_ids:
                adjacency[scheme_id].add(other)
                adjacency[other].add(scheme_id)

    for scheme_id, result in result_by_id.items():
        result["mutually_exclusive_conflicts"] = sorted(adjacency.get(scheme_id, set()))

    visited: set[str] = set()
    total_benefit: int | float = 0
    for scheme_id in sorted(active_ids):
        if scheme_id in visited:
            continue
        stack = [scheme_id]
        component: list[str] = []
        while stack:
            current = stack.pop()
            if current in visited:
                continue
            visited.add(current)
            component.append(current)
            stack.extend(adjacency[current] - visited)
        benefits: list[int | float] = []
        for current in component:
            benefit = result_by_id[current]["estimated_annual_benefit_inr"]
            if benefit is not None:
                benefits.append(benefit)
        if benefits:
            total_benefit += max(benefits)

    ordered_results = sorted(
        results, key=lambda result: (STATUS_ORDER[result["status"]], result["scheme_id"])
    )
    return {
        "results": ordered_results,
        "total_estimated_annual_benefit_inr": total_benefit,
    }
