"""Pydantic v2 request and response models.

Citizen profile inputs forbid extra keys so PII fields such as
``aadhaar_number`` or ``bank_account_number`` fail fast with HTTP 422.
"""

from __future__ import annotations

import base64
import binascii
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator

from .services.languages import validate_language_code
from .services.privacy import contains_pii_pattern

LanguageCode = Annotated[str, AfterValidator(validate_language_code)]

Gender = Literal["male", "female", "transgender", "other", "unknown"]
MaritalStatus = Literal["single", "married", "widowed", "divorced", "separated", "unknown"]
RelationshipToHead = Literal["self", "spouse", "parent", "child", "other"]
AreaType = Literal["rural", "urban", "unknown"]
Occupation = Literal[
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
]
AnnualIncomeRange = Literal[
    "below_1_lakh",
    "1_to_2_5_lakh",
    "2_5_to_5_lakh",
    "5_to_8_lakh",
    "above_8_lakh",
    "unknown",
]
RationCardType = Literal["AAY", "PHH", "BPL", "APL", "NONE", "UNKNOWN"]
SocialCategory = Literal["GEN", "OBC", "SC", "ST", "EWS", "MINORITY", "UNKNOWN"]
EducationLevel = Literal[
    "none",
    "primary",
    "secondary",
    "higher_secondary",
    "diploma",
    "graduate",
    "postgraduate",
    "unknown",
]

ProfileFieldName = Literal[
    "age",
    "gender",
    "marital_status",
    "family_size",
    "relationship_to_head",
    "state",
    "district",
    "area_type",
    "occupation",
    "annual_income_inr",
    "annual_income_range",
    "ration_card_type",
    "land_holding_hectares",
    "social_category",
    "has_disability",
    "disability_percentage",
    "education_level",
    "is_student",
    "has_bank_account",
    "is_dbt_enabled",
]

EvaluationStatus = Literal["ELIGIBLE", "LIKELY", "NOT_ELIGIBLE", "NEED_MORE_INFO"]
SchemeLevel = Literal["central", "state"]
SchemeCategory = Literal[
    "farmer",
    "student",
    "women",
    "senior_citizen",
    "disability",
    "health",
    "housing",
    "unorganised_worker",
    "small_business",
    "financial_inclusion",
    "other",
]
BenefitType = Literal[
    "cash_dbt", "insurance", "subsidy", "scholarship", "pension", "loan", "in_kind"
]
FeedbackIssueType = Literal[
    "wrong_amount",
    "wrong_eligibility",
    "broken_link",
    "outdated_deadline",
    "translation_error",
    "other",
]
FeedbackStatus = Literal["pending", "reviewed", "resolved", "dismissed"]
HelpCenterType = Literal["csc", "panchayat", "block_office", "district_welfare", "helpline"]
ScalarValue = str | int | float | bool

IDENTIFIER_PATTERN = r"^[a-z0-9]+(?:[._-][a-z0-9]+)*$"
SLUG_PATTERN = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
CLIENT_REPORT_ID_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._:-]*$"


