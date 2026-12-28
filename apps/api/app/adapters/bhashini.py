"""Provider-agnostic BHASHINI voice and translation adapters.

The mock adapter is deterministic and offline-safe for local development and
tests. The HTTP adapter is an optional scaffold wired to BHASHINI credentials
through settings; it is never required for eligibility evaluation.
"""

from __future__ import annotations

import base64
import struct
from abc import ABC, abstractmethod

import httpx
from pydantic import BaseModel, ConfigDict

from ..config import Settings, get_settings

FALLBACK_MODE = "browser_web_speech"


class BhashiniAdapterError(RuntimeError):
    """Raised when the optional BHASHINI upstream request fails."""


class AsrResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str
    language: str
    degraded: bool = False
    fallback_mode: str | None = None


class TranslationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    translated_text: str
    source_lang: str
    target_lang: str
    degraded: bool = False
    fallback_mode: str | None = None


class TtsResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    audio_base64: str
    audio_mime_type: str
    language: str
    degraded: bool = False
    fallback_mode: str | None = None


class TransliterationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    transliterated_text: str
    source_lang: str
    target_lang: str
    degraded: bool = False
    fallback_mode: str | None = None


def _silent_wav_base64(duration_ms: int = 100, sample_rate: int = 8000) -> str:
    """Return base64 for a minimal valid mono 16-bit PCM silent WAV file."""

    frame_count = int(sample_rate * duration_ms / 1000)
    pcm = b"\x00\x00" * frame_count
    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + len(pcm),
        b"WAVE",
        b"fmt ",
        16,
        1,
        1,
        sample_rate,
        sample_rate * 2,
        2,
        16,
        b"data",
        len(pcm),
    )
    return base64.b64encode(header + pcm).decode("ascii")


SILENT_WAV_BASE64 = _silent_wav_base64()

_MOCK_TRANSCRIPTS: dict[str, str] = {
    "en": "I am 35 years old and live in Uttar Pradesh.",
    "hi": "मेरी उम्र 35 वर्ष है और मैं उत्तर प्रदेश में रहता हूँ।",
}


class BhashiniAdapter(ABC):
    """Interface for speech, translation, and transliteration providers."""

    @abstractmethod
    def asr(self, audio_base64: str, source_lang: str) -> AsrResult:
        """Transcribe base64 audio into text."""

    @abstractmethod
    def translate(self, text: str, source_lang: str, target_lang: str) -> TranslationResult:
        """Translate text from ``source_lang`` into ``target_lang``."""

    @abstractmethod
    def tts(self, text: str, target_lang: str) -> TtsResult:
        """Synthesize speech for ``text`` and return base64 audio."""

    @abstractmethod
    def transliterate(
        self, text: str, source_lang: str, target_lang: str
    ) -> TransliterationResult:
        """Transliterate text between scripts."""


class MockBhashiniAdapter(BhashiniAdapter):
    """Deterministic offline adapter used by default in local and test modes."""

    def asr(self, audio_base64: str, source_lang: str) -> AsrResult:
        if not audio_base64.strip():
            raise BhashiniAdapterError("Audio payload is empty")
        transcript = _MOCK_TRANSCRIPTS.get(
            source_lang, f"Mock transcript in {source_lang}."
        )
        return AsrResult(text=f"[mock asr] {transcript}", language=source_lang)

    def translate(self, text: str, source_lang: str, target_lang: str) -> TranslationResult:
        tagged = f"[mock translate {source_lang}->{target_lang}] {text}"
        return TranslationResult(
            translated_text=tagged,
            source_lang=source_lang,
            target_lang=target_lang,
        )

    def tts(self, text: str, target_lang: str) -> TtsResult:
        return TtsResult(
            audio_base64=SILENT_WAV_BASE64,
            audio_mime_type="audio/wav",
            language=target_lang,
        )

    def transliterate(
        self, text: str, source_lang: str, target_lang: str
    ) -> TransliterationResult:
        tagged = f"[mock transliterate {source_lang}->{target_lang}] {text}"
        return TransliterationResult(
            transliterated_text=tagged,
            source_lang=source_lang,
            target_lang=target_lang,
        )


