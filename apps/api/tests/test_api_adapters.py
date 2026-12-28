"""Phase 2 tests for BHASHINI and LLM adapters, retries, and fallbacks."""

from __future__ import annotations

import base64
import io
import json
import wave
from collections.abc import Callable
from typing import cast

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.adapters.bhashini import (
    SILENT_WAV_BASE64,
    AsrResult,
    BhashiniAdapter,
    BhashiniAdapterError,
    HttpBhashiniAdapter,
    MockBhashiniAdapter,
    TranslationResult,
    TransliterationResult,
    TtsResult,
    get_bhashini_adapter,
)
from app.adapters.llm import (
    MockLLMAdapter,
    OpenAICompatibleLLMAdapter,
    get_llm_adapter,
)
from app.adapters.llm_base import (
    DEGRADED_FOLLOW_UP,
    ExplanationResult,
    ExtractionResult,
    LLMAdapter,
    LLMAdapterError,
    build_fallback_explanation,
    degraded_follow_up,
    sanitize_extracted_fields,
)
from app.config import Settings

EXPLAIN_RESULT: dict[str, object] = {
    "scheme_id": "pm-kisan",
    "slug": "pm-kisan",
    "status": "NOT_ELIGIBLE",
    "confidence": 0.6,
    "reasons_passed": ["Age is 18 or older."],
    "reasons_failed": ["Occupation is not farmer."],
    "missing_fields": ["district"],
    "estimated_annual_benefit_inr": 6000,
    "mutually_exclusive_conflicts": [],
    "source_url": "https://pmkisan.gov.in/",
    "last_verified": "2026-12-28",
    "needs_verification": True,
}

EXPLAIN_RESULT_EN = (
    "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN): One or more rule checks did not pass.\n"
    "Reasons in favour:\n"
    "- Age is 18 or older.\n"
    "Reasons against:\n"
    "- Occupation is not farmer.\n"
    "Information still needed:\n"
    "- district"
)


class FailingBhashiniAdapter(BhashiniAdapter):
    """Adapter double whose every upstream call fails."""

    def asr(self, audio_base64: str, source_lang: str) -> AsrResult:
        raise BhashiniAdapterError("asr upstream unavailable")

    def translate(self, text: str, source_lang: str, target_lang: str) -> TranslationResult:
        raise BhashiniAdapterError("translation upstream unavailable")

    def tts(self, text: str, target_lang: str) -> TtsResult:
        raise BhashiniAdapterError("tts upstream unavailable")

    def transliterate(self, text: str, source_lang: str, target_lang: str) -> TransliterationResult:
        raise BhashiniAdapterError("transliteration upstream unavailable")


class ExplodingLLMAdapter(LLMAdapter):
    """Adapter double simulating a transport failure."""

    def extract_profile_fields(
        self, text: str, current_profile: dict[str, object], lang: str
    ) -> ExtractionResult:
        raise LLMAdapterError("provider unreachable")

    def explain_result(
        self, evaluation_result: dict[str, object], scheme_title: str, lang: str
    ) -> ExplanationResult:
        raise LLMAdapterError("provider unreachable")


class StaticLLMAdapter(LLMAdapter):
    """Adapter double returning fixed extraction and explanation results."""

    def __init__(self, extraction: ExtractionResult, explanation: ExplanationResult) -> None:
        self.extraction = extraction
        self.explanation = explanation

    def extract_profile_fields(
        self, text: str, current_profile: dict[str, object], lang: str
    ) -> ExtractionResult:
        return self.extraction

    def explain_result(
        self, evaluation_result: dict[str, object], scheme_title: str, lang: str
    ) -> ExplanationResult:
        return self.explanation


def _chat_response(content: str) -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})


