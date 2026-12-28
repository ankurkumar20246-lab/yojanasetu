"""Command-line validation and accuracy reports for the rules engine."""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Sequence

from .evaluator import RuleExpressionError, evaluate_scheme
from .loader import (
    SchemeLoadError,
    freshness_report,
    load_schemes,
)
from .metrics import collect_outcomes, compute_accuracy, format_accuracy_report


def _validate() -> int:
    schemes = load_schemes()
    rows = freshness_report(schemes)
    scheme_by_id = {str(scheme["id"]): scheme for scheme in schemes}
    total_cases = 0
    stale_ids: list[str] = []

    for row in rows:
        scheme = scheme_by_id[row["scheme_id"]]
        test_cases = scheme.get("test_cases")
        case_count = len(test_cases) if isinstance(test_cases, list) else 0
        total_cases += case_count
        mark = "OK" if row["status"] != "stale" else "STALE"
        print(
            f"[{mark}] {row['scheme_id']} "
            f"v{scheme['version']} ({scheme['level']}/{scheme['state']}) "
            f"test_cases={case_count} last_verified={row['last_verified']} "
            f"freshness={row['status']} ({row['days_old']} days)"
        )
        if row["status"] == "stale":
            stale_ids.append(row["scheme_id"])

    if not schemes:
        print("[FAIL] No scheme YAML files found under schemes/")
        return 1
    if stale_ids:
        print(f"[FAIL] Stale schemes (>180 days): {', '.join(stale_ids)}")
        return 1
    print(
        f"[PASS] Validated {len(schemes)} schemes and {total_cases} embedded "
        "test-case profiles against the schemas; all records are within 180 days."
    )
    return 0


def _accuracy_report() -> int:
    schemes = load_schemes()
    outcomes = collect_outcomes(schemes)
    report = compute_accuracy(outcomes)
    print(format_accuracy_report(report))
    failures = [outcome for outcome in outcomes if not outcome.exact_match]
    if failures:
        print("\nMismatches:")
        for outcome in failures:
            print(
                f"- {outcome.scheme_id} / {outcome.case_name}: "
                f"expected {outcome.expected_status} {outcome.expected_missing_fields}, "
                f"got {outcome.actual_status} {outcome.actual_missing_fields}"
            )
        return 1
    return 0


def _parity_dump() -> int:
    schemes = load_schemes()
    payload: list[dict[str, object]] = []
    for scheme in schemes:
        scheme_id = scheme.get("id")
        test_cases = scheme.get("test_cases")
        if not isinstance(scheme_id, str) or not isinstance(test_cases, list):
            raise SchemeLoadError("Scheme needs string id and test_cases list")
        for raw_case in test_cases:
            if not isinstance(raw_case, dict):
                raise SchemeLoadError("Test case must be an object")
            case_name = raw_case.get("name")
            profile = raw_case.get("profile")
            if not isinstance(case_name, str) or not isinstance(profile, dict):
                raise SchemeLoadError("Test case needs name and profile")
            for lang in ("en", "hi"):
                payload.append(
                    {
                        "scheme_id": scheme_id,
                        "case_name": case_name,
                        "lang": lang,
                        "result": evaluate_scheme(profile, scheme, lang),
                    }
                )
    print(json.dumps(payload, ensure_ascii=True, sort_keys=True))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m app.rules_engine.cli",
        description="Validate YojanaSetu scheme records and report rules accuracy.",
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        "--validate",
        action="store_true",
        help="Validate all scheme YAML, embedded profiles, and 180-day freshness.",
    )
    group.add_argument(
        "--accuracy-report",
        action="store_true",
        help="Print precision, recall, and exact-match accuracy over embedded QA cases.",
    )
    group.add_argument(
        "--parity-dump",
        action="store_true",
        help="Print JSON results for every QA case in en and hi (used by parity tests).",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.validate:
            return _validate()
        if args.accuracy_report:
            return _accuracy_report()
        if args.parity_dump:
            return _parity_dump()
    except (SchemeLoadError, RuleExpressionError) as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