class HttpBhashiniAdapter(BhashiniAdapter):
    """Optional BHASHINI ULCA pipeline client scaffold.

    Requests use the configured ``BHASHINI_USER_ID`` and ``BHASHINI_API_KEY``.
    Every transport, status, or response-shape failure is wrapped in
    :class:`BhashiniAdapterError` without exposing credentials or payloads.
    """

    CONFIG_PATH = "/ulca/apis/v0/model/getModelsPipeline"

    def __init__(
        self,
        user_id: str,
        api_key: str,
        *,
        base_url: str = "https://meity-auth.ulcacontrib.org",
        timeout_seconds: float = 15.0,
        client: httpx.Client | None = None,
    ) -> None:
        self._user_id = user_id
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._owns_client = client is None
        self._client = client or httpx.Client(timeout=timeout_seconds)

    def close(self) -> None:
        """Close the HTTP client when this adapter created it."""

        if self._owns_client:
            self._client.close()

    def _auth_headers(self) -> dict[str, str]:
        return {
            "userID": self._user_id,
            "ulcaApiKey": self._api_key,
            "Content-Type": "application/json",
        }

    @staticmethod
    def _json_object(response: httpx.Response) -> dict[str, object]:
        try:
            response.raise_for_status()
            data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise BhashiniAdapterError("BHASHINI upstream request failed") from exc
        if not isinstance(data, dict):
            raise BhashiniAdapterError("BHASHINI upstream returned a non-object response")
        return data

    def _infer(
        self,
        task_type: str,
        source_lang: str,
        target_lang: str | None,
        input_data: dict[str, object],
    ) -> dict[str, object]:
        language: dict[str, str] = {"sourceLanguage": source_lang}
        if target_lang is not None:
            language["targetLanguage"] = target_lang
        task = {"taskType": task_type, "config": {"language": language}}
        config_body = {
            "pipelineTasks": [task],
            "pipelineRequestConfig": {"pipelineId": "pipeline_default"},
        }
        try:
            config_data = self._json_object(
                self._client.post(
                    f"{self._base_url}{self.CONFIG_PATH}",
                    headers=self._auth_headers(),
                    json=config_body,
                )
            )
            endpoint = config_data["pipelineInferenceAPIEndPoint"]
            if not isinstance(endpoint, dict):
                raise TypeError("missing inference endpoint")
            callback_url = endpoint["callbackUrl"]
            api_key = endpoint["inferenceApiKey"]
            if not isinstance(callback_url, str) or not isinstance(api_key, dict):
                raise TypeError("invalid inference endpoint")
            key_name = api_key.get("name")
            key_value = api_key.get("value")
            if not isinstance(key_name, str) or not isinstance(key_value, str):
                raise TypeError("invalid inference key")
            response_configs = config_data["pipelineResponseConfig"]
            if not isinstance(response_configs, list) or not response_configs:
                raise IndexError("missing response config")
            first_config = response_configs[0]
            if not isinstance(first_config, dict):
                raise TypeError("invalid response config")
            service_configs = first_config.get("config")
            if not isinstance(service_configs, list) or not service_configs:
                raise IndexError("missing service config")
            service = service_configs[0]
            if not isinstance(service, dict) or not isinstance(service.get("serviceId"), str):
                raise TypeError("invalid service id")
            request_task = {
                "taskType": task_type,
                "config": {**task["config"], "serviceId": service["serviceId"]},
            }
            inference_headers = {
                "Content-Type": "application/json",
                key_name: key_value,
            }
            inference_body = {
                "pipelineTasks": [request_task],
                "inputData": input_data,
            }
            response_data = self._json_object(
                self._client.post(
                    callback_url,
                    headers=inference_headers,
                    json=inference_body,
                )
            )
            pipeline_response = response_data["pipelineResponse"]
            if not isinstance(pipeline_response, list) or not pipeline_response:
                raise IndexError("missing pipeline response")
            first_response = pipeline_response[0]
            if not isinstance(first_response, dict):
                raise TypeError("invalid pipeline response")
            return first_response
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            if isinstance(exc, BhashiniAdapterError):
                raise
            raise BhashiniAdapterError("BHASHINI upstream response was invalid") from exc

    @staticmethod
    def _first_output(response: dict[str, object]) -> dict[str, object]:
        output = response.get("output")
        if not isinstance(output, list) or not output or not isinstance(output[0], dict):
            raise BhashiniAdapterError("BHASHINI response did not include output text")
        return output[0]

    def asr(self, audio_base64: str, source_lang: str) -> AsrResult:
        response = self._infer(
            "asr",
            source_lang,
            None,
            {"audio": {"audioContent": audio_base64}},
        )
        output = self._first_output(response)
        text = output.get("source", output.get("text"))
        if not isinstance(text, str):
            raise BhashiniAdapterError("BHASHINI ASR response did not include text")
        return AsrResult(text=text, language=source_lang)

    def translate(self, text: str, source_lang: str, target_lang: str) -> TranslationResult:
        response = self._infer(
            "translation",
            source_lang,
            target_lang,
            {"text": {"source": text}},
        )
        output = self._first_output(response)
        translated = output.get("target", output.get("translatedText"))
        if not isinstance(translated, str):
            raise BhashiniAdapterError("BHASHINI translation response did not include text")
        return TranslationResult(
            translated_text=translated,
            source_lang=source_lang,
            target_lang=target_lang,
        )

    def tts(self, text: str, target_lang: str) -> TtsResult:
        response = self._infer(
            "tts",
            target_lang,
            None,
            {"text": {"source": text}},
        )
        output = self._first_output(response)
        audio = output.get("audio")
        audio_base64 = audio.get("audioContent") if isinstance(audio, dict) else None
        if not isinstance(audio_base64, str):
            raise BhashiniAdapterError("BHASHINI TTS response did not include audio")
        return TtsResult(
            audio_base64=audio_base64,
            audio_mime_type="audio/wav",
            language=target_lang,
        )

    def transliterate(
        self, text: str, source_lang: str, target_lang: str
    ) -> TransliterationResult:
        response = self._infer(
            "transliteration",
            source_lang,
            target_lang,
            {"text": {"source": text}},
        )
        output = self._first_output(response)
        transliterated = output.get("target", output.get("transliteratedText"))
        if not isinstance(transliterated, str):
            raise BhashiniAdapterError("BHASHINI transliteration response did not include text")
        return TransliterationResult(
            transliterated_text=transliterated,
            source_lang=source_lang,
            target_lang=target_lang,
        )


def get_bhashini_adapter(settings: Settings | None = None) -> BhashiniAdapter:
    """Return the mock adapter in mock mode or when credentials are missing."""

    resolved = settings or get_settings()
    if (
        resolved.mock_mode
        or not resolved.bhashini_user_id.strip()
        or not resolved.bhashini_api_key.strip()
    ):
        return MockBhashiniAdapter()
    return HttpBhashiniAdapter(
        user_id=resolved.bhashini_user_id,
        api_key=resolved.bhashini_api_key,
    )
