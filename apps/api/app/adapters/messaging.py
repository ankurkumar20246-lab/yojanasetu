"""Mock-first messaging bot adapters for WhatsApp and SMS webhooks.

The adapters are stateless with respect to persistence: no database rows or
logs are written. Only public scheme metadata and short-lived in-memory
session keys (SHA-256 digests) are used, and messages containing 12-digit
Aadhaar-like numbers are rejected before any processing.
"""

from __future__ import annotations

import hashlib
import re
import threading
from abc import ABC, abstractmethod
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from ..services.rag_qa import DISCLAIMERS, tokenize

CHANNELS: tuple[str, ...] = ("whatsapp", "sms")
_TWELVE_DIGIT_PATTERN = re.compile(r"(?<!\d)(?:\d{4}[\s-]?){2}\d{4}(?!\d)")
MAX_MESSAGE_LENGTH = 2000


class MessagingError(ValueError):
    """Base error for malformed messaging payloads."""


class MessagingPiiError(MessagingError):
    """Raised when an inbound message contains a 12-digit Aadhaar-like number."""


class MessagingChannelError(MessagingError):
    """Raised for an unsupported messaging channel."""


@dataclass(frozen=True)
class InboundMessage:
    channel: str
    text: str
    session_key: str
    lang: str = "en"


class MessagingBotAdapter(ABC):
    """Common bot contract for webhook parsing, scheme lookup, and replies."""

    channel: str

    def __init__(self) -> None:
        self._sessions: dict[str, tuple[str, ...]] = {}
        self._lock = threading.Lock()

    @abstractmethod
    def parse_inbound(self, payload: Mapping[str, object]) -> InboundMessage:
        """Normalize a provider webhook payload into an inbound message."""

    @abstractmethod
    def format_outbound(self, text: str) -> dict[str, object]:
        """Shape a plain-text reply for the provider."""

    def _session_key(self, raw_identifier: object) -> str:
        identifier = raw_identifier if isinstance(raw_identifier, str) else "anonymous"
        digest = hashlib.sha256(f"{self.channel}:{identifier}".encode()).hexdigest()
        return digest[:24]

    def _lookup(
        self, message: InboundMessage, schemes: Sequence[Mapping[str, object]]
    ) -> list[dict[str, object]]:
        query_tokens = set(tokenize(message.text))
        lowered = message.text.lower()
        scored: list[tuple[int, dict[str, object]]] = []
        for scheme in schemes:
            slug = scheme.get("slug")
            scheme_id = scheme.get("id")
            if not isinstance(slug, str) or not isinstance(scheme_id, str):
                continue
            score = 0
            if slug.lower() in lowered or scheme_id.lower() in lowered:
                score += 20
            blob_parts: list[str] = []
            for key in ("title", "summary", "benefit_summary", "who_is_it_for"):
                value = scheme.get(key)
                if isinstance(value, Mapping):
                    for localized_value in value.values():
                        if isinstance(localized_value, str):
                            blob_parts.append(localized_value)
            for key in ("category", "state", "level"):
                value = scheme.get(key)
                if isinstance(value, str):
                    blob_parts.append(value)
            score += len(query_tokens & set(tokenize(" ".join(blob_parts))))
            if score > 0:
                scored.append((score, dict(scheme)))
        scored.sort(key=lambda pair: (-pair[0], str(pair[1].get("id", ""))))
        return [scheme for _, scheme in scored[:3]]

    def _build_reply_text(
        self, message: InboundMessage, matches: Sequence[Mapping[str, object]]
    ) -> str:
        disclaimer = DISCLAIMERS.get(message.lang, DISCLAIMERS["en"])
        if not matches:
            if message.lang == "hi":
                return (
                    "YojanaSetu की सत्यापित मध्य और उत्तर प्रदेश योजना सूची में कोई मिलान नहीं "
                    "मिला। योजना का नाम या विषय लिखें, जैसे किसान, छात्र, पेंशन या आवास। "
                    + disclaimer
                )
            return (
                "I could not find a matching scheme in YojanaSetu's verified Central and "
                "Uttar Pradesh records. Send a scheme name or topic such as farmer, student, "
                "pension, or housing. " + disclaimer
            )
        blocks: list[str] = []
        for scheme in matches:
            lang = message.lang if message.lang == "hi" else "en"
            title = _localized(scheme.get("title"), lang)
            summary = _localized(scheme.get("summary"), lang)
            benefit = _localized(scheme.get("benefit_summary"), lang)
            official_url = scheme.get("official_url")
            last_verified = scheme.get("last_verified")
            block = f"{title}\n{summary}\n{benefit}"
            if isinstance(official_url, str) and official_url:
                block += f"\nOfficial: {official_url}"
            if isinstance(last_verified, str) and last_verified:
                block += f"\nLast verified: {last_verified}"
            blocks.append(block)
        return "\n\n".join(blocks) + f"\n\n{disclaimer}"

    def handle_message(
        self,
        payload: Mapping[str, object],
        schemes: Sequence[Mapping[str, object]],
    ) -> dict[str, object]:
        """Parse, validate, look up matching schemes, and return a provider reply."""

        inbound = self.parse_inbound(payload)
        matches = self._lookup(inbound, schemes)
        matched_slugs = tuple(
            str(scheme.get("slug"))
            for scheme in matches
            if isinstance(scheme.get("slug"), str)
        )
        with self._lock:
            self._sessions[inbound.session_key] = matched_slugs
        reply_text = self._build_reply_text(inbound, matches)
        outbound = self.format_outbound(reply_text)
        return {
            "channel": self.channel,
            "session_id": inbound.session_key,
            "reply": reply_text,
            "outbound": outbound,
            "matched_schemes": list(matched_slugs),
        }


