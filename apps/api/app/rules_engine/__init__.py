"""Deterministic Python rules engine for YojanaSetu.

The public surface mirrors ``@yojanasetu/rules-engine`` so Python and TypeScript
produce identical evaluation results.
"""

from .evaluator import (
    SECONDARY_FIELDS,
    ClauseState,
    EvaluationResult,
    EvaluationSummary,
    RuleExpressionError,
    evaluate_all,
    evaluate_clause,
    evaluate_json_logic,
    evaluate_scheme,
    is_missing_value,
)
from .loader import (
    DUE_SOON_AFTER_DAYS,
    MAX_FRESHNESS_DAYS,
    SchemeLoadError,
    days_since_verified,
    freshness_report,
    freshness_status,
    is_stale,
    load_scheme_file,
    load_schemes,
    parse_scheme_yaml,
    stale_schemes,
)

__all__ = [
    "ClauseState",
    "DUE_SOON_AFTER_DAYS",
    "EvaluationResult",
    "EvaluationSummary",
    "MAX_FRESHNESS_DAYS",
    "RuleExpressionError",
    "SECONDARY_FIELDS",
    "SchemeLoadError",
    "days_since_verified",
    "evaluate_all",
    "evaluate_clause",
    "evaluate_json_logic",
    "evaluate_scheme",
    "freshness_report",
    "freshness_status",
    "is_missing_value",
    "is_stale",
    "load_scheme_file",
    "load_schemes",
    "parse_scheme_yaml",
    "stale_schemes",
]
