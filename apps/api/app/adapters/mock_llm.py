"""Deterministic mock extraction and explanation templates for local use.

The mock extractor understands simple English and Hindi phrases for a small set
of non-PII profile fields. It is intentionally rule-based so tests and local
development never require a model provider.
"""

from __future__ import annotations

import re

from .llm_base import (
    ExplanationResult,
    ExtractionResult,
    LLMAdapter,
    build_fallback_explanation,
    sanitize_extracted_fields,
)

AGE_PATTERNS = (
    re.compile(r"\bage\s*(?:is|:|=)?\s*(\d{1,3})\b", re.IGNORECASE),
    re.compile(r"\b(\d{1,3})[\s-]*(?:years?|yrs?|saal)\b", re.IGNORECASE),
    re.compile(r"(?:उम्र|आयु|वय)\s*(?:है|:)?\s*(\d{1,3})"),
    re.compile(r"(\d{1,3})\s*(?:वर्ष|साल)"),
)

LAND_PATTERN = re.compile(
    r"(\d+(?:\.\d+)?)\s*(hectares?|acres?|ha\b|एकड़|हेक्टेयर|हेक्टर)",
    re.IGNORECASE,
)

_INCOME_SUFFIX = r"(lakh|lac|लाख|thousand|hazar|हज़ार|हजार|k)?"
INCOME_PATTERNS = (
    re.compile(
        r"(?:annual\s+income|yearly\s+income|household\s+income|income|"
        r"वार्षिक\s+आय|घर\s+की\s+आय|आय)"
        r"[^\d\n]{0,25}?(?:rs\.?|₹|inr)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*"
        + _INCOME_SUFFIX
        + r"\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"(?:rs\.?|₹|inr)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*" + _INCOME_SUFFIX + r"\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b([0-9][0-9,]*(?:\.[0-9]+)?)\s*(lakh|lac|लाख)\b",
        re.IGNORECASE,
    ),
)

GENDER_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\btransgender\b|ट्रांसजेंडर", re.IGNORECASE), "transgender"),
    (
        re.compile(r"\b(?:female|woman|women|girl)\b|महिला|स्त्री|लड़की|बालिका|बेटी", re.IGNORECASE),
        "female",
    ),
    (re.compile(r"\b(?:male|man|boy)\b|पुरुष|लड़का|बालक", re.IGNORECASE), "male"),
)

RATION_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\baay\b|antyodaya|अंत्योदय", re.IGNORECASE), "AAY"),
    (re.compile(r"\bbpl\b|below\s+poverty|बीपीएल|गरीबी\s+रेखा", re.IGNORECASE), "BPL"),
    (re.compile(r"\bphh\b|priority\s+household|प्राथमिकता", re.IGNORECASE), "PHH"),
    (re.compile(r"\bapl\b|above\s+poverty|एपीएल", re.IGNORECASE), "APL"),
)

DISTRICT_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bkanpur\s+nagar\b", re.IGNORECASE), "Kanpur Nagar"),
    (re.compile(r"\bkanpur\b", re.IGNORECASE), "Kanpur Nagar"),
    (re.compile(r"\blucknow\b", re.IGNORECASE), "Lucknow"),
    (re.compile(r"\bvaranasi\b", re.IGNORECASE), "Varanasi"),
    (re.compile(r"\bprayagraj\b", re.IGNORECASE), "Prayagraj"),
    (re.compile(r"\bgorakhpur\b", re.IGNORECASE), "Gorakhpur"),
)

FARMER_PATTERN = re.compile(
    r"\b(?:farmer|farming|kisan|agriculture|agricultural)\b|किसान|खेती|कृषि",
    re.IGNORECASE,
)
STUDENT_PATTERN = re.compile(
    r"\b(?:student|studying|studies)\b|छात्र|छात्रा|विद्यार्थी|पढ़ाई|अध्ययन",
    re.IGNORECASE,
)
RURAL_PATTERN = re.compile(r"\b(?:rural|village)\b|ग्रामीण|गांव|गाँव", re.IGNORECASE)
URBAN_PATTERN = re.compile(r"\b(?:urban|city|town)\b|शहरी|शहर", re.IGNORECASE)
UP_PATTERN = re.compile(r"\buttar\s+pradesh\b|\bup\b|उत्तर\s+प्रदेश", re.IGNORECASE)

NEGATIVE_BANK_EN = re.compile(
    r"\b(?:no|without|don'?t have|do not have|doesn'?t have|does not have|not have)\b"
    r"[^.\n]{0,30}\bbank account\b",
    re.IGNORECASE,
)
NEGATIVE_BANK_HI = re.compile(r"बैंक\s+खाता\s+नहीं|खाता\s+नहीं")
BANK_PATTERN = re.compile(r"\bbank account\b|\bbank\b|बैंक\s+खाता|बैंक", re.IGNORECASE)

