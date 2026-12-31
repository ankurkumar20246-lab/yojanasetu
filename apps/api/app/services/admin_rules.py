"""Admin rule submission, validation, version history, and rollback service.

Every proposed YAML change is schema-validated and evaluated against its own
embedded QA cases before it can be stored or approved. Approval updates the
in-memory active scheme tuple and, when configured, writes the YAML to a
test-safe local rules directory.
"""

from __future__ import annotations

import difflib
import uuid
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import cast

import yaml
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import REPO_ROOT
from ..context import AppContext
from ..db.models import RuleSubmission, RuleVersion
from ..rules_engine import SchemeLoadError, evaluate_scheme, parse_scheme_yaml


class AdminRuleError(ValueError):
    """Raised when a proposed rule change is invalid or cannot be applied."""


@dataclass(frozen=True)
class ValidationOutcome:
    scheme: dict[str, object]
    cases_checked: int


def _evaluate_test_cases(scheme: Mapping[str, object]) -> int:
    test_cases = scheme.get("test_cases")
    if not isinstance(test_cases, list) or not test_cases:
        raise AdminRuleError("test_cases must be a non-empty list")
    checked = 0
    for index, test_case in enumerate(test_cases):
        if not isinstance(test_case, Mapping):
            raise AdminRuleError(f"test_cases[{index}] must be an object")
        case_name = str(test_case.get("name", f"index {index}"))
        profile = test_case.get("profile")
        expected_status = test_case.get("expected_status")
        if not isinstance(profile, Mapping) or not isinstance(expected_status, str):
            raise AdminRuleError(f"test case '{case_name}' is missing profile or expected_status")
        try:
            result = evaluate_scheme(profile, scheme, "en")
        except Exception as exc:  # noqa: BLE001 - surface any engine error as validation failure
            raise AdminRuleError(f"test case '{case_name}' failed to evaluate: {exc}") from exc
        if result["status"] != expected_status:
            raise AdminRuleError(
                f"test case '{case_name}' expected {expected_status}, got {result['status']}"
            )
        expected_missing = test_case.get("expected_missing_fields")
        if isinstance(expected_missing, list):
            expected_sorted = sorted(str(field) for field in expected_missing)
            if result["missing_fields"] != expected_sorted:
                raise AdminRuleError(
                    f"test case '{case_name}' missing fields mismatch: "
                    f"expected {expected_sorted}, got {result['missing_fields']}"
                )
        checked += 1
    return checked


def validate_proposed_yaml(yaml_text: str) -> ValidationOutcome:
    """Schema-validate proposed YAML and run every embedded deterministic QA case."""

    if not yaml_text.strip():
        raise AdminRuleError("proposed_yaml must not be empty")
    try:
        scheme = parse_scheme_yaml(yaml_text)
    except SchemeLoadError as exc:
        raise AdminRuleError(str(exc)) from exc
    checked = _evaluate_test_cases(scheme)
    return ValidationOutcome(scheme=scheme, cases_checked=checked)


def serialize_scheme_yaml(scheme: Mapping[str, object]) -> str:
    """Serialize a scheme mapping as deterministic, human-readable YAML."""

    return yaml.safe_dump(
        dict(scheme),
        sort_keys=False,
        allow_unicode=True,
        default_flow_style=False,
        width=100,
    )


def unified_yaml_diff(current_yaml: str, proposed_yaml: str, slug: str) -> str:
    """Return a unified diff between current and proposed scheme YAML."""

    lines = difflib.unified_diff(
        current_yaml.splitlines(keepends=True),
        proposed_yaml.splitlines(keepends=True),
        fromfile=f"current/{slug}.yaml",
        tofile=f"proposed/{slug}.yaml",
        lineterm="\n",
    )
    return "".join(lines)


def _find_active_scheme(context: AppContext, slug: str) -> dict[str, object] | None:
    for scheme in context.schemes:
        if scheme.get("slug") == slug:
            return scheme
    return None


