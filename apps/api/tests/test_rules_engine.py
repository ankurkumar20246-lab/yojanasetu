"""Phase 1 tests for the deterministic YojanaSetu rules engine."""

from __future__ import annotations

import json
import sys
from datetime import date, timedelta
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

API_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = API_ROOT.parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.rules_engine import (  # noqa: E402
    SECONDARY_FIELDS,
    ClauseState,
    evaluate_all,
    evaluate_clause,
    evaluate_json_logic,
    evaluate_scheme,
    freshness_status,
    is_stale,
    load_schemes,
    stale_schemes,
)
from app.rules_engine.metrics import (  # noqa: E402
    collect_outcomes,
    compute_accuracy,
    format_accuracy_report,
)

SCHEMA_DIR = REPO_ROOT / "packages" / "rules-schema"
EXPECTED_SCHEME_IDS = [
    "e-shram-pmsym",
    "nsap-indira-gandhi-widow",
    "pm-fasal-bima",
    "pm-jan-dhan",
    "pm-jay",
    "pm-kisan",
    "pm-mudra",
    "pm-svanidhi",
    "pm-ujjwala",
    "pmay-gramin",
    "up-cm-abhyudaya",
    "up-divyangjan-pension",
    "up-kanya-sumangala",
    "up-kisan-uday",
    "up-matritva-shishu-balika",
    "up-post-matric-scholarship",
    "up-pre-matric-scholarship",
    "up-vishwakarma-shram-samman",
    "up-vriddhavastha-pension",
    "up-widow-pension",
]
REFERENCE_DATE = date(2026, 12, 28)


def load_schema(name: str) -> dict[str, object]:
    with (SCHEMA_DIR / name).open(encoding="utf-8") as handle:
        data = json.load(handle)
    assert isinstance(data, dict)
    return data


def validation_errors(schema: dict[str, object], instance: object) -> list[str]:
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    return [
        f"{list(error.absolute_path) or '<root>'}: {error.message}"
        for error in validator.iter_errors(instance)
    ]


def make_clause(
    clause_id: str,
    field: str,
    condition: dict[str, object],
    *,
    pass_en: str | None = None,
    fail_en: str | None = None,
    pass_hi: str | None = None,
    fail_hi: str | None = None,
) -> dict[str, object]:
    return {
        "id": clause_id,
        "field": field,
        "condition": condition,
        "pass_reason_en": pass_en or f"pass:{clause_id}",
        "fail_reason_en": fail_en or f"fail:{clause_id}",
        "pass_reason_hi": pass_hi or f"उत्तीर्ण:{clause_id}",
        "fail_reason_hi": fail_hi or f"अनुत्तीर्ण:{clause_id}",
    }


def make_scheme(
    scheme_id: str,
    clauses: list[dict[str, object]],
    *,
    benefit: int | float | None = None,
    exclusive: list[str] | None = None,
    needs_verification: bool = True,
) -> dict[str, object]:
    return {
        "id": scheme_id,
        "slug": scheme_id,
        "rule_clauses": clauses,
        "estimated_annual_benefit_inr": benefit,
        "mutually_exclusive_with": exclusive or [],
        "source_url": "https://example.invalid/synthetic",
        "last_verified": "2026-12-28",
        "needs_verification": needs_verification,
    }


def test_all_twenty_schemes_validate_and_are_fresh() -> None:
    scheme_schema = load_schema("scheme.schema.json")
    profile_schema = load_schema("profile.schema.json")
    schemes = load_schemes()

    assert [scheme["id"] for scheme in schemes] == EXPECTED_SCHEME_IDS
    total_cases = 0
    for scheme in schemes:
        assert validation_errors(scheme_schema, scheme) == []
        assert scheme["needs_verification"] is True
        last_verified = scheme["last_verified"]
        assert isinstance(last_verified, str)
        assert freshness_status(last_verified, REFERENCE_DATE) == "current"
        assert not is_stale(scheme, REFERENCE_DATE)

        test_cases = scheme["test_cases"]
        assert isinstance(test_cases, list) and len(test_cases) >= 5
        total_cases += len(test_cases)
        for test_case in test_cases:
            assert isinstance(test_case, dict)
            errors = validation_errors(profile_schema, test_case["profile"])
            assert errors == [], f"{scheme['id']} / {test_case['name']}: {errors}"

    assert len(schemes) == 20
    assert total_cases >= 100
    assert stale_schemes(schemes, REFERENCE_DATE) == []