def _mock_openai_adapter(
    responses: list[str],
    seen_requests: list[dict[str, object]] | None = None,
) -> OpenAICompatibleLLMAdapter:
    """Build an OpenAI-compatible adapter backed by a scripted mock transport."""

    remaining = list(responses)

    def handler(request: httpx.Request) -> httpx.Response:
        body = cast(dict[str, object], json.loads(request.content))
        if seen_requests is not None:
            seen_requests.append(
                {
                    "url": str(request.url),
                    "authorization": request.headers.get("authorization"),
                    "body": body,
                }
            )
        if not remaining:
            return _chat_response("[]")
        return _chat_response(remaining.pop(0))

    client = httpx.Client(transport=httpx.MockTransport(handler))
    return OpenAICompatibleLLMAdapter(
        base_url="https://llm.example.test/v1",
        api_key="test-key",
        model="test-model",
        client=client,
    )


# --------------------------------------------------------------------------- BHASHINI


def test_mock_bhashini_adapter_is_deterministic_and_returns_valid_wav() -> None:
    adapter = MockBhashiniAdapter()

    asr = adapter.asr("Zm9v", "hi")
    assert asr.text.startswith("[mock asr]")
    assert asr.language == "hi"
    assert asr.degraded is False

    translated = adapter.translate("Good morning", "en", "hi")
    assert translated.translated_text == "[mock translate en->hi] Good morning"
    assert translated.source_lang == "en"
    assert translated.target_lang == "hi"

    transliterated = adapter.transliterate("Good morning", "en", "hi")
    assert transliterated.transliterated_text == "[mock transliterate en->hi] Good morning"

    spoken = adapter.tts("नमस्ते", "hi")
    assert spoken.audio_base64 == SILENT_WAV_BASE64
    assert spoken.audio_mime_type == "audio/wav"
    raw = base64.b64decode(spoken.audio_base64)
    assert raw[:4] == b"RIFF"
    assert raw[8:12] == b"WAVE"
    with wave.open(io.BytesIO(raw), "rb") as wav_file:
        assert wav_file.getnchannels() == 1
        assert wav_file.getsampwidth() == 2
        assert wav_file.getframerate() == 8000
        assert wav_file.getnframes() == 800
        assert wav_file.readframes(800) == b"\x00\x00" * 800

    with pytest.raises(BhashiniAdapterError):
        adapter.asr("   ", "en")


def test_bhashini_factory_requires_explicit_provider_configuration(
    settings_factory: Callable[..., Settings],
) -> None:
    mock_in_mock_mode = get_bhashini_adapter(
        settings_factory(mock_mode=True, bhashini_user_id="user", bhashini_api_key="key")
    )
    assert isinstance(mock_in_mock_mode, MockBhashiniAdapter)

    mock_without_keys = get_bhashini_adapter(
        settings_factory(mock_mode=False, bhashini_user_id="", bhashini_api_key="")
    )
    assert isinstance(mock_without_keys, MockBhashiniAdapter)

    http_adapter = get_bhashini_adapter(
        settings_factory(mock_mode=False, bhashini_user_id="user-id", bhashini_api_key="key")
    )
    assert isinstance(http_adapter, HttpBhashiniAdapter)
    if isinstance(http_adapter, HttpBhashiniAdapter):
        http_adapter.close()