NEGATIVE_DBT = re.compile(
    r"\b(?:no|without|not|don'?t have|do not have|doesn'?t have|does not have)\b"
    r"[^.\n]{0,20}\bdbt\b"
    r"|\bdbt\b[^.\n]{0,20}\b(?:not enabled|disabled|no)\b"
    r"|डीबीटी\s*नहीं|प्रत्यक्ष\s+लाभ\s+अंतरण\s*नहीं",
    re.IGNORECASE,
)
DBT_PATTERN = re.compile(
    r"\bdbt\b|direct\s+benefit\s+transfer|प्रत्यक्ष\s+लाभ\s+अंतरण", re.IGNORECASE
)
NO_RATION_PATTERN = re.compile(
    r"no\s+ration\s+card|without\s+ration\s+card|राशन\s+कार्ड\s+नहीं", re.IGNORECASE
)


def _extract_age(text: str) -> int | None:
    for pattern in AGE_PATTERNS:
        for match in pattern.finditer(text):
            age = int(match.group(1))
            if 0 <= age <= 120:
                return age
    return None


def _extract_land(text: str) -> float | None:
    match = LAND_PATTERN.search(text)
    if match is None:
        return None
    amount = float(match.group(1))
    unit = match.group(2).lower()
    if unit.startswith("acre") or unit == "एकड़":
        return round(amount * 0.404686, 4)
    return round(amount, 4)


def _income_value(match: re.Match[str]) -> int | float | None:
    try:
        amount = float(match.group(1).replace(",", ""))
    except ValueError:
        return None
    suffix = (match.group(2) or "").lower()
    if suffix in {"lakh", "lac", "लाख"}:
        amount *= 100_000
    elif suffix in {"thousand", "hazar", "हज़ार", "हजार", "k"}:
        amount *= 1_000
    if amount < 0:
        return None
    return int(amount) if amount.is_integer() else round(amount, 2)


def _income_range_for(income: int | float) -> str:
    if income < 100_000:
        return "below_1_lakh"
    if income <= 250_000:
        return "1_to_2_5_lakh"
    if income <= 500_000:
        return "2_5_to_5_lakh"
    if income <= 800_000:
        return "5_to_8_lakh"
    return "above_8_lakh"


def _extract_income(text: str) -> int | float | None:
    for pattern in INCOME_PATTERNS:
        match = pattern.search(text)
        if match is not None:
            value = _income_value(match)
            if value is not None:
                return value
    return None


def _extract_mock_fields(text: str) -> dict[str, object]:
    lowered = text.lower()
    fields: dict[str, object] = {}

    age = _extract_age(text)
    if age is not None:
        fields["age"] = age

    if UP_PATTERN.search(text):
        fields["state"] = "UP"

    for pattern, value in GENDER_PATTERNS:
        if pattern.search(text):
            fields["gender"] = value
            break

    is_farmer = FARMER_PATTERN.search(text) is not None
    is_student = STUDENT_PATTERN.search(text) is not None
    if is_farmer:
        fields["occupation"] = "farmer"
    elif is_student:
        fields["occupation"] = "student"
    if is_student:
        fields["is_student"] = True

    land = _extract_land(text)
    if land is not None:
        fields["land_holding_hectares"] = land

    if NO_RATION_PATTERN.search(text):
        fields["ration_card_type"] = "NONE"
    else:
        for pattern, value in RATION_PATTERNS:
            if pattern.search(text):
                fields["ration_card_type"] = value
                break

    income = _extract_income(text)
    if income is not None:
        fields["annual_income_inr"] = income
        fields["annual_income_range"] = _income_range_for(income)

    if RURAL_PATTERN.search(text):
        fields["area_type"] = "rural"
    elif URBAN_PATTERN.search(text):
        fields["area_type"] = "urban"

    for pattern, value in DISTRICT_PATTERNS:
        if pattern.search(text):
            fields["district"] = value
            break

    if NEGATIVE_BANK_EN.search(lowered) or NEGATIVE_BANK_HI.search(text):
        fields["has_bank_account"] = False
    elif BANK_PATTERN.search(text):
        fields["has_bank_account"] = True

    if NEGATIVE_DBT.search(lowered):
        fields["is_dbt_enabled"] = False
    elif DBT_PATTERN.search(text):
        fields["is_dbt_enabled"] = True
        if fields.get("has_bank_account") is not False:
            fields["has_bank_account"] = True

    return fields


class MockLLMAdapter(LLMAdapter):
    """Offline deterministic extractor and explanation templates."""

    def extract_profile_fields(
        self, text: str, current_profile: dict[str, object], lang: str
    ) -> ExtractionResult:
        # ``current_profile`` is intentionally not mutated or required for the
        # stateless keyword extractor; the service merges validated fields.
        del current_profile
        candidate = _extract_mock_fields(text)
        sanitized = sanitize_extracted_fields(candidate)
        return ExtractionResult(extracted_fields=sanitized.fields, degraded=False)

    def explain_result(
        self, evaluation_result: dict[str, object], scheme_title: str, lang: str
    ) -> ExplanationResult:
        grounded = build_fallback_explanation(evaluation_result, scheme_title, lang)
        return ExplanationResult(explanation=grounded, degraded=False)