def _reject_pii_text(value: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError("text must not be blank")
    if contains_pii_pattern(stripped):
        raise ValueError("text must not contain Aadhaar, PAN, bank account, or phone numbers")
    return stripped


class ProfileModel(BaseModel):
    """Non-PII citizen profile. Mirrors ``profile.schema.json`` strictly."""

    model_config = ConfigDict(extra="forbid", strict=True)

    age: int | None = Field(default=None, ge=0, le=120)
    gender: Gender | None = None
    marital_status: MaritalStatus | None = None
    family_size: int | None = Field(default=None, ge=1, le=30)
    relationship_to_head: RelationshipToHead | None = None
    state: str | None = Field(default=None, min_length=2, max_length=2, pattern=r"^[A-Z]{2}$")
    district: str | None = Field(default=None, min_length=1, max_length=100, pattern=r"\S")
    area_type: AreaType | None = None
    occupation: Occupation | None = None
    annual_income_inr: int | float | None = Field(default=None, ge=0)
    annual_income_range: AnnualIncomeRange | None = None
    ration_card_type: RationCardType | None = None
    land_holding_hectares: int | float | None = Field(default=None, ge=0)
    social_category: SocialCategory | None = None
    has_disability: bool | None = None
    disability_percentage: int | None = Field(default=None, ge=0, le=100)
    education_level: EducationLevel | None = None
    is_student: bool | None = None
    has_bank_account: bool | None = None
    is_dbt_enabled: bool | None = None


class EvaluationResultModel(BaseModel):
    """Mirrors ``evaluation-result.schema.json`` for explain requests and responses."""

    model_config = ConfigDict(extra="forbid")

    scheme_id: str = Field(min_length=1, max_length=100, pattern=IDENTIFIER_PATTERN)
    slug: str = Field(min_length=1, max_length=120, pattern=SLUG_PATTERN)
    status: EvaluationStatus
    confidence: float = Field(ge=0.0, le=1.0)
    reasons_passed: list[str]
    reasons_failed: list[str]
    missing_fields: list[ProfileFieldName]
    estimated_annual_benefit_inr: int | float | None = Field(ge=0)
    mutually_exclusive_conflicts: list[str]
    source_url: str = Field(pattern=r"^https?://[^\s]+$")
    last_verified: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    needs_verification: bool

    @field_validator("reasons_passed", "reasons_failed")
    @classmethod
    def _non_empty_reasons(cls, value: list[str]) -> list[str]:
        if any(not reason.strip() for reason in value):
            raise ValueError("Reasons must be non-empty strings")
        return value

    @field_validator("missing_fields", "mutually_exclusive_conflicts")
    @classmethod
    def _unique_items(cls, value: list[str]) -> list[str]:
        if len(value) != len(set(value)):
            raise ValueError("Items must be unique")
        return value

    @field_validator("last_verified")
    @classmethod
    def _valid_date(cls, value: str) -> str:
        date.fromisoformat(value)
        return value


class EvaluateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: ProfileModel
    lang: LanguageCode = "en"


class EvaluateResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    results: list[EvaluationResultModel]
    total_estimated_annual_benefit_inr: int | float = Field(ge=0)


class ExplainRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    evaluation_result: EvaluationResultModel
    lang: LanguageCode = "en"


class ExplainResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scheme_id: str
    scheme_title: str
    status: EvaluationStatus
    explanation: str
    degraded: bool


class SchemeSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    slug: str
    version: str
    level: SchemeLevel
    state: str = Field(pattern=r"^(ALL|[A-Z]{2})$")
    category: SchemeCategory
    title: str
    summary: str
    benefit_summary: str
    who_is_it_for: str
    estimated_annual_benefit_inr: int | float | None
    benefit_type: BenefitType
    mutually_exclusive_with: list[str]
    official_url: str
    source_url: str
    last_verified: str
    needs_verification: bool


class SchemeListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemes: list[SchemeSummary]
    total: int = Field(ge=0)


class SchemeClauseModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    field: ProfileFieldName
    condition: dict[str, object]
    pass_reason: str
    fail_reason: str


class SchemeDocumentModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    name: str
    mandatory: bool
    note: str | None


class ApplicationStepsModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    online: list[str]
    offline: list[str]


class SchemeDetailModel(SchemeSummary):
    model_config = ConfigDict(extra="forbid")

    rule_clauses: list[SchemeClauseModel]
    required_documents: list[SchemeDocumentModel]
    application_steps: ApplicationStepsModel
    helpline: str
    deadlines: str
    owner: str
    safety_note: str


class HealthResponse(BaseModel):
    status: str
    app_name: str
    mock_mode: bool
    db_backend: str
    schemes_loaded: int


class IntakeOptionModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    value: str
    label: str


class IntakeQuestionModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field: ProfileFieldName
    question: str
    input_type: Literal["integer", "number", "boolean", "enum", "text"]
    options: list[IntakeOptionModel]
    allow_skip: bool
    skip_label: str


class IntakeExtractRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=2000)
    current_profile: ProfileModel = Field(default_factory=ProfileModel)
    lang: LanguageCode = "en"

    @field_validator("text")
    @classmethod
    def _non_blank_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("text must not be blank")
        return value


class IntakeExtractResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    extracted_fields: dict[str, ScalarValue]
    merged_profile: dict[str, ScalarValue]
    next_question: IntakeQuestionModel | None
    missing_fields: list[ProfileFieldName]
    progress_percent: int = Field(ge=0, le=100)
    degraded: bool
    follow_up_question: str | None = None


class AsrRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    audio_base64: str = Field(min_length=1, max_length=10_000_000)
    source_lang: LanguageCode

    @field_validator("audio_base64")
    @classmethod
    def _valid_base64_audio(cls, value: str) -> str:
        try:
            decoded = base64.b64decode(value, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("audio_base64 must be valid base64") from exc
        if not decoded:
            raise ValueError("audio_base64 must not be empty")
        return value


class AsrResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str
    language: str
    degraded: bool = False
    fallback_mode: str | None = None


class TtsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=5000)
    target_lang: LanguageCode

    @field_validator("text")
    @classmethod
    def _clean_text(cls, value: str) -> str:
        return _reject_pii_text(value)


class TtsResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    audio_base64: str
    audio_mime_type: str
    language: str
    degraded: bool = False
    fallback_mode: str | None = None


class TranslateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=5000)
    source_lang: LanguageCode
    target_lang: LanguageCode

    @field_validator("text")
    @classmethod
    def _clean_text(cls, value: str) -> str:
        return _reject_pii_text(value)


class TranslateResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    translated_text: str
    source_lang: str
    target_lang: str
    degraded: bool = False
    fallback_mode: str | None = None


class FeedbackCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    client_report_id: str | None = Field(
        default=None, min_length=1, max_length=100, pattern=CLIENT_REPORT_ID_PATTERN
    )
    scheme_id: str = Field(min_length=1, max_length=100, pattern=IDENTIFIER_PATTERN)
    issue_type: FeedbackIssueType
    description: str = Field(min_length=1, max_length=1000)
    language: LanguageCode = "en"

    @field_validator("client_report_id")
    @classmethod
    def _clean_client_report_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None

    @field_validator("description")
    @classmethod
    def _clean_description(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("description must not be blank")
        if contains_pii_pattern(stripped):
            raise ValueError(
                "description must not contain Aadhaar, PAN, bank account, or phone numbers"
            )
        return stripped


class FeedbackResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: str
    client_report_id: str | None
    scheme_id: str
    issue_type: FeedbackIssueType
    description: str
    language: str
    status: FeedbackStatus
    created_at: datetime


class HelpCenterResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: str
    name: str
    center_type: HelpCenterType
    state: str
    district: str | None
    address: str | None
    helpline: str | None
    maps_url: str | None
    services_note: str | None
    needs_verification: bool


class HelpCenterListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    help_centers: list[HelpCenterResponse]
    total: int = Field(ge=0)


class SchemeMatchMetricModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scheme_id: str
    status: EvaluationStatus
    count: int = Field(ge=0)


class BlockingFieldMetricModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field: ProfileFieldName
    count: int = Field(ge=0)


class AnalyticsSummaryResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    top_matched_schemes: list[SchemeMatchMetricModel]
    top_blocking_fields: list[BlockingFieldMetricModel]


# --------------------------------------------------------------------------- Q&A


class QARequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=1000)
    lang: LanguageCode = "en"
    scheme_slug: str | None = Field(
        default=None, min_length=1, max_length=120, pattern=SLUG_PATTERN
    )

    @field_validator("question")
    @classmethod
    def _non_blank_question(cls, value: str) -> str:
        return _reject_pii_text(value)


class QACitationModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scheme_id: str
    slug: str
    title: str
    section: str
    source_url: str
    excerpt: str


class QAResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: str
    grounded: bool
    citations: list[QACitationModel]
    disclaimer: str


# --------------------------------------------------------------------------- admin


class RuleSubmissionCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    proposed_yaml: str = Field(min_length=1, max_length=500_000)
    submitted_by: str = Field(default="admin", max_length=120)
    review_note: str | None = Field(default=None, max_length=1000)


class RuleSubmissionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: str
    scheme_id: str
    scheme_slug: str
    base_version: str | None
    proposed_yaml: str
    diff: str
    status: Literal["pending", "approved", "rejected"]
    submitted_by: str
    review_note: str | None
    created_at: datetime
    reviewed_at: datetime | None


class RuleSubmissionCreateResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    submission: RuleSubmissionResponse
    cases_checked: int = Field(ge=0)


class RulePreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    proposed_yaml: str = Field(min_length=1, max_length=500_000)


class RulePreviewResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    valid: bool
    cases_checked: int = Field(ge=0)
    diff: str
    detail: str | None = None
    scheme_slug: str | None = None


class RuleCurrentYamlResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slug: str
    yaml_content: str
    version: str | None


class RuleSubmissionListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    submissions: list[RuleSubmissionResponse]
    total: int = Field(ge=0)


class RuleSubmissionRejectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    review_note: str | None = Field(default=None, max_length=1000)


class RuleVersionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: str
    scheme_id: str
    scheme_slug: str
    version_number: int = Field(ge=1)
    yaml_content: str
    diff: str
    submission_id: str | None
    change_note: str | None
    created_at: datetime


class RuleSubmissionApproveResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    submission: RuleSubmissionResponse
    version: RuleVersionResponse


class RuleVersionListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    versions: list[RuleVersionResponse]
    total: int = Field(ge=0)


class ChangeMonitorRunResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    checked: int = Field(ge=0)
    changed: int = Field(ge=0)
    baseline_created: int = Field(ge=0)
    tasks_created: int = Field(ge=0)
    failures: list[str]


class ChangeTaskResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: str
    scheme_id: str
    scheme_slug: str
    source_url: str
    old_hash: str | None
    new_hash: str
    status: Literal["open", "resolved", "dismissed"]
    detected_at: datetime
    resolved_at: datetime | None
    resolution_note: str | None


class ChangeTaskListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tasks: list[ChangeTaskResponse]
    total: int = Field(ge=0)


class ChangeTaskResolveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    resolution_note: str | None = Field(default=None, max_length=500)
    dismiss: bool = False


# --------------------------------------------------------------------------- public API


class PublicSchemeListResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemes: list[SchemeSummary]
    total: int = Field(ge=0)
    limit: int = Field(ge=1)
    offset: int = Field(ge=0)


class PublicStatsResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total_schemes: int = Field(ge=0)
    needs_verification: int = Field(ge=0)
    by_level: dict[str, int]
    by_category: dict[str, int]
    freshness: dict[str, int]
    latest_verified: str | None
    oldest_verified: str | None


# --------------------------------------------------------------------------- bot


class BotWebhookResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: str
    session_id: str
    reply: str
    outbound: dict[str, object]
    matched_schemes: list[str]
