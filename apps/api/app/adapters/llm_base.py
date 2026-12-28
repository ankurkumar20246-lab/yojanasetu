"""Shared contracts and validation for assistive language-model adapters.

Language models may only propose profile fields or explain an already-decided
deterministic result. They never decide, change, or override eligibility.
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from collections.abc import Mapping
from dataclasses import dataclass
from functools import cache
from typing import TypeAlias

from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import ValidationError
from pydantic import BaseModel, ConfigDict, Field

from ..rules_engine.loader import schema_dir

ProfileFieldValue: TypeAlias = str | int | float | bool


class LLMAdapterError(RuntimeError):
    """Raised when an optional language-model request fails."""


class ExtractionResult(BaseModel):
    """Validated candidate profile fields returned by an extraction adapter."""

    model_config = ConfigDict(extra="forbid")

    extracted_fields: dict[str, ProfileFieldValue] = Field(default_factory=dict)
    degraded: bool = False
    follow_up_question: str | None = None


class ExplanationResult(BaseModel):
    """Plain-language explanation grounded in deterministic result reasons."""

    model_config = ConfigDict(extra="forbid")

    explanation: str = Field(min_length=1)
    degraded: bool = False


@dataclass(frozen=True)
class SanitizedFields:
    """Result of validating candidate fields against ``profile.schema.json``."""

    fields: dict[str, ProfileFieldValue]
    unknown_keys: tuple[str, ...]
    rejected_keys: tuple[str, ...]


@cache
def _profile_schema() -> dict[str, object]:
    path = schema_dir() / "profile.schema.json"
    with path.open(encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict):
        raise ValueError("profile.schema.json must contain a JSON object")
    return data


@cache
def _profile_validator() -> Draft202012Validator:
    return Draft202012Validator(_profile_schema(), format_checker=FormatChecker())


@cache
def allowed_profile_fields() -> frozenset[str]:
    """Return the exact set of non-PII fields accepted by the profile schema."""

    properties = _profile_schema().get("properties")
    if not isinstance(properties, dict):
        return frozenset()
    return frozenset(str(key) for key in properties)


def sanitize_extracted_fields(candidate: Mapping[str, object]) -> SanitizedFields:
    """Keep only schema-valid profile fields.

    Unknown keys (including PII-like keys such as ``aadhaar_number``) and
    values that fail single-field validation against ``profile.schema.json``
    are dropped. Null values are ignored because they mean "not answered".
    """

    allowed = allowed_profile_fields()
    validator = _profile_validator()
    fields: dict[str, ProfileFieldValue] = {}
    unknown: list[str] = []
    rejected: list[str] = []
    for raw_key, value in candidate.items():
        key = str(raw_key)
        if key not in allowed:
            unknown.append(key)
            continue
        if value is None:
            continue
        if isinstance(value, bool | str | int | float) and validator.is_valid({key: value}):
            fields[key] = value
        else:
            rejected.append(key)
    return SanitizedFields(
        fields=fields,
        unknown_keys=tuple(sorted(unknown)),
        rejected_keys=tuple(sorted(rejected)),
    )


class LLMAdapter(ABC):
    """Provider-agnostic assistive interface. It never decides eligibility."""

    @abstractmethod
    def extract_profile_fields(
        self, text: str, current_profile: dict[str, object], lang: str
    ) -> ExtractionResult:
        """Propose schema-validated candidate profile fields from free text."""

    @abstractmethod
    def explain_result(
        self, evaluation_result: dict[str, object], scheme_title: str, lang: str
    ) -> ExplanationResult:
        """Explain an already-decided deterministic evaluation result."""


STATUS_SENTENCES: dict[str, dict[str, str]] = {
    "en": {
        "ELIGIBLE": "All rule checks passed.",
        "LIKELY": "Most rule checks passed; a few final details are still needed.",
        "NEED_MORE_INFO": "More information is needed before a final result.",
        "NOT_ELIGIBLE": "One or more rule checks did not pass.",
    },
    "hi": {
        "ELIGIBLE": "सभी नियम जाँच पूरे हुए।",
        "LIKELY": "अधिकांश नियम जाँच पूरे हुए; कुछ अंतिम जानकारी अभी आवश्यक है।",
        "NEED_MORE_INFO": "अंतिम परिणाम के लिए और जानकारी आवश्यक है।",
        "NOT_ELIGIBLE": "एक या अधिक नियम जाँच पूरे नहीं हुए।",
    },
}

EXPLANATION_LABELS: dict[str, dict[str, str]] = {
    "en": {
        "passed": "Reasons in favour:",
        "failed": "Reasons against:",
        "missing": "Information still needed:",
        "unknown_status": "A deterministic result is available.",
    },
    "hi": {
        "passed": "पक्ष में कारण:",
        "failed": "विपक्ष में कारण:",
        "missing": "अभी आवश्यक जानकारी:",
        "unknown_status": "एक निश्चित परिणाम उपलब्ध है।",
    },
}

DEGRADED_FOLLOW_UP: dict[str, str] = {
    "en": (
        "I could not read those details reliably. "
        "Please answer the next question using the form."
    ),
    "hi": "मैं उन विवरणों को भरोसे से नहीं पढ़ सका। कृपया अगला प्रश्न फ़ॉर्म से भरें।",
}


def language_key(lang: str) -> str:
    """Map any requested language to a supported template language."""

    return "hi" if lang == "hi" else "en"


def degraded_follow_up(lang: str) -> str:
    """Return a localized follow-up message for a degraded extraction."""

    return DEGRADED_FOLLOW_UP[language_key(lang)]


def _string_list(value: object) -> list[str]:
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, str) and item.strip()]


def build_fallback_explanation(
    evaluation_result: Mapping[str, object],
    scheme_title: str,
    lang: str,
) -> str:
    """Build a deterministic explanation strictly from the result's own fields.

    The status line comes from a fixed table for the already-decided status;
    passed reasons, failed reasons, and missing field names are copied as-is.
    No new facts, amounts, deadlines, or eligibility decisions are introduced.
    """

    key = language_key(lang)
    sentences = STATUS_SENTENCES[key]
    labels = EXPLANATION_LABELS[key]
    status_value = evaluation_result.get("status")
    status = status_value if isinstance(status_value, str) else ""
    sentence = sentences.get(status, labels["unknown_status"])
    title = scheme_title.strip() or str(evaluation_result.get("scheme_id", "Scheme"))
    lines: list[str] = [f"{title}: {sentence}"]

    passed = _string_list(evaluation_result.get("reasons_passed"))
    if passed:
        lines.append(labels["passed"])
        lines.extend(f"- {reason}" for reason in passed)

    failed = _string_list(evaluation_result.get("reasons_failed"))
    if failed:
        lines.append(labels["failed"])
        lines.extend(f"- {reason}" for reason in failed)

    missing = _string_list(evaluation_result.get("missing_fields"))
    if missing:
        lines.append(labels["missing"])
        lines.extend(f"- {field}" for field in missing)

    return "\n".join(lines)


def parse_json_object(content: str) -> object:
    """Parse strict JSON from model text content, raising ``ValueError`` on failure."""

    try:
        return json.loads(content.strip())
    except (json.JSONDecodeError, TypeError) as exc:
        raise ValueError("response was not valid JSON") from exc


__all__ = [
    "DEGRADED_FOLLOW_UP",
    "EXPLANATION_LABELS",
    "ExplanationResult",
    "ExtractionResult",
    "LLMAdapter",
    "LLMAdapterError",
    "ProfileFieldValue",
    "STATUS_SENTENCES",
    "SanitizedFields",
    "ValidationError",
    "allowed_profile_fields",
    "build_fallback_explanation",
    "degraded_follow_up",
    "language_key",
    "parse_json_object",
    "sanitize_extracted_fields",
]