def test_http_bhashini_adapter_calls_pipeline_and_wraps_errors() -> None:
    seen: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = cast(dict[str, object], json.loads(request.content))
        seen.append({"url": str(request.url), "body": body, "headers": dict(request.headers)})
        if request.url.path.endswith("/getModelsPipeline"):
            task_type = body["pipelineTasks"][0]["taskType"]  # type: ignore[index]
            return httpx.Response(
                200,
                json={
                    "pipelineInferenceAPIEndPoint": {
                        "callbackUrl": "https://inference.example.test/infer",
                        "inferenceApiKey": {"name": "Authorization", "value": "Bearer token"},
                    },
                    "pipelineResponseConfig": [{"config": [{"serviceId": f"service-{task_type}"}]}],
                },
            )
        task_type = body["pipelineTasks"][0]["taskType"]  # type: ignore[index]
        outputs: dict[str, dict[str, object]] = {
            "asr": {"source": "transcribed speech"},
            "translation": {"target": "अनुवादित पाठ"},
            "tts": {"audio": {"audioContent": "QUJD"}},
            "transliteration": {"transliteratedText": "ट्रांसलिटरेटेड"},
        }
        return httpx.Response(200, json={"pipelineResponse": [{"output": [outputs[task_type]]}]})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    adapter = HttpBhashiniAdapter(user_id="user-id", api_key="api-key", client=client)

    asr = adapter.asr("YXVkaW8=", "hi")
    assert asr.text == "transcribed speech"
    assert asr.language == "hi"

    translated = adapter.translate("hello", "en", "hi")
    assert translated.translated_text == "अनुवादित पाठ"
    assert translated.target_lang == "hi"

    spoken = adapter.tts("hello", "en")
    assert spoken.audio_base64 == "QUJD"
    assert spoken.audio_mime_type == "audio/wav"

    transliterated = adapter.transliterate("hello", "en", "hi")
    assert transliterated.transliterated_text == "ट्रांसलिटरेटेड"

    assert len(seen) == 8
    config_request = seen[0]
    assert (
        config_request["url"]
        == "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline"
    )
    assert config_request["headers"]["userid"] == "user-id"
    assert config_request["headers"]["ulcaapikey"] == "api-key"
    inference_request = seen[1]
    assert inference_request["url"] == "https://inference.example.test/infer"
    assert inference_request["headers"]["authorization"] == "Bearer token"
    assert inference_request["body"]["inputData"] == {"audio": {"audioContent": "YXVkaW8="}}

    def failing_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"error": "unavailable"})

    failing = HttpBhashiniAdapter(
        user_id="user-id",
        api_key="super-secret-key",
        client=httpx.Client(transport=httpx.MockTransport(failing_handler)),
    )
    with pytest.raises(BhashiniAdapterError) as exc_info:
        failing.translate("hello", "en", "hi")
    assert "super-secret-key" not in str(exc_info.value)

    def malformed_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"unexpected": True})

    malformed = HttpBhashiniAdapter(
        user_id="user-id",
        api_key="api-key",
        client=httpx.Client(transport=httpx.MockTransport(malformed_handler)),
    )
    with pytest.raises(BhashiniAdapterError):
        malformed.translate("hello", "en", "hi")


def test_voice_endpoints_use_mock_adapter_by_default(client: TestClient) -> None:
    asr = client.post("/api/v1/voice/asr", json={"audio_base64": "Zm9v", "source_lang": "hi"})
    assert asr.status_code == 200
    asr_data = asr.json()
    assert asr_data["text"].startswith("[mock asr]")
    assert asr_data["language"] == "hi"
    assert asr_data["degraded"] is False
    assert asr_data["fallback_mode"] is None

    tts = client.post("/api/v1/voice/tts", json={"text": "नमस्ते", "target_lang": "hi"})
    assert tts.status_code == 200
    tts_data = tts.json()
    assert tts_data["audio_base64"] == SILENT_WAV_BASE64
    assert tts_data["audio_mime_type"] == "audio/wav"
    assert tts_data["language"] == "hi"
    assert tts_data["degraded"] is False

    translated = client.post(
        "/api/v1/voice/translate",
        json={"text": "Good morning", "source_lang": "en", "target_lang": "hi"},
    )
    assert translated.status_code == 200
    translated_data = translated.json()
    assert translated_data["translated_text"] == "[mock translate en->hi] Good morning"
    assert translated_data["source_lang"] == "en"
    assert translated_data["target_lang"] == "hi"
    assert translated_data["degraded"] is False

    assert (
        client.post(
            "/api/v1/voice/asr", json={"audio_base64": "Zm9v", "source_lang": "zz"}
        ).status_code
        == 422
    )
    assert (
        client.post("/api/v1/voice/asr", json={"audio_base64": "", "source_lang": "en"}).status_code
        == 422
    )
    assert (
        client.post("/api/v1/voice/tts", json={"text": "hi", "target_lang": "zz"}).status_code
        == 422
    )


