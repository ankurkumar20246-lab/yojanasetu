"""Phase 0 contract tests for YojanaSetu's schemas and language registry."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import SchemaError, ValidationError

PACKAGE_ROOT = Path(__file__).resolve().parents[1]
SCHEMA_DIR = PACKAGE_ROOT
FIXTURES_DIR = PACKAGE_ROOT / "fixtures"

SCHEMA_FILES = (
    "profile.schema.json",
    "scheme.schema.json",
    "evaluation-result.schema.json",
)
DRAFT_2020_12 = "https://json-schema.org/draft/2020-12/schema"

SCHEDULED_LANGUAGES = {
    "as": "Assamese",
    "bn": "Bengali",
    "brx": "Bodo",
    "doi": "Dogri",
    "gu": "Gujarati",
    "hi": "Hindi",
    "kn": "Kannada",
    "ks": "Kashmiri",
    "kok": "Konkani",
    "mai": "Maithili",
    "ml": "Malayalam",
    "mni": "Manipuri",
    "mr": "Marathi",
    "ne": "Nepali",
    "or": "Odia",
    "pa": "Punjabi",
    "sa": "Sanskrit",
    "sat": "Santali",
    "sd": "Sindhi",
    "ta": "Tamil",
    "te": "Telugu",
    "ur": "Urdu",
}
RTL_LANGUAGE_CODES = {"ks", "sd", "ur"}
LANGUAGE_FIELDS = {
    "code",
    "english_name",
    "native_name",
    "script",
    "bhashini_code",
    "web_speech_code",
    "rtl",
    "tier",
}


def load_json(path: Path) -> object:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def load_object(path: Path) -> dict[str, object]:
    data = load_json(path)
    assert isinstance(data, dict), f"{path.name} must contain a JSON object"
    return data


def validation_errors(
    schema: dict[str, object], instance: object
) -> list[ValidationError]:
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    return sorted(
        validator.iter_errors(instance),
        key=lambda error: tuple(str(part) for part in error.absolute_path),
    )


def format_errors(errors: list[ValidationError]) -> str:
    return "\n".join(
        f"- {list(error.absolute_path) or '<root>'}: {error.message}"
        for error in errors
    )


def test_all_three_schemas_are_valid_draft_2020_12() -> None:
    """Every contract file must be a self-validating Draft 2020-12 schema."""
    assert len(SCHEMA_FILES) == 3
    seen_ids: set[str] = set()

    for filename in SCHEMA_FILES:
        path = SCHEMA_DIR / filename
        assert path.is_file(), f"Missing schema: {path}"

        schema = load_object(path)
        assert schema.get("$schema") == DRAFT_2020_12, filename
        try:
            Draft202012Validator.check_schema(schema)
        except SchemaError as exc:  # pragma: no cover - failure path only
            pytest.fail(f"{filename} is not a valid Draft 2020-12 schema: {exc.message}")

        schema_id = schema.get("$id")
        assert isinstance(schema_id, str) and schema_id, f"{filename} needs a non-empty $id"
        assert schema_id not in seen_ids, f"Duplicate $id: {schema_id}"
        seen_ids.add(schema_id)


def test_sample_profile_passes_profile_schema() -> None:
    """A normal non-PII profile validates, and partial/null profiles remain valid."""
    schema = load_object(SCHEMA_DIR / "profile.schema.json")
    sample_profile = load_object(FIXTURES_DIR / "sample-profile.json")

    errors = validation_errors(schema, sample_profile)
    assert not errors, "sample-profile.json must pass:\n" + format_errors(errors)

    assert schema.get("additionalProperties") is False
    assert "required" not in schema, "All profile fields must stay optional"

    properties = schema.get("properties")
    assert isinstance(properties, dict) and properties
    for field_name, definition in properties.items():
        assert isinstance(definition, dict), field_name
        field_type = definition.get("type")
        allowed_types = field_type if isinstance(field_type, list) else [field_type]
        assert "null" in allowed_types, f"{field_name} must be nullable"

    minimal_errors = validation_errors(schema, {})
    assert not minimal_errors, "An empty partial profile must pass:\n" + format_errors(
        minimal_errors
    )

    all_null = {field_name: None for field_name in properties}
    null_errors = validation_errors(schema, all_null)
    assert not null_errors, "An all-null profile must pass:\n" + format_errors(null_errors)


def test_profile_rejects_aadhaar_number() -> None:
    """PII-like keys are rejected because additionalProperties is false."""
    schema = load_object(SCHEMA_DIR / "profile.schema.json")
    sample_profile = load_object(FIXTURES_DIR / "sample-profile.json")
    properties = schema["properties"]
    assert isinstance(properties, dict)

    forbidden_fields = (
        "aadhaar_number",
        "bank_account_number",
        "pan_number",
        "phone_number",
    )
    for field_name in forbidden_fields:
        assert field_name not in properties, f"{field_name} must never be a profile field"
        candidate = {**sample_profile, field_name: "sensitive-value"}
        errors = validation_errors(schema, candidate)
        assert errors, f"profile.schema.json accepted forbidden field {field_name}"
        assert any(
            error.validator == "additionalProperties" and field_name in error.message
            for error in errors
        ), f"Expected an additionalProperties error for {field_name}:\n" + format_errors(
            errors
        )


def test_sample_scheme_passes_scheme_schema() -> None:
    """The synthetic fixture is valid, explicitly unverified, and carries 5+ QA cases."""
    schema = load_object(SCHEMA_DIR / "scheme.schema.json")
    profile_schema = load_object(SCHEMA_DIR / "profile.schema.json")
    sample_scheme = load_object(FIXTURES_DIR / "sample-scheme.json")

    errors = validation_errors(schema, sample_scheme)
    assert not errors, "sample-scheme.json must pass:\n" + format_errors(errors)

    assert sample_scheme.get("needs_verification") is True
    test_cases = sample_scheme.get("test_cases")
    assert isinstance(test_cases, list) and len(test_cases) >= 5
    allowed_statuses = {"ELIGIBLE", "LIKELY", "NOT_ELIGIBLE", "NEED_MORE_INFO"}
    for case in test_cases:
        assert isinstance(case, dict), "Each test case must be an object"
        assert case.get("expected_status") in allowed_statuses

    defs = schema.get("$defs")
    assert isinstance(defs, dict)
    embedded_profile = defs.get("profile")
    assert isinstance(embedded_profile, dict)
    assert embedded_profile.get("additionalProperties") is False
    embedded_fields = embedded_profile.get("properties")
    profile_fields = profile_schema.get("properties")
    assert isinstance(embedded_fields, dict)
    assert isinstance(profile_fields, dict)
    assert set(embedded_fields) == set(profile_fields)
    profile_field_enum = defs.get("profileField", {}).get("enum")
    assert set(profile_field_enum or []) == set(profile_fields)


def test_language_registry_covers_english_and_all_22_scheduled_languages() -> None:
    """languages.json has unique, structurally valid entries for all 23 languages."""
    registry = load_object(SCHEMA_DIR / "languages.json")

    assert registry.get("schema_version") == "1.0.0"
    assert registry.get("default_language") == "en"
    assert registry.get("core_languages") == ["en", "hi", "ta"]

    languages = registry.get("languages")
    assert isinstance(languages, list), "languages must be an array"

    expected_names = {**SCHEDULED_LANGUAGES, "en": "English"}
    assert len(expected_names) == 23, "Expected English plus 22 Scheduled Languages"
    assert len(languages) == len(expected_names)

    codes = [entry.get("code") for entry in languages if isinstance(entry, dict)]
    assert len(codes) == len(set(codes)), "Language codes must be unique"
    assert set(codes) == set(expected_names)

    bhashini_codes: set[str] = set()
    web_speech_codes: set[str] = set()
    for entry in languages:
        assert isinstance(entry, dict)
        assert set(entry) == LANGUAGE_FIELDS, f"Unexpected field set for {entry.get('code')}"

        code = entry["code"]
        assert isinstance(code, str) and re.fullmatch(r"[a-z]{2,3}", code), code
        assert entry["english_name"] == expected_names[code]
        assert isinstance(entry["native_name"], str) and entry["native_name"].strip()
        assert isinstance(entry["script"], str) and re.fullmatch(
            r"[A-Z][a-z]{3}", entry["script"]
        ), f"Script must be an ISO 15924 code for {code}"

        bhashini_code = entry["bhashini_code"]
        assert isinstance(bhashini_code, str) and bhashini_code
        assert bhashini_code not in bhashini_codes, f"Duplicate BHASHINI code for {code}"
        bhashini_codes.add(bhashini_code)

        web_speech_code = entry["web_speech_code"]
        assert isinstance(web_speech_code, str) and re.fullmatch(
            r"[a-z]{2,3}-[A-Z]{2}", web_speech_code
        ), f"web_speech_code must be a BCP 47 tag for {code}"
        assert web_speech_code == f"{code}-IN", web_speech_code
        assert web_speech_code not in web_speech_codes
        web_speech_codes.add(web_speech_code)

        assert isinstance(entry["rtl"], bool), f"rtl must be boolean for {code}"
        assert entry["rtl"] is (code in RTL_LANGUAGE_CODES), f"Wrong rtl flag for {code}"

        expected_tier = "core" if code in {"en", "hi", "ta"} else "lazy"
        assert entry["tier"] == expected_tier, f"Wrong tier for {code}"

    assert len(bhashini_codes) == 23
    assert len(web_speech_codes) == 23