def test_every_seed_test_case_matches_expected_status_and_result_schema() -> None:
    result_schema = load_schema("evaluation-result.schema.json")
    schemes = load_schemes()
    checked = 0

    for scheme in schemes:
        test_cases = scheme["test_cases"]
        assert isinstance(test_cases, list)
        for test_case in test_cases:
            assert isinstance(test_case, dict)
            profile = test_case["profile"]
            assert isinstance(profile, dict)
            result = evaluate_scheme(profile, scheme, "en")
            assert validation_errors(result_schema, result) == []
            assert result["status"] == test_case["expected_status"], (
                f"{scheme['id']} / {test_case['name']}: "
                f"expected {test_case['expected_status']}, got {result['status']}"
            )
            if "expected_missing_fields" in test_case:
                expected = sorted(test_case["expected_missing_fields"])
                assert result["missing_fields"] == expected
            checked += 1

    assert checked >= 100


def test_accuracy_metrics_are_perfect_across_all_seed_test_profiles() -> None:
    schemes = load_schemes()
    outcomes = collect_outcomes(schemes)
    report = compute_accuracy(outcomes)

    assert report.total == 147
    assert report.exact_matches == report.total
    assert report.status_matches == report.total
    assert report.exact_match_accuracy == 1.0
    assert report.status_accuracy == 1.0
    for status in ("ELIGIBLE", "LIKELY", "NEED_MORE_INFO", "NOT_ELIGIBLE"):
        metric = report.per_status[status]
        assert metric.support > 0, f"No seeded cases for {status}"
        assert metric.true_positives == metric.support
        assert metric.precision == 1.0
        assert metric.recall == 1.0

    rendered = format_accuracy_report(report)
    assert "Exact-match accuracy: 147/147 (100.00%)" in rendered
    assert "NEED_MORE_INFO" in rendered


def test_freshness_boundaries_due_soon_and_stale() -> None:
    last_verified = "2026-01-01"
    start = date(2026, 1, 1)

    assert freshness_status(last_verified, start + timedelta(days=150)) == "current"
    assert freshness_status(last_verified, start + timedelta(days=151)) == "due_soon"
    assert freshness_status(last_verified, start + timedelta(days=180)) == "due_soon"
    assert freshness_status(last_verified, start + timedelta(days=181)) == "stale"
    scheme = {"id": "x", "last_verified": last_verified}
    assert is_stale(scheme, start + timedelta(days=180)) is False
    assert is_stale(scheme, start + timedelta(days=181)) is True
    assert stale_schemes([scheme], start + timedelta(days=181)) == ["x"]


def test_null_missing_numeric_comparison_has_no_zero_or_false_coercion() -> None:
    less_than_two = {"<": [{"var": "age"}, 2]}

    assert evaluate_json_logic(less_than_two, {"age": None}) is None
    assert evaluate_json_logic(less_than_two, {}) is None
    assert evaluate_json_logic(less_than_two, {"age": "unknown"}) is None
    assert evaluate_json_logic(less_than_two, {"age": "UNKNOWN"}) is None
    assert evaluate_json_logic(less_than_two, {"age": 0}) is True
    assert evaluate_json_logic(less_than_two, {"age": 2}) is False
    assert evaluate_json_logic({"==": [1, "1"]}, {}) is False
    assert evaluate_json_logic({"==": [1, True]}, {}) is False
    assert evaluate_json_logic({"!=": [1, "1"]}, {}) is True
    assert evaluate_json_logic({"<": ["1", 2]}, {}) is False
    assert evaluate_json_logic({"==": [{"var": "x"}, None]}, {"x": None}) is None
    assert evaluate_json_logic({"in": [{"var": "state"}, ["UP", "MH"]]}, {"state": "UP"}) is True

    # Strong Kleene three-valued logic.
    assert evaluate_json_logic({"and": [False, less_than_two]}, {"age": None}) is False
    assert evaluate_json_logic({"and": [True, less_than_two]}, {"age": None}) is None
    assert evaluate_json_logic({"or": [True, less_than_two]}, {"age": None}) is True
    assert evaluate_json_logic({"or": [False, less_than_two]}, {"age": None}) is None
    assert evaluate_json_logic({"!": less_than_two}, {"age": None}) is None
    assert evaluate_json_logic({"!": {"<=": [{"var": "age"}, 2]}}, {"age": 1}) is False

    age_clause = make_clause("age_18", "age", {">=": [{"var": "age"}, 18]})
    assert evaluate_clause({"age": None}, age_clause) is ClauseState.MISSING
    assert evaluate_clause({}, age_clause) is ClauseState.MISSING
    assert evaluate_clause({"age": "UNKNOWN"}, age_clause) is ClauseState.MISSING
    assert evaluate_clause({"age": 18}, age_clause) is ClauseState.PASS
    assert evaluate_clause({"age": 17}, age_clause) is ClauseState.FAIL