def test_voice_endpoints_degrade_to_browser_web_speech_on_failure(
    app_factory: Callable[..., FastAPI],
) -> None:
    application = app_factory(bhashini_adapter=FailingBhashiniAdapter())
    with TestClient(application) as client:
        asr = client.post("/api/v1/voice/asr", json={"audio_base64": "Zm9v", "source_lang": "hi"})
        assert asr.status_code == 200
        assert asr.json() == {
            "text": "",
            "language": "hi",
            "degraded": True,
            "fallback_mode": "browser_web_speech",
        }

        tts = client.post("/api/v1/voice/tts", json={"text": "नमस्ते", "target_lang": "hi"})
        assert tts.status_code == 200
        assert tts.json() == {
            "audio_base64": "",
            "audio_mime_type": "audio/wav",
            "language": "hi",
            "degraded": True,
            "fallback_mode": "browser_web_speech",
        }

        translated = client.post(
            "/api/v1/voice/translate",
            json={"text": "Good morning", "source_lang": "en", "target_lang": "hi"},
        )
        assert translated.status_code == 200
        assert translated.json() == {
            "translated_text": "",
            "source_lang": "en",
            "target_lang": "hi",
            "degraded": True,
            "fallback_mode": "browser_web_speech",
        }


# --------------------------------------------------------------------------- mock LLM


def test_mock_llm_extracts_english_profile_fields() -> None:
    adapter = MockLLMAdapter()
    result = adapter.extract_profile_fields(
        (
            "I am a 35 years old female farmer from Lucknow, Uttar Pradesh with 2 acres of "
            "land. My annual income is ₹1,20,000, I have a BPL ration card, "
            "a bank account and DBT is enabled."
        ),
        {},
        "en",
    )
    assert result.degraded is False
    assert result.follow_up_question is None
    assert result.extracted_fields == {
        "age": 35,
        "state": "UP",
        "gender": "female",
        "occupation": "farmer",
        "district": "Lucknow",
        "land_holding_hectares": 0.8094,
        "annual_income_inr": 120000,
        "annual_income_range": "1_to_2_5_lakh",
        "ration_card_type": "BPL",
        "has_bank_account": True,
        "is_dbt_enabled": True,
    }


def test_mock_llm_extracts_hindi_profile_fields() -> None:
    adapter = MockLLMAdapter()
    text = (
        "मेरी उम्र 65 वर्ष है, मैं उत्तर प्रदेश में रहने वाली महिला हूँ, "
        "ग्रामीण क्षेत्र में रहती हूँ, बीपीएल राशन कार्ड है, "
        "वार्षिक आय ₹40,000 है, बैंक खाता है और DBT सक्षम है।"
    )
    result = adapter.extract_profile_fields(text, {}, "hi")
    assert result.degraded is False
    assert result.extracted_fields == {
        "age": 65,
        "state": "UP",
        "gender": "female",
        "area_type": "rural",
        "ration_card_type": "BPL",
        "annual_income_inr": 40000,
        "annual_income_range": "below_1_lakh",
        "has_bank_account": True,
        "is_dbt_enabled": True,
    }


def test_mock_llm_detects_negative_and_student_signals() -> None:
    adapter = MockLLMAdapter()
    result = adapter.extract_profile_fields(
        "I am a 20 year old male student from UP. I do not have a bank account and no DBT.",
        {},
        "en",
    )
    assert result.extracted_fields["occupation"] == "student"
    assert result.extracted_fields["is_student"] is True
    assert result.extracted_fields["has_bank_account"] is False
    assert result.extracted_fields["is_dbt_enabled"] is False


