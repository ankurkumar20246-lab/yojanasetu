"""Load, schema-validate, and freshness-check YojanaSetu scheme YAML files."""

from __future__ import annotations

import json
from collections.abc import Iterable, Mapping
from datetime import date
from functools import cache
from pathlib import Path
from typing import Literal, TypedDict, cast

import yaml
from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import ValidationError

DUE_SOON_AFTER_DAYS = 150
MAX_FRESHNESS_DAYS = 180
FreshnessStatus = Literal["current", "due_soon", "stale"]


class SchemeLoadError(ValueError):
    """Raised when a scheme file is unreadable, malformed, or schema-invalid."""


class FreshnessRow(TypedDict):
    """Freshness summary for one scheme record."""

    scheme_id: str
    last_verified: str
    days_old: int
    status: FreshnessStatus


def repo_root() -> Path:
    """Return the repository root from this module's location."""

    return Path(__file__).resolve().parents[4]


def schema_dir() -> Path:
    return repo_root() / "packages" / "rules-schema"


def schemes_dir() -> Path:
    return repo_root() / "schemes"


@cache
def _load_schema(filename: str) -> dict[str, object]:
    path = schema_dir() / filename
    with path.open(encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict):
        raise SchemeLoadError(f"Schema {path} must contain a JSON object")
    return data


def _validator(filename: str) -> Draft202012Validator:
    return Draft202012Validator(_load_schema(filename), format_checker=FormatChecker())


def _format_errors(errors: Iterable[ValidationError]) -> str:
    ordered = sorted(errors, key=lambda error: tuple(str(p) for p in error.absolute_path))
    return "; ".join(
        f"{list(error.absolute_path) or '<root>'}: {error.message}" for error in ordered
    )


def iter_scheme_files(root: Path | None = None) -> list[Path]:
    """Return every ``.yaml`` / ``.yml`` file under the schemes directory."""

    base = root if root is not None else schemes_dir()
    if not base.exists():
        return []
    files = {
        *(path for path in base.rglob("*.yaml") if path.is_file()),
        *(path for path in base.rglob("*.yml") if path.is_file()),
    }
    return sorted(files, key=lambda path: path.as_posix())


def parse_scheme_yaml(text: str) -> dict[str, object]:
    """Parse YAML text and validate the scheme record and embedded QA profiles."""

    try:
        data = yaml.safe_load(text)
    except yaml.YAMLError as exc:
        raise SchemeLoadError(f"invalid YAML: {exc}") from exc
    if not isinstance(data, dict):
        raise SchemeLoadError("top-level YAML value must be a mapping")

    scheme = cast(dict[str, object], data)
    scheme_errors = list(_validator("scheme.schema.json").iter_errors(scheme))
    if scheme_errors:
        raise SchemeLoadError(f"scheme schema validation failed: {_format_errors(scheme_errors)}")

    profile_validator = _validator("profile.schema.json")
    test_cases = scheme.get("test_cases")
    if not isinstance(test_cases, list):
        raise SchemeLoadError("test_cases must be a list")
    for index, test_case in enumerate(test_cases):
        if not isinstance(test_case, dict):
            raise SchemeLoadError(f"test_cases[{index}] must be an object")
        case_name = test_case.get("name", f"index {index}")
        profile = test_case.get("profile")
        profile_errors = list(profile_validator.iter_errors(profile))
        if profile_errors:
            raise SchemeLoadError(
                f"test case '{case_name}' profile failed profile.schema.json: "
                f"{_format_errors(profile_errors)}"
            )
    return scheme


def load_scheme_file(path: Path) -> dict[str, object]:
    """Parse one YAML scheme and validate it and all embedded QA profiles."""

    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise SchemeLoadError(f"{path}: cannot read file: {exc}") from exc
    try:
        return parse_scheme_yaml(text)
    except SchemeLoadError as exc:
        raise SchemeLoadError(f"{path}: {exc}") from exc


def load_schemes(root: Path | None = None) -> list[dict[str, object]]:
    """Load and validate all scheme files, rejecting duplicate IDs or slugs."""

    schemes: list[dict[str, object]] = []
    seen_ids: dict[str, Path] = {}
    seen_slugs: dict[str, Path] = {}
    for path in iter_scheme_files(root):
        scheme = load_scheme_file(path)
        scheme_id = scheme["id"]
        slug = scheme["slug"]
        if not isinstance(scheme_id, str) or not isinstance(slug, str):
            raise SchemeLoadError(f"{path}: id and slug must be strings")
        if scheme_id in seen_ids:
            raise SchemeLoadError(
                f"{path}: duplicate scheme id '{scheme_id}' (also in {seen_ids[scheme_id]})"
            )
        if slug in seen_slugs:
            raise SchemeLoadError(
                f"{path}: duplicate scheme slug '{slug}' (also in {seen_slugs[slug]})"
            )
        seen_ids[scheme_id] = path
        seen_slugs[slug] = path
        schemes.append(scheme)
    return sorted(schemes, key=lambda scheme: str(scheme["id"]))


def _parse_date(value: str | date) -> date:
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise SchemeLoadError(f"Invalid ISO date: {value!r}") from exc


def days_since_verified(
    last_verified: str | date, today: date | None = None
) -> int:
    """Return calendar days elapsed since ``last_verified``."""

    reference = today if today is not None else date.today()
    return (reference - _parse_date(last_verified)).days


def freshness_status(
    last_verified: str | date, today: date | None = None
) -> FreshnessStatus:
    """Classify freshness: 0-150 current, 151-180 due soon, >180 stale."""

    age = days_since_verified(last_verified, today)
    if age <= DUE_SOON_AFTER_DAYS:
        return "current"
    if age <= MAX_FRESHNESS_DAYS:
        return "due_soon"
    return "stale"


def is_stale(scheme: Mapping[str, object], today: date | None = None) -> bool:
    """Return True when a scheme's ``last_verified`` date is over 180 days old."""

    value = scheme.get("last_verified")
    if not isinstance(value, str):
        raise SchemeLoadError("Scheme last_verified must be an ISO date string")
    return freshness_status(value, today) == "stale"


def stale_schemes(
    schemes: Iterable[Mapping[str, object]], today: date | None = None
) -> list[str]:
    """Return sorted IDs of schemes older than 180 days."""

    stale: list[str] = []
    for scheme in schemes:
        if is_stale(scheme, today):
            scheme_id = scheme.get("id")
            if not isinstance(scheme_id, str):
                raise SchemeLoadError("Scheme id must be a string")
            stale.append(scheme_id)
    return sorted(stale)


def freshness_report(
    schemes: Iterable[Mapping[str, object]], today: date | None = None
) -> list[FreshnessRow]:
    """Return per-scheme freshness rows for CLI output and tests."""

    rows: list[FreshnessRow] = []
    for scheme in schemes:
        scheme_id = scheme.get("id")
        last_verified = scheme.get("last_verified")
        if not isinstance(scheme_id, str) or not isinstance(last_verified, str):
            raise SchemeLoadError("Scheme id and last_verified must be strings")
        rows.append(
            {
                "scheme_id": scheme_id,
                "last_verified": last_verified,
                "days_old": days_since_verified(last_verified, today),
                "status": freshness_status(last_verified, today),
            }
        )
    return rows