def test_not_eligible_beats_missing_when_one_clause_fails() -> None:
    result_schema = load_schema("evaluation-result.schema.json")
    scheme = make_scheme(
        "one-fail-one-missing",
        [
            make_clause("age_18", "age", {">=": [{"var": "age"}, 18]}),
            make_clause(
                "occupation_farmer",
                "occupation",
                {"==": [{"var": "occupation"}, "farmer"]},
            ),
        ],
    )
    result = evaluate_scheme({"age": None, "occupation": "student"}, scheme)

    assert result["status"] == "NOT_ELIGIBLE"
    assert result["confidence"] == 0.0
    assert result["reasons_passed"] == []
    assert result["reasons_failed"] == ["fail:occupation_farmer"]
    assert result["missing_fields"] == ["age"]
    assert validation_errors(result_schema, result) == []


def test_hindi_reasons_and_english_fallback() -> None:
    scheme = make_scheme(
        "hindi-reasons",
        [
            make_clause(
                "age_18",
                "age",
                {">=": [{"var": "age"}, 18]},
                pass_en="Applicant is an adult.",
                fail_en="Applicant is a minor.",
                pass_hi="आवेदक वयस्क है।",
                fail_hi="आवेदक नाबालिग है।",
            )
        ],
    )

    passed_hi = evaluate_scheme({"age": 20}, scheme, "hi")
    assert passed_hi["reasons_passed"] == ["आवेदक वयस्क है।"]
    failed_hi = evaluate_scheme({"age": 12}, scheme, "hi")
    assert failed_hi["reasons_failed"] == ["आवेदक नाबालिग है।"]
    fallback_en = evaluate_scheme({"age": 20}, scheme, "ta")
    assert fallback_en["reasons_passed"] == ["Applicant is an adult."]


def test_empty_profile_returns_need_more_info_with_sorted_unique_missing_fields() -> None:
    result_schema = load_schema("evaluation-result.schema.json")
    scheme = make_scheme(
        "empty-profile",
        [
            make_clause(
                "occupation_farmer",
                "occupation",
                {"==": [{"var": "occupation"}, "farmer"]},
            ),
            make_clause("age_18", "age", {">=": [{"var": "age"}, 18]}),
            make_clause("age_again", "age", {"<=": [{"var": "age"}, 120]}),
        ],
    )
    result = evaluate_scheme({}, scheme)

    assert result["status"] == "NEED_MORE_INFO"
    assert result["confidence"] == 0.0
    assert result["reasons_passed"] == []
    assert result["reasons_failed"] == []
    assert result["missing_fields"] == ["age", "occupation"]
    assert validation_errors(result_schema, result) == []


def test_likely_threshold_is_seventy_percent_and_secondary_fields_only() -> None:
    clauses = [
        make_clause(f"age_{index}", "age", {">=": [{"var": "age"}, 18]})
        for index in range(7)
    ] + [
        make_clause(
            f"bank_{index}",
            "has_bank_account",
            {"==": [{"var": "has_bank_account"}, True]},
        )
        for index in range(3)
    ]
    at_threshold = evaluate_scheme({"age": 20}, make_scheme("threshold", clauses))
    assert at_threshold["status"] == "LIKELY"
    assert at_threshold["confidence"] == 0.7
    assert at_threshold["missing_fields"] == ["has_bank_account"]

    below_clauses = [
        make_clause(f"age_{index}", "age", {">=": [{"var": "age"}, 18]})
        for index in range(6)
    ] + [
        make_clause(
            f"bank_{index}",
            "has_bank_account",
            {"==": [{"var": "has_bank_account"}, True]},
        )
        for index in range(4)
    ]
    below = evaluate_scheme({"age": 20}, make_scheme("below", below_clauses))
    assert below["status"] == "NEED_MORE_INFO"
    assert below["confidence"] == 0.6
    assert SECONDARY_FIELDS == {"has_bank_account", "is_dbt_enabled", "district"}


