"""Localized intake questions, options, and skip labels for profile fields."""

from __future__ import annotations

from typing import Literal, TypedDict

InputType = Literal["integer", "number", "boolean", "enum", "text"]


class IntakeOptionDict(TypedDict):
    value: str
    label: str


class IntakeQuestionDict(TypedDict):
    field: str
    question: str
    input_type: InputType
    options: list[IntakeOptionDict]
    allow_skip: bool
    skip_label: str


QUESTION_TEXT: dict[str, dict[str, str]] = {
    "age": {
        "en": "What is the person's age in completed years?",
        "hi": "व्यक्ति की पूर्ण वर्षों में आयु कितनी है?",
    },
    "gender": {
        "en": "What is the person's gender?",
        "hi": "व्यक्ति का लिंग क्या है?",
    },
    "marital_status": {
        "en": "What is the person's marital status?",
        "hi": "व्यक्ति की वैवाहिक स्थिति क्या है?",
    },
    "family_size": {
        "en": "How many people live in the household?",
        "hi": "घर में कितने लोग रहते हैं?",
    },
    "relationship_to_head": {
        "en": "What is the person's relationship to the household head?",
        "hi": "व्यक्ति घर के मुखिया से कैसे संबंधित हैं?",
    },
    "state": {
        "en": (
            "Which Indian state or union territory does the person live in? "
            "Use the two-letter code, for example UP."
        ),
        "hi": "व्यक्ति भारत के किस राज्य या केंद्र शासित प्रदेश में रहता है? दो अक्षरों का कोड दें, जैसे UP।",
    },
    "district": {
        "en": "Which district does the person live in?",
        "hi": "व्यक्ति किस जिले में रहता है?",
    },
    "area_type": {
        "en": "Does the person live in a rural or urban area?",
        "hi": "व्यक्ति ग्रामीण या शहरी क्षेत्र में रहता है?",
    },
    "occupation": {
        "en": "What is the person's main occupation?",
        "hi": "व्यक्ति का मुख्य व्यवसाय क्या है?",
    },
    "annual_income_inr": {
        "en": "What is the household's annual income in rupees?",
        "hi": "परिवार की वार्षिक आय रुपयों में कितनी है?",
    },
    "annual_income_range": {
        "en": "Which annual household income range applies?",
        "hi": "परिवार की वार्षिक आय किस श्रेणी में आती है?",
    },
    "ration_card_type": {
        "en": "Which ration card does the household have?",
        "hi": "परिवार के पास कौन-सा राशन कार्ड है?",
    },
    "land_holding_hectares": {
        "en": "How much agricultural land does the household hold, in hectares?",
        "hi": "परिवार के पास कितनी कृषि भूमि है, हेक्टेयर में?",
    },
    "social_category": {
        "en": "Which social category applies?",
        "hi": "कौन-सी सामाजिक श्रेणी लागू होती है?",
    },
    "has_disability": {
        "en": "Does the person have a self-declared disability?",
        "hi": "क्या व्यक्ति को स्व-घोषित दिव्यांगता है?",
    },
    "disability_percentage": {
        "en": "What disability percentage has the person self-declared?",
        "hi": "व्यक्ति ने स्वयं कितना प्रतिशत दिव्यांगता घोषित की है?",
    },
    "education_level": {
        "en": "What is the person's highest completed education?",
        "hi": "व्यक्ति की उच्चतम पूर्ण शिक्षा क्या है?",
    },
    "is_student": {
        "en": "Is the person currently a student?",
        "hi": "क्या व्यक्ति वर्तमान में विद्यार्थी है?",
    },
    "has_bank_account": {
        "en": "Does the person have a bank account?",
        "hi": "क्या व्यक्ति का बैंक खाता है?",
    },
    "is_dbt_enabled": {
        "en": "Is the person's bank account enabled for Direct Benefit Transfer (DBT)?",
        "hi": "क्या व्यक्ति का बैंक खाता प्रत्यक्ष लाभ अंतरण (DBT) के लिए सक्षम है?",
    },
}

INPUT_TYPES: dict[str, InputType] = {
    "age": "integer",
    "gender": "enum",
    "marital_status": "enum",
    "family_size": "integer",
    "relationship_to_head": "enum",
    "state": "text",
    "district": "text",
    "area_type": "enum",
    "occupation": "enum",
    "annual_income_inr": "number",
    "annual_income_range": "enum",
    "ration_card_type": "enum",
    "land_holding_hectares": "number",
    "social_category": "enum",
    "has_disability": "boolean",
    "disability_percentage": "integer",
    "education_level": "enum",
    "is_student": "boolean",
    "has_bank_account": "boolean",
    "is_dbt_enabled": "boolean",
}

BOOLEAN_FIELDS: frozenset[str] = frozenset(
    {"has_disability", "is_student", "has_bank_account", "is_dbt_enabled"}
)