def load_source_yaml_texts(schemes: Sequence[Mapping[str, object]]) -> dict[str, str]:
    """Read the original repository YAML text for each loaded scheme when present."""

    texts: dict[str, str] = {}
    for scheme in schemes:
        slug = scheme.get("slug")
        level = scheme.get("level")
        if not isinstance(slug, str) or not isinstance(level, str):
            continue
        folder = "central" if level == "central" else "up"
        path = REPO_ROOT / "schemes" / folder / f"{slug}.yaml"
        if not path.is_file():
            continue
        try:
            texts[slug] = path.read_text(encoding="utf-8")
        except OSError:
            continue
    return texts


def current_yaml_for_slug(context: AppContext, slug: str) -> str:
    """Return the active YAML text for ``slug``, reading the file store when present."""

    if context.rules_dir is not None:
        for path in sorted(context.rules_dir.rglob("*.y*ml")):
            if not path.is_file():
                continue
            if path.stem == slug:
                try:
                    return path.read_text(encoding="utf-8")
                except OSError:
                    continue
    stored = context.scheme_yaml.get(slug)
    if stored is not None:
        return stored
    scheme = _find_active_scheme(context, slug)
    if scheme is None:
        return ""
    return serialize_scheme_yaml(scheme)


def _write_rule_file(
    context: AppContext, scheme: Mapping[str, object], yaml_text: str
) -> None:
    if context.rules_dir is None:
        return
    slug = scheme.get("slug")
    level = scheme.get("level")
    if not isinstance(slug, str) or not isinstance(level, str):
        raise AdminRuleError("scheme slug and level are required")
    folder = "central" if level == "central" else "up"
    target = context.rules_dir / folder / f"{slug}.yaml"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(yaml_text, encoding="utf-8", newline="\n")


def apply_active_scheme(
    context: AppContext,
    scheme: dict[str, object],
    *,
    yaml_text: str | None = None,
) -> None:
    """Replace or append ``scheme`` in the active in-memory and file rule store."""

    slug = scheme.get("slug")
    if not isinstance(slug, str):
        raise AdminRuleError("scheme slug must be a string")
    updated = [
        dict(existing)
        for existing in context.schemes
        if existing.get("slug") != slug
    ]
    updated.append(dict(scheme))
    updated.sort(key=lambda item: str(item.get("id", "")))
    resolved_yaml = yaml_text if yaml_text is not None else serialize_scheme_yaml(scheme)
    context.schemes = tuple(updated)
    context.scheme_yaml[slug] = resolved_yaml
    _write_rule_file(context, scheme, resolved_yaml)


def create_submission(
    session: Session,
    context: AppContext,
    *,
    proposed_yaml: str,
    submitted_by: str = "admin",
    review_note: str | None = None,
) -> tuple[RuleSubmission, int]:
    """Validate and store a pending rule submission with a unified diff."""

    outcome = validate_proposed_yaml(proposed_yaml)
    scheme = outcome.scheme
    slug = scheme.get("slug")
    scheme_id = scheme.get("id")
    version = scheme.get("version")
    if not isinstance(slug, str) or not isinstance(scheme_id, str):
        raise AdminRuleError("scheme id and slug are required")
    active_scheme = _find_active_scheme(context, slug)
    if active_scheme is None:
        raise AdminRuleError(f"unknown scheme slug '{slug}'")
    base_yaml = current_yaml_for_slug(context, slug)
    diff = unified_yaml_diff(base_yaml, proposed_yaml, slug)
    active_version = active_scheme.get("version")
    base_version = (
        str(active_version)
        if active_version is not None
        else (str(version) if version is not None else None)
    )
    submission = RuleSubmission(
        id=str(uuid.uuid4()),
        scheme_id=scheme_id,
        scheme_slug=slug,
        base_version=base_version,
        proposed_yaml=proposed_yaml,
        diff=diff,
        status="pending",
        submitted_by=submitted_by.strip()[:120] or "admin",
        review_note=review_note.strip()[:1000] if review_note and review_note.strip() else None,
        created_at=datetime.now(UTC),
    )
    session.add(submission)
    session.commit()
    return submission, outcome.cases_checked


def list_submissions(session: Session, *, status: str | None = None) -> list[RuleSubmission]:
    """Return submissions newest-first, optionally filtered by status."""

    query = select(RuleSubmission)
    if status is not None:
        query = query.where(RuleSubmission.status == status)
    return list(
        session.scalars(
            query.order_by(RuleSubmission.created_at.desc(), RuleSubmission.id.desc())
        ).all()
    )