def test_sanitize_extracted_fields_drops_unknown_and_invalid_values() -> None:
    sanitized = sanitize_extracted_fields(
        {
            "age": 30,
            "state": "UP",
            "aadhaar_number": "123456789012",
            "bank_account_number": "9988776655443322",
            "gender": "invalid",
            "annual_income_inr": "a lot",
            "district": None,
        }
    )
    assert sanitized.fields == {"age": 30, "state": "UP"}
    assert sanitized.unknown_keys == ("aadhaar_number", "bank_account_number")
    assert sanitized.rejected_keys == ("annual_income_inr", "gender")


def test_mock_llm_explanation_is_grounded_and_localized() -> None:
    adapter = MockLLMAdapter()
    english = adapter.explain_result(
        EXPLAIN_RESULT, "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)", "en"
    )
    assert english.degraded is False
    assert english.explanation == EXPLAIN_RESULT_EN
    assert "6000" not in english.explanation

    hindi = adapter.explain_result(EXPLAIN_RESULT, "पीएम-किसान", "hi")
    assert hindi.explanation == "\n".join(
        [
            "पीएम-किसान: एक या अधिक नियम जाँच पूरे नहीं हुए।",
            "पक्ष में कारण:",
            "- Age is 18 or older.",
            "विपक्ष में कारण:",
            "- Occupation is not farmer.",
            "अभी आवश्यक जानकारी:",
            "- district",
        ]
    )

    eligible = {
        **EXPLAIN_RESULT,
        "status": "ELIGIBLE",
        "confidence": 1.0,
        "reasons_failed": [],
        "missing_fields": [],
    }
    fallback = build_fallback_explanation(eligible, "PM-KISAN", "en")
    assert fallback == (
        "PM-KISAN: All rule checks passed.\nReasons in favour:\n- Age is 18 or older."
    )


# --------------------------------------------------------------------------- OpenAI-compatible LLM


def test_llm_adapter_retries_once_on_invalid_json_then_succeeds() -> None:
    seen: list[dict[str, object]] = []
    adapter = _mock_openai_adapter(
        ["this is not json", json.dumps({"fields": {"age": 40, "state": "UP"}})], seen
    )
    result = adapter.extract_profile_fields("I am 40 and live in UP", {}, "en")
    assert result.degraded is False
    assert result.follow_up_question is None
    assert result.extracted_fields == {"age": 40, "state": "UP"}
    assert len(seen) == 2
    assert seen[0]["url"] == "https://llm.example.test/v1/chat/completions"
    assert seen[0]["authorization"] == "Bearer test-key"
    first_body = cast(dict[str, object], seen[0]["body"])
    assert first_body["model"] == "test-model"
    messages = cast(list[dict[str, str]], first_body["messages"])
    assert messages[0]["role"] == "system"
    assert "Never decide eligibility" in messages[0]["content"]
    second_messages = cast(
        list[dict[str, str]], cast(dict[str, object], seen[1]["body"])["messages"]
    )
    assert len(second_messages) == 4
    assert second_messages[2]["role"] == "assistant"
    assert "invalid" in second_messages[3]["content"].lower()


def test_llm_adapter_retries_on_pii_or_schema_violation_then_succeeds() -> None:
    first = json.dumps({"fields": {"age": 40, "aadhaar_number": "123456789012"}})
    second = json.dumps({"fields": {"age": 40}})
    adapter = _mock_openai_adapter([first, second])
    result = adapter.extract_profile_fields("I am 40", {}, "en")
    assert result.degraded is False
    assert result.extracted_fields == {"age": 40}
    assert "aadhaar_number" not in result.extracted_fields


