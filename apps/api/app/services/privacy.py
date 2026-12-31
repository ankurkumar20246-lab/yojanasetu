"""Small privacy guards for free-text fields that are persisted.

Feedback descriptions are the only free text stored by the backend. Reject
obvious identity or account numbers before they can reach the database so the
zero-PII rule holds even if a citizen pastes an identifier into a comment box.
"""

from __future__ import annotations

import re

# Aadhaar: 12 digits, often grouped as 4-4-4 with spaces or hyphens.
_AADHAAR_PATTERN = re.compile(r"(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)")
# PAN: five letters, four digits, one letter (for example ABCDE1234F).
_PAN_PATTERN = re.compile(r"(?<![A-Z0-9])[A-Z]{5}\d{4}[A-Z](?![A-Z0-9])", re.IGNORECASE)
# Bank account numbers: 9 to 18 digits, with or without separators.
_LONG_NUMBER_PATTERN = re.compile(r"(?<!\d)\d{9,18}(?!\d)")
# Indian mobile numbers, including optional +91 and spacing.
_PHONE_PATTERN = re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")

_PII_PATTERNS: tuple[re.Pattern[str], ...] = (
    _AADHAAR_PATTERN,
    _PAN_PATTERN,
    _LONG_NUMBER_PATTERN,
    _PHONE_PATTERN,
)


def contains_pii_pattern(text: str) -> bool:
    """Return True when ``text`` looks like it contains an identifier number."""

    return any(pattern.search(text) is not None for pattern in _PII_PATTERNS)


def redact_pii(text: str) -> str:
    """Replace identifier-like substrings before text leaves the local boundary."""

    redacted = text
    for pattern in _PII_PATTERNS:
        redacted = pattern.sub("[redacted]", redacted)
    return redacted


__all__ = ["contains_pii_pattern", "redact_pii"]