def _localized(value: object, lang: str) -> str:
    if isinstance(value, Mapping):
        if lang != "en":
            candidate = value.get(lang)
            if isinstance(candidate, str) and candidate:
                return candidate
        english = value.get("en")
        if isinstance(english, str):
            return english
    return value if isinstance(value, str) else ""


def _validate_text(text: str) -> str:
    stripped = text.strip()
    if not stripped:
        raise MessagingError("message must not be blank")
    if len(stripped) > MAX_MESSAGE_LENGTH:
        raise MessagingError("message is too long")
    if _TWELVE_DIGIT_PATTERN.search(stripped):
        raise MessagingPiiError("messages must not contain 12-digit Aadhaar-like numbers")
    return stripped


def _extract_whatsapp(payload: Mapping[str, object]) -> tuple[object, str]:
    if "message" in payload or "text" in payload:
        raw_message = payload.get("message", payload.get("text"))
        return payload.get("from", payload.get("session_id")), str(raw_message or "")
    entry = payload.get("entry")
    if isinstance(entry, list) and entry:
        first = entry[0]
        if isinstance(first, Mapping):
            changes = first.get("changes")
            if isinstance(changes, list) and changes:
                change = changes[0]
                if isinstance(change, Mapping):
                    value = change.get("value")
                    if isinstance(value, Mapping):
                        messages = value.get("messages")
                        if isinstance(messages, list) and messages:
                            message = messages[0]
                            if isinstance(message, Mapping):
                                text = message.get("text")
                                body = text.get("body") if isinstance(text, Mapping) else ""
                                return message.get("from"), str(body or "")
    return None, ""


class MockWhatsAppAdapter(MessagingBotAdapter):
    """WhatsApp-shaped local webhook adapter with no external calls."""

    channel = "whatsapp"

    def parse_inbound(self, payload: Mapping[str, object]) -> InboundMessage:
        raw_identifier, text = _extract_whatsapp(payload)
        cleaned = _validate_text(text)
        lang_value = payload.get("lang")
        lang = lang_value if isinstance(lang_value, str) and lang_value in ("en", "hi") else "en"
        return InboundMessage(
            channel=self.channel,
            text=cleaned,
            session_key=self._session_key(raw_identifier),
            lang=lang,
        )

    def format_outbound(self, text: str) -> dict[str, object]:
        return {
            "channel": self.channel,
            "messaging_product": "whatsapp",
            "type": "text",
            "text": {"body": text},
        }


class MockSMSAdapter(MessagingBotAdapter):
    """SMS-shaped local webhook adapter with no external calls."""

    channel = "sms"

    def parse_inbound(self, payload: Mapping[str, object]) -> InboundMessage:
        raw_message = payload.get("message", payload.get("Body", payload.get("text", "")))
        raw_identifier = payload.get("from", payload.get("From", payload.get("session_id")))
        cleaned = _validate_text(str(raw_message or ""))
        lang_value = payload.get("lang")
        lang = lang_value if isinstance(lang_value, str) and lang_value in ("en", "hi") else "en"
        return InboundMessage(
            channel=self.channel,
            text=cleaned,
            session_key=self._session_key(raw_identifier),
            lang=lang,
        )

    def format_outbound(self, text: str) -> dict[str, object]:
        return {
            "channel": self.channel,
            "messaging_product": "sms",
            "type": "text",
            "text": text,
        }


def get_messaging_adapter(channel: str) -> MessagingBotAdapter:
    """Return the mock adapter for ``whatsapp`` or ``sms``."""

    if channel == "whatsapp":
        return MockWhatsAppAdapter()
    if channel == "sms":
        return MockSMSAdapter()
    raise MessagingChannelError(f"Unsupported channel '{channel}'")


__all__ = [
    "CHANNELS",
    "InboundMessage",
    "MessagingBotAdapter",
    "MessagingChannelError",
    "MessagingError",
    "MessagingPiiError",
    "MockSMSAdapter",
    "MockWhatsAppAdapter",
    "get_messaging_adapter",
]