ENUM_OPTIONS: dict[str, tuple[str, ...]] = {
    "gender": ("male", "female", "transgender", "other", "unknown"),
    "marital_status": ("single", "married", "widowed", "divorced", "separated", "unknown"),
    "relationship_to_head": ("self", "spouse", "parent", "child", "other"),
    "area_type": ("rural", "urban", "unknown"),
    "occupation": (
        "farmer",
        "agricultural_labourer",
        "student",
        "unorganised_worker",
        "self_employed",
        "small_business",
        "salaried",
        "unemployed",
        "homemaker",
        "retired",
        "other",
    ),
    "annual_income_range": (
        "below_1_lakh",
        "1_to_2_5_lakh",
        "2_5_to_5_lakh",
        "5_to_8_lakh",
        "above_8_lakh",
        "unknown",
    ),
    "ration_card_type": ("AAY", "PHH", "BPL", "APL", "NONE", "UNKNOWN"),
    "social_category": ("GEN", "OBC", "SC", "ST", "EWS", "MINORITY", "UNKNOWN"),
    "education_level": (
        "none",
        "primary",
        "secondary",
        "higher_secondary",
        "diploma",
        "graduate",
        "postgraduate",
        "unknown",
    ),
}

EN_OPTION_LABELS: dict[str, str] = {
    "true": "Yes",
    "false": "No",
    "below_1_lakh": "Below INR 1 lakh",
    "1_to_2_5_lakh": "INR 1 to 2.5 lakh",
    "2_5_to_5_lakh": "INR 2.5 to 5 lakh",
    "5_to_8_lakh": "INR 5 to 8 lakh",
    "above_8_lakh": "Above INR 8 lakh",
    "AAY": "AAY (Antyodaya)",
    "PHH": "PHH (Priority Household)",
    "NONE": "No ration card",
    "UNKNOWN": "Unknown",
    "unknown": "Unknown",
    "other": "Other",
    "none": "None",
}

HI_OPTION_LABELS: dict[str, str] = {
    "true": "हाँ",
    "false": "नहीं",
    "male": "पुरुष",
    "female": "महिला",
    "transgender": "ट्रांसजेंडर",
    "other": "अन्य",
    "unknown": "पता नहीं",
    "single": "अविवाहित",
    "married": "विवाहित",
    "widowed": "विधवा/विधुर",
    "divorced": "तलाकशुदा",
    "separated": "अलग रह रहे हैं",
    "self": "स्वयं",
    "spouse": "जीवनसाथी",
    "parent": "माता-पिता",
    "child": "संतान",
    "rural": "ग्रामीण",
    "urban": "शहरी",
    "farmer": "किसान",
    "agricultural_labourer": "कृषि मजदूर",
    "student": "विद्यार्थी",
    "unorganised_worker": "असंगठित क्षेत्र का श्रमिक",
    "self_employed": "स्वरोजगार",
    "small_business": "छोटा व्यवसाय",
    "salaried": "वेतनभोगी",
    "unemployed": "बेरोजगार",
    "homemaker": "गृहिणी",
    "retired": "सेवानिवृत्त",
    "below_1_lakh": "₹1 लाख से कम",
    "1_to_2_5_lakh": "₹1 से ₹2.5 लाख",
    "2_5_to_5_lakh": "₹2.5 से ₹5 लाख",
    "5_to_8_lakh": "₹5 से ₹8 लाख",
    "above_8_lakh": "₹8 लाख से अधिक",
    "AAY": "AAY (अंत्योदय)",
    "PHH": "PHH (प्राथमिकता परिवार)",
    "BPL": "BPL (गरीबी रेखा)",
    "APL": "APL",
    "NONE": "राशन कार्ड नहीं",
    "UNKNOWN": "पता नहीं",
    "GEN": "सामान्य",
    "OBC": "अन्य पिछड़ा वर्ग",
    "SC": "अनुसूचित जाति",
    "ST": "अनुसूचित जनजाति",
    "EWS": "आर्थिक रूप से कमजोर वर्ग",
    "MINORITY": "अल्पसंख्यक",
    "none": "कोई नहीं",
    "primary": "प्राथमिक",
    "secondary": "माध्यमिक",
    "higher_secondary": "उच्चतर माध्यमिक",
    "diploma": "डिप्लोमा",
    "graduate": "स्नातक",
    "postgraduate": "स्नातकोत्तर",
}

SKIP_LABELS: dict[str, str] = {"en": "Skip for now", "hi": "अभी छोड़ें"}


def _template_lang(lang: str) -> str:
    return "hi" if lang == "hi" else "en"


def _option_label(value: str, lang: str) -> str:
    key = _template_lang(lang)
    if key == "hi" and value in HI_OPTION_LABELS:
        return HI_OPTION_LABELS[value]
    return EN_OPTION_LABELS.get(value, value.replace("_", " ").capitalize())


def build_question(field: str, lang: str) -> IntakeQuestionDict:
    """Build a localized question, option list, and skip control for ``field``."""

    key = _template_lang(lang)
    text = QUESTION_TEXT[field].get(key) or QUESTION_TEXT[field]["en"]
    input_type = INPUT_TYPES[field]
    values: tuple[str, ...]
    if field in BOOLEAN_FIELDS:
        values = ("true", "false")
    else:
        values = ENUM_OPTIONS.get(field, ())
    return {
        "field": field,
        "question": text,
        "input_type": input_type,
        "options": [{"value": value, "label": _option_label(value, key)} for value in values],
        "allow_skip": True,
        "skip_label": SKIP_LABELS[key],
    }