def test_llm_adapter_degrades_cleanly_after_second_invalid_response() -> None:
    bad = json.dumps({"fields": {"age": 40, "aadhaar_number": "123456789012"}})
    adapter = _mock_openai_adapter([bad, bad])
    result = adapter.extract_profile_fields("I am 40", {}, "hi")
    assert result.degraded is True
    assert result.follow_up_question == DEGRADED_FOLLOW_UP["hi"]
    # PII and unknown keys are always dropped, even on the degraded path.
    assert result.extracted_fields == {"age": 40}
    assert "aadhaar_number" not in result.extracted_fields

    invalid_shape = _mock_openai_adapter(["[]", "[]"])
    shape_result = invalid_shape.extract_profile_fields("hello", {}, "en")
    assert shape_result.degraded is True
    assert shape_result.extracted_fields == {}
    assert shape_result.follow_up_question == degraded_follow_up("en")


def test_llm_adapter_degrades_when_field_values_fail_schema() -> None:
    bad_values = json.dumps({"fields": {"age": 999, "gender": "maybe", "state": "UP"}})
    adapter = _mock_openai_adapter([bad_values, bad_values])
    result = adapter.extract_profile_fields("hello", {}, "en")
    assert result.degraded is True
    assert result.follow_up_question is not None
    assert result.extracted_fields == {"state": "UP"}


def test_llm_adapter_wraps_transport_errors_without_leaking_key() -> None:
    def failing_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"error": "boom"})

    client = httpx.Client(transport=httpx.MockTransport(failing_handler))
    adapter = OpenAICompatibleLLMAdapter(
        base_url="https://llm.example.test/v1",
        api_key="top-secret-api-key",
        model="test-model",
        client=client,
    )
    with pytest.raises(LLMAdapterError) as exc_info:
        adapter.extract_profile_fields("hello", {}, "en")
    assert "top-secret-api-key" not in str(exc_info.value)

    with pytest.raises(LLMAdapterError):
        adapter.explain_result(EXPLAIN_RESULT, "PM-KISAN", "en")


def test_llm_adapter_explain_retries_and_falls_back() -> None:
    retry_adapter = _mock_openai_adapter(
        ["not json", json.dumps({"explanation": "Grounded explanation."})]
    )
    explained = retry_adapter.explain_result(EXPLAIN_RESULT, "PM-KISAN", "en")
    assert explained.degraded is False
    assert explained.explanation == "Grounded explanation."

    title = "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)"
    fallback_adapter = _mock_openai_adapter(["not json", "still not json"])
    fallback = fallback_adapter.explain_result(EXPLAIN_RESULT, title, "en")
    assert fallback.degraded is True
    assert fallback.explanation == EXPLAIN_RESULT_EN

    empty_adapter = _mock_openai_adapter(
        [json.dumps({"explanation": ""}), json.dumps({"explanation": ""})]
    )
    empty = empty_adapter.explain_result(EXPLAIN_RESULT, title, "en")
    assert empty.degraded is True
    assert empty.explanation == EXPLAIN_RESULT_EN


def test_llm_factory_requires_explicit_provider_configuration(
    settings_factory: Callable[..., Settings],
) -> None:
    mock_in_mock_mode = get_llm_adapter(
        settings_factory(
            mock_mode=True,
            llm_provider="openai_compatible",
            llm_base_url="https://llm.example.test/v1",
            llm_model="test-model",
            llm_api_key="key",
        )
    )
    assert isinstance(mock_in_mock_mode, MockLLMAdapter)

    mock_provider = get_llm_adapter(
        settings_factory(
            mock_mode=False,
            llm_provider="mock",
            llm_base_url="https://llm.example.test/v1",
            llm_model="test-model",
        )
    )
    assert isinstance(mock_provider, MockLLMAdapter)

    missing_model = get_llm_adapter(
        settings_factory(mock_mode=False, llm_provider="openai_compatible", llm_model="")
    )
    assert isinstance(missing_model, MockLLMAdapter)

    configured = get_llm_adapter(
        settings_factory(
            mock_mode=False,
            llm_provider="openai_compatible",
            llm_base_url="https://llm.example.test/v1",
            llm_model="test-model",
            llm_api_key="key",
        )
    )
    assert isinstance(configured, OpenAICompatibleLLMAdapter)
    if isinstance(configured, OpenAICompatibleLLMAdapter):
        configured.close()


