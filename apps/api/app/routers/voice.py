"""Optional voice and translation endpoints backed by the BHASHINI adapter."""

from __future__ import annotations

from fastapi import APIRouter

from ..adapters.bhashini import FALLBACK_MODE, BhashiniAdapterError
from ..context import ContextDep
from ..schemas import (
    AsrRequest,
    AsrResponse,
    TranslateRequest,
    TranslateResponse,
    TtsRequest,
    TtsResponse,
)

router = APIRouter(tags=["voice"])


@router.post("/voice/asr", response_model=AsrResponse)
def voice_asr(payload: AsrRequest, context: ContextDep) -> AsrResponse:
    """Transcribe base64 audio, falling back to browser speech on failure."""

    try:
        result = context.bhashini_adapter.asr(payload.audio_base64, payload.source_lang)
    except BhashiniAdapterError:
        return AsrResponse(
            text="",
            language=payload.source_lang,
            degraded=True,
            fallback_mode=FALLBACK_MODE,
        )
    return AsrResponse(
        text=result.text,
        language=result.language,
        degraded=result.degraded,
        fallback_mode=result.fallback_mode,
    )


@router.post("/voice/tts", response_model=TtsResponse)
def voice_tts(payload: TtsRequest, context: ContextDep) -> TtsResponse:
    """Synthesize speech, falling back to browser speech on adapter failure."""

    try:
        result = context.bhashini_adapter.tts(payload.text, payload.target_lang)
    except BhashiniAdapterError:
        return TtsResponse(
            audio_base64="",
            audio_mime_type="audio/wav",
            language=payload.target_lang,
            degraded=True,
            fallback_mode=FALLBACK_MODE,
        )
    return TtsResponse(
        audio_base64=result.audio_base64,
        audio_mime_type=result.audio_mime_type,
        language=result.language,
        degraded=result.degraded,
        fallback_mode=result.fallback_mode,
    )


@router.post("/voice/translate", response_model=TranslateResponse)
def voice_translate(payload: TranslateRequest, context: ContextDep) -> TranslateResponse:
    """Translate text, returning an empty degraded result so the client can fall back."""

    try:
        result = context.bhashini_adapter.translate(
            payload.text, payload.source_lang, payload.target_lang
        )
    except BhashiniAdapterError:
        return TranslateResponse(
            translated_text="",
            source_lang=payload.source_lang,
            target_lang=payload.target_lang,
            degraded=True,
            fallback_mode=FALLBACK_MODE,
        )
    return TranslateResponse(
        translated_text=result.translated_text,
        source_lang=result.source_lang,
        target_lang=result.target_lang,
        degraded=result.degraded,
        fallback_mode=result.fallback_mode,
    )
