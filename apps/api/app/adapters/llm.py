"""Provider-agnostic language-model adapters.

Adapters only propose profile fields (validated against ``profile.schema.json``)
or explain an already-decided deterministic result. The optional
OpenAI-compatible client supports one validation retry, then degrades cleanly.
"""

from __future__ import annotations

import json
from functools import cache

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from ..config import Settings, get_settings
from ..rules_engine.loader import schema_dir
from ..services.privacy import redact_pii
from .llm_base import (
    ExplanationResult,
    ExtractionResult,
    LLMAdapter,
    LLMAdapterError,
    ProfileFieldValue,
    build_fallback_explanation,
    degraded_follow_up,
    parse_json_object,
    sanitize_extracted_fields,
)
from .mock_llm import MockLLMAdapter

EXPLANATION_SYSTEM_PROMPT = (
    "You explain a deterministic eligibility result produced by the YojanaSetu rules engine. "
    "You must not decide, change, or override eligibility. Use only the supplied scheme_title, "
    "status, passed reasons, failed reasons, and missing fields. Do not add facts, amounts, "
    "deadlines, documents, legal claims, or promises. Write in Hindi when language is 'hi'; "
    "otherwise write in English. Return only one JSON object of the shape "
    '{"explanation": "..."} with no extra keys.'
)


@cache
def _compact_profile_schema() -> str:
    path = schema_dir() / "profile.schema.json"
    with path.open(encoding="utf-8") as handle:
        data = json.load(handle)
    properties = data.get("properties", {}) if isinstance(data, dict) else {}
    compact: dict[str, object] = {}
    if isinstance(properties, dict):
        for name, definition in properties.items():
            if not isinstance(definition, dict):
                continue
            allowed: dict[str, object] = {}
            for key in ("type", "enum", "minimum", "maximum", "pattern", "minLength", "maxLength"):
                if key in definition:
                    allowed[key] = definition[key]
            compact[str(name)] = allowed
    return json.dumps(compact, ensure_ascii=True, sort_keys=True, separators=(",", ":"))


@cache
def _extraction_system_prompt() -> str:
    return (
        "You extract non-PII eligibility profile fields from a citizen's message for "
        "YojanaSetu. Return only one JSON object of the shape {\"fields\": {...}} with no "
        "extra keys. Use only the fields and value constraints in this schema:\n"
        f"{_compact_profile_schema()}\n"
        "Never output Aadhaar numbers, PAN, bank account numbers, phone numbers, names, "
        "addresses, or any key not in the schema. Only include values explicitly stated by "
        "the citizen; do not guess. If nothing is stated, return {\"fields\": {}}. Never "
        "decide eligibility."
    )


class _RawExtractionPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fields: dict[str, object]


class _RawExplanationPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    explanation: str = Field(min_length=1)


def _evaluate_extraction_content(
    content: str,
) -> tuple[dict[str, ProfileFieldValue], list[str]]:
    """Parse, schema-check, and sanitize one model extraction response."""

    try:
        raw = parse_json_object(content)
    except ValueError:
        return {}, ["response was not valid JSON"]
    try:
        payload = _RawExtractionPayload.model_validate(raw)
    except ValidationError:
        return {}, ['response did not match the object shape {"fields": {...}}']
    sanitized = sanitize_extracted_fields(payload.fields)
    issues: list[str] = []
    if sanitized.unknown_keys:
        names = ", ".join(key[:40] for key in sanitized.unknown_keys)
        issues.append(f"disallowed or unknown fields: {names}")
    if sanitized.rejected_keys:
        names = ", ".join(key[:40] for key in sanitized.rejected_keys)
        issues.append(f"fields failed profile schema validation: {names}")
    return sanitized.fields, issues