def _next_version_number(session: Session, slug: str) -> int:
    current = session.scalar(
        select(func.max(RuleVersion.version_number)).where(RuleVersion.scheme_slug == slug)
    )
    return int(current or 0) + 1


def approve_submission(
    session: Session, context: AppContext, submission_id: str
) -> tuple[RuleSubmission, RuleVersion]:
    """Approve a pending submission after re-validation and snapshot a new version."""

    submission = session.get(RuleSubmission, submission_id)
    if submission is None:
        raise LookupError("Submission not found")
    if submission.status != "pending":
        raise AdminRuleError(f"submission is already {submission.status}")
    # Never bypass validation on approval, even though the submission passed earlier.
    outcome = validate_proposed_yaml(submission.proposed_yaml)
    scheme = outcome.scheme
    current_version = _next_version_number(session, submission.scheme_slug)
    now = datetime.now(UTC)
    version = RuleVersion(
        id=str(uuid.uuid4()),
        scheme_id=submission.scheme_id,
        scheme_slug=submission.scheme_slug,
        version_number=current_version,
        yaml_content=submission.proposed_yaml,
        diff=submission.diff,
        submission_id=submission.id,
        change_note=submission.review_note,
        created_at=now,
    )
    submission.status = "approved"
    submission.reviewed_at = now
    apply_active_scheme(context, scheme, yaml_text=submission.proposed_yaml)
    session.add(version)
    session.commit()
    return submission, version


def reject_submission(
    session: Session, submission_id: str, *, review_note: str | None = None
) -> RuleSubmission:
    """Reject a pending submission without touching active rules."""

    submission = session.get(RuleSubmission, submission_id)
    if submission is None:
        raise LookupError("Submission not found")
    if submission.status != "pending":
        raise AdminRuleError(f"submission is already {submission.status}")
    submission.status = "rejected"
    submission.reviewed_at = datetime.now(UTC)
    if review_note and review_note.strip():
        submission.review_note = review_note.strip()[:1000]
    session.commit()
    return submission


def list_versions(session: Session, slug: str) -> list[RuleVersion]:
    """Return version snapshots for a scheme ordered oldest to newest."""

    return list(
        session.scalars(
            select(RuleVersion)
            .where(RuleVersion.scheme_slug == slug)
            .order_by(RuleVersion.version_number.asc())
        ).all()
    )


def rollback_to_version(
    session: Session, context: AppContext, slug: str, version_number: int
) -> RuleVersion:
    """Restore a prior version as active and record a new version entry."""

    target = session.scalar(
        select(RuleVersion).where(
            RuleVersion.scheme_slug == slug,
            RuleVersion.version_number == version_number,
        )
    )
    if target is None:
        raise LookupError("Rule version not found")
    outcome = validate_proposed_yaml(target.yaml_content)
    scheme = outcome.scheme
    current_yaml = current_yaml_for_slug(context, slug)
    diff = unified_yaml_diff(current_yaml, target.yaml_content, slug)
    next_number = _next_version_number(session, slug)
    record = RuleVersion(
        id=str(uuid.uuid4()),
        scheme_id=target.scheme_id,
        scheme_slug=slug,
        version_number=next_number,
        yaml_content=target.yaml_content,
        diff=diff,
        submission_id=None,
        change_note=f"Rollback to version {version_number}",
        created_at=datetime.now(UTC),
    )
    apply_active_scheme(context, scheme, yaml_text=target.yaml_content)
    session.add(record)
    session.commit()
    return record


def active_scheme_sequence(schemes: Sequence[Mapping[str, object]]) -> list[dict[str, object]]:
    """Copy a scheme sequence into mutable typed dicts sorted by id."""

    copied = [cast(dict[str, object], dict(scheme)) for scheme in schemes]
    return sorted(copied, key=lambda item: str(item.get("id", "")))


__all__ = [
    "AdminRuleError",
    "ValidationOutcome",
    "active_scheme_sequence",
    "apply_active_scheme",
    "approve_submission",
    "create_submission",
    "current_yaml_for_slug",
    "list_submissions",
    "list_versions",
    "load_source_yaml_texts",
    "reject_submission",
    "rollback_to_version",
    "serialize_scheme_yaml",
    "unified_yaml_diff",
    "validate_proposed_yaml",
]
