"""Accuracy metrics over embedded scheme test cases."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from .evaluator import evaluate_scheme

STATUS_VALUES = ("ELIGIBLE", "LIKELY", "NEED_MORE_INFO", "NOT_ELIGIBLE")


@dataclass(frozen=True)
class CaseOutcome:
    """Expected versus actual outcome for one embedded QA case."""

    scheme_id: str
    case_name: str
    expected_status: str
    actual_status: str
    expected_missing_fields: tuple[str, ...] | None
    actual_missing_fields: tuple[str, ...]
    exact_match: bool

    @property
    def status_match(self) -> bool:
        return self.expected_status == self.actual_status


@dataclass(frozen=True)
class StatusMetric:
    """Per-status precision and recall derived from a confusion matrix."""

    status: str
    precision: float
    recall: float
    support: int
    predicted: int
    true_positives: int


@dataclass(frozen=True)
class AccuracyReport:
    """Overall and per-status accuracy over a set of QA cases."""

    total: int
    exact_matches: int
    status_matches: int
    per_status: dict[str, StatusMetric]

    @property
    def exact_match_accuracy(self) -> float:
        return self.exact_matches / self.total if self.total else 0.0

    @property
    def status_accuracy(self) -> float:
        return self.status_matches / self.total if self.total else 0.0


def collect_outcomes(
    schemes: Sequence[Mapping[str, object]], lang: str = "en"
) -> list[CaseOutcome]:
    """Run every embedded test case through the evaluator and collect outcomes."""

    outcomes: list[CaseOutcome] = []
    for scheme in schemes:
        scheme_id = scheme.get("id")
        test_cases = scheme.get("test_cases")
        if not isinstance(scheme_id, str) or not isinstance(test_cases, list):
            raise ValueError("Each scheme needs a string id and a test_cases list")
        for raw_case in test_cases:
            if not isinstance(raw_case, Mapping):
                raise ValueError(f"{scheme_id}: test case must be an object")
            name = raw_case.get("name")
            profile = raw_case.get("profile")
            expected_status = raw_case.get("expected_status")
            if (
                not isinstance(name, str)
                or not isinstance(profile, Mapping)
                or not isinstance(expected_status, str)
            ):
                raise ValueError(f"{scheme_id}: malformed test case")
            result = evaluate_scheme(profile, scheme, lang)
            actual_status = result["status"]
            actual_missing = tuple(result["missing_fields"])
            expected_missing: tuple[str, ...] | None = None
            if "expected_missing_fields" in raw_case:
                raw_expected = raw_case["expected_missing_fields"]
                if not isinstance(raw_expected, list) or not all(
                    isinstance(item, str) for item in raw_expected
                ):
                    raise ValueError(f"{scheme_id}/{name}: bad expected_missing_fields")
                expected_missing = tuple(sorted(raw_expected))
            exact = actual_status == expected_status and (
                expected_missing is None or expected_missing == actual_missing
            )
            outcomes.append(
                CaseOutcome(
                    scheme_id=scheme_id,
                    case_name=name,
                    expected_status=expected_status,
                    actual_status=actual_status,
                    expected_missing_fields=expected_missing,
                    actual_missing_fields=actual_missing,
                    exact_match=exact,
                )
            )
    return outcomes


def compute_accuracy(outcomes: Sequence[CaseOutcome]) -> AccuracyReport:
    """Compute per-status precision/recall and exact-match accuracy."""

    total = len(outcomes)
    statuses = list(STATUS_VALUES)
    for outcome in outcomes:
        if outcome.expected_status not in statuses:
            statuses.append(outcome.expected_status)
        if outcome.actual_status not in statuses:
            statuses.append(outcome.actual_status)

    per_status: dict[str, StatusMetric] = {}
    for status in statuses:
        support = sum(1 for item in outcomes if item.expected_status == status)
        predicted = sum(1 for item in outcomes if item.actual_status == status)
        true_positives = sum(
            1
            for item in outcomes
            if item.expected_status == status and item.actual_status == status
        )
        precision = true_positives / predicted if predicted else 0.0
        recall = true_positives / support if support else 0.0
        per_status[status] = StatusMetric(
            status=status,
            precision=precision,
            recall=recall,
            support=support,
            predicted=predicted,
            true_positives=true_positives,
        )

    return AccuracyReport(
        total=total,
        exact_matches=sum(1 for item in outcomes if item.exact_match),
        status_matches=sum(1 for item in outcomes if item.status_match),
        per_status=per_status,
    )


def format_accuracy_report(report: AccuracyReport) -> str:
    """Render a deterministic plain-text report for the CLI and tests."""

    lines = [
        f"{'Status':<16}{'Precision':>10}{'Recall':>10}{'Support':>9}{'Predicted':>10}",
        "-" * 55,
    ]
    for status, metric in report.per_status.items():
        lines.append(
            f"{status:<16}{metric.precision * 100:>9.2f}%"
            f"{metric.recall * 100:>9.2f}%{metric.support:>9}{metric.predicted:>10}"
        )
    lines.extend(
        [
            "-" * 55,
            f"Status accuracy: {report.status_matches}/{report.total} "
            f"({report.status_accuracy * 100:.2f}%)",
            f"Exact-match accuracy: {report.exact_matches}/{report.total} "
            f"({report.exact_match_accuracy * 100:.2f}%)",
        ]
    )
    return "\n".join(lines)