# --------------------------------------------------------------------------- LLM endpoints


def test_intake_extract_degrades_cleanly_when_llm_adapter_raises(
    app_factory: Callable[..., FastAPI],
) -> None:
    application = app_factory(llm_adapter=ExplodingLLMAdapter())
    with TestClient(application) as client:
        response = client.post(
            "/api/v1/intake/extract",
            json={"text": "I am 40 years old", "lang": "en"},
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["extracted_fields"] == {}
        assert payload["merged_profile"] == {}
        assert payload["degraded"] is True
        assert payload["follow_up_question"] == DEGRADED_FOLLOW_UP["en"]
        assert payload["next_question"]["field"] == "age"
        assert payload["progress_percent"] == 0

        hindi = client.post(
            "/api/v1/intake/extract",
            json={"text": "मेरी उम्र 40 वर्ष है", "lang": "hi"},
        ).json()
        assert hindi["degraded"] is True
        assert hindi["follow_up_question"] == DEGRADED_FOLLOW_UP["hi"]
        assert hindi["next_question"]["field"] == "age"
        assert hindi["next_question"]["skip_label"] == "अभी छोड़ें"


def test_intake_extract_handles_invalid_llm_output_and_drops_invalid_types(
    app_factory: Callable[..., FastAPI],
) -> None:
    invalid_output_adapter = _mock_openai_adapter(["oops", "still {broken"])
    application = app_factory(llm_adapter=invalid_output_adapter)
    with TestClient(application) as client:
        payload = client.post(
            "/api/v1/intake/extract",
            json={"text": "I am 40 years old", "lang": "en"},
        ).json()
    assert payload["degraded"] is True
    assert payload["follow_up_question"] == DEGRADED_FOLLOW_UP["en"]
    assert payload["extracted_fields"] == {}
    assert payload["next_question"]["field"] == "age"

    # Schema-valid JSON whose age is a float passes JSON Schema integer checks
    # in some validators, but the strict Pydantic profile rejects it.
    static = StaticLLMAdapter(
        ExtractionResult(extracted_fields={"age": 30.0, "state": "UP", "gender": "female"}),
        ExplanationResult(explanation="ok"),
    )
    typed_application = app_factory(llm_adapter=static)
    with TestClient(typed_application) as client:
        typed_payload = client.post(
            "/api/v1/intake/extract",
            json={"text": "hello", "current_profile": {"district": "Lucknow"}},
        ).json()
    assert typed_payload["extracted_fields"] == {"state": "UP", "gender": "female"}
    assert typed_payload["merged_profile"] == {
        "district": "Lucknow",
        "state": "UP",
        "gender": "female",
    }


def test_explain_falls_back_to_deterministic_reasons_on_adapter_failure(
    app_factory: Callable[..., FastAPI],
) -> None:
    failing_application = app_factory(llm_adapter=ExplodingLLMAdapter())
    with TestClient(failing_application) as client:
        response = client.post(
            "/api/v1/explain", json={"evaluation_result": EXPLAIN_RESULT, "lang": "en"}
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["degraded"] is True
        assert payload["scheme_title"] == "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)"
        assert payload["status"] == "NOT_ELIGIBLE"
        assert payload["explanation"] == EXPLAIN_RESULT_EN

    invalid_output_adapter = _mock_openai_adapter(["not json", "still not json"])
    invalid_application = app_factory(llm_adapter=invalid_output_adapter)
    with TestClient(invalid_application) as client:
        invalid = client.post(
            "/api/v1/explain", json={"evaluation_result": EXPLAIN_RESULT, "lang": "hi"}
        ).json()
    assert invalid["degraded"] is True
    assert invalid["explanation"].startswith(
        "प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान): एक या अधिक नियम जाँच पूरे नहीं हुए।"
    )
    assert "- Occupation is not farmer." in invalid["explanation"]
    assert "- district" in invalid["explanation"]