def test_mutually_exclusive_conflicts_and_benefit_total() -> None:
    result_schema = load_schema("evaluation-result.schema.json")
    age_clause = make_clause("age_18", "age", {">=": [{"var": "age"}, 18]})
    schemes = [
        make_scheme(
            "scheme-a",
            [age_clause],
            benefit=12000,
            exclusive=["scheme-b"],
        ),
        make_scheme(
            "scheme-b",
            [age_clause],
            benefit=18000,
            exclusive=["scheme-a"],
        ),
        make_scheme("scheme-c", [age_clause], benefit=6000),
        make_scheme(
            "scheme-d",
            [make_clause("age_99", "age", {"==": [{"var": "age"}, 99]})],
            benefit=50000,
        ),
    ]
    summary = evaluate_all({"age": 20}, schemes)
    results = summary["results"]

    assert [result["scheme_id"] for result in results] == [
        "scheme-a",
        "scheme-b",
        "scheme-c",
        "scheme-d",
    ]
    assert [result["status"] for result in results] == [
        "ELIGIBLE",
        "ELIGIBLE",
        "ELIGIBLE",
        "NOT_ELIGIBLE",
    ]
    assert results[0]["mutually_exclusive_conflicts"] == ["scheme-b"]
    assert results[1]["mutually_exclusive_conflicts"] == ["scheme-a"]
    assert results[2]["mutually_exclusive_conflicts"] == []
    assert results[3]["mutually_exclusive_conflicts"] == []
    # 12000 and 18000 are mutually exclusive, so only the larger counts;
    # 6000 is added separately. The unverified flag is copied, not status-changing.
    assert summary["total_estimated_annual_benefit_inr"] == 24000
    for result in results:
        assert result["needs_verification"] is True
        assert validation_errors(result_schema, result) == []


def test_status_ordering_in_batch_evaluation() -> None:
    schemes = [
        make_scheme(
            "not-eligible",
            [make_clause("age_99", "age", {"==": [{"var": "age"}, 99]})],
        ),
        make_scheme(
            "need-info",
            [
                make_clause("age_18", "age", {">=": [{"var": "age"}, 18]}),
                make_clause(
                    "income_known",
                    "annual_income_inr",
                    {">=": [{"var": "annual_income_inr"}, 0]},
                ),
            ],
        ),
        make_scheme(
            "likely",
            [
                make_clause("age_18", "age", {">=": [{"var": "age"}, 18]}),
                make_clause(
                    "occupation_farmer",
                    "occupation",
                    {"==": [{"var": "occupation"}, "farmer"]},
                ),
                make_clause("district_known", "district", {"!=": [{"var": "district"}, ""]}),
                make_clause(
                    "bank_ready",
                    "has_bank_account",
                    {"==": [{"var": "has_bank_account"}, True]},
                ),
            ],
        ),
        make_scheme(
            "eligible",
            [make_clause("age_18", "age", {">=": [{"var": "age"}, 18]})],
        ),
    ]
    summary = evaluate_all(
        {"age": 20, "occupation": "farmer", "district": "Lucknow"}, schemes
    )
    assert [result["status"] for result in summary["results"]] == [
        "ELIGIBLE",
        "LIKELY",
        "NEED_MORE_INFO",
        "NOT_ELIGIBLE",
    ]
    assert [result["scheme_id"] for result in summary["results"]] == [
        "eligible",
        "likely",
        "need-info",
        "not-eligible",
    ]
    likely = summary["results"][1]
    assert likely["confidence"] == 0.75
    assert likely["missing_fields"] == ["has_bank_account"]