class OpenAICompatibleLLMAdapter(LLMAdapter):
    """Optional client for any OpenAI-compatible ``/chat/completions`` endpoint."""

    def __init__(
        self,
        *,
        base_url: str,
        api_key: str = "",
        model: str,
        timeout_seconds: float = 20.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._model = model
        self._owns_client = client is None
        self._client = client or httpx.Client(timeout=timeout_seconds)

    def close(self) -> None:
        """Close the HTTP client when this adapter created it."""

        if self._owns_client:
            self._client.close()

    def _chat(self, messages: list[dict[str, str]]) -> str:
        if not self._base_url or not self._model:
            raise LLMAdapterError("Language-model adapter is not configured")
        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        try:
            response = self._client.post(
                f"{self._base_url}/chat/completions",
                headers=headers,
                json={
                    "model": self._model,
                    "messages": messages,
                    "temperature": 0.0,
                    "stream": False,
                },
            )
            response.raise_for_status()
            data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise LLMAdapterError("Language-model request failed") from exc
        try:
            content = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMAdapterError("Language-model response was missing message content") from exc
        if not isinstance(content, str):
            raise LLMAdapterError("Language-model response content was not text")
        return content

    def extract_profile_fields(
        self, text: str, current_profile: dict[str, object], lang: str
    ) -> ExtractionResult:
        user_payload = json.dumps(
            {"language": lang, "current_profile": current_profile, "text": redact_pii(text)},
            ensure_ascii=False,
        )
        messages: list[dict[str, str]] = [
            {"role": "system", "content": _extraction_system_prompt()},
            {"role": "user", "content": user_payload},
        ]
        for attempt in range(2):
            content = self._chat(messages)
            fields, issues = _evaluate_extraction_content(content)
            if not issues:
                return ExtractionResult(extracted_fields=fields, degraded=False)
            if attempt == 0:
                messages = [
                    *messages,
                    {"role": "assistant", "content": content},
                    {
                        "role": "user",
                        "content": (
                            "Your previous response was invalid: "
                            + "; ".join(issues)
                            + '. Return only one JSON object {"fields": {...}} using valid '
                            "profile fields. Do not include PII or unknown keys."
                        ),
                    },
                ]
                continue
            return ExtractionResult(
                extracted_fields=fields,
                degraded=True,
                follow_up_question=degraded_follow_up(lang),
            )
        return ExtractionResult(
            extracted_fields={}, degraded=True, follow_up_question=degraded_follow_up(lang)
        )

    def explain_result(
        self, evaluation_result: dict[str, object], scheme_title: str, lang: str
    ) -> ExplanationResult:
        trimmed = {
            "status": evaluation_result.get("status"),
            "reasons_passed": evaluation_result.get("reasons_passed"),
            "reasons_failed": evaluation_result.get("reasons_failed"),
            "missing_fields": evaluation_result.get("missing_fields"),
        }
        user_payload = json.dumps(
            {
                "language": lang,
                "scheme_title": scheme_title,
                "evaluation_result": trimmed,
            },
            ensure_ascii=False,
        )
        messages: list[dict[str, str]] = [
            {"role": "system", "content": EXPLANATION_SYSTEM_PROMPT},
            {"role": "user", "content": user_payload},
        ]
        for attempt in range(2):
            content = self._chat(messages)
            try:
                raw = parse_json_object(content)
                payload = _RawExplanationPayload.model_validate(raw)
                explanation = payload.explanation.strip()
                if not explanation:
                    raise ValueError("explanation was empty")
                return ExplanationResult(explanation=explanation, degraded=False)
            except ValueError:
                if attempt == 0:
                    messages = [
                        *messages,
                        {"role": "assistant", "content": content},
                        {
                            "role": "user",
                            "content": (
                                "Your previous response was invalid. Return only one JSON "
                                'object {"explanation": "..."} grounded in the supplied '
                                "deterministic reasons."
                            ),
                        },
                    ]
                    continue
                return ExplanationResult(
                    explanation=build_fallback_explanation(
                        evaluation_result, scheme_title, lang
                    ),
                    degraded=True,
                )
        return ExplanationResult(
            explanation=build_fallback_explanation(evaluation_result, scheme_title, lang),
            degraded=True,
        )


def get_llm_adapter(settings: Settings | None = None) -> LLMAdapter:
    """Return the mock extractor unless a provider is explicitly configured."""

    resolved = settings or get_settings()
    provider = resolved.llm_provider.strip().lower()
    if (
        resolved.mock_mode
        or provider in ("", "mock", "none")
        or not resolved.llm_base_url.strip()
        or not resolved.llm_model.strip()
    ):
        return MockLLMAdapter()
    return OpenAICompatibleLLMAdapter(
        base_url=resolved.llm_base_url,
        api_key=resolved.llm_api_key,
        model=resolved.llm_model,
    )


__all__ = [
    "EXPLANATION_SYSTEM_PROMPT",
    "ExplanationResult",
    "ExtractionResult",
    "LLMAdapter",
    "LLMAdapterError",
    "MockLLMAdapter",
    "OpenAICompatibleLLMAdapter",
    "ProfileFieldValue",
    "build_fallback_explanation",
    "get_llm_adapter",
    "sanitize_extracted_fields",
]
