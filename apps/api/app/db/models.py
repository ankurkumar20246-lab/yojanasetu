"""SQLAlchemy 2.0 ORM models.

The schema is deliberately zero-PII: there are no citizen profile columns,
identity numbers, account numbers, contact details, or IP addresses. Aggregate
counters store only scheme IDs, status labels, and profile field names.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Integer,
    String,
    UniqueConstraint,
    func,
    text,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base

FEEDBACK_ISSUE_TYPES: tuple[str, ...] = (
    "wrong_amount",
    "wrong_eligibility",
    "broken_link",
    "outdated_deadline",
    "translation_error",
    "other",
)
FEEDBACK_STATUSES: tuple[str, ...] = ("pending", "reviewed", "resolved", "dismissed")
HELP_CENTER_TYPES: tuple[str, ...] = (
    "csc",
    "panchayat",
    "block_office",
    "district_welfare",
    "helpline",
)
METRIC_TYPES: tuple[str, ...] = ("scheme_match", "blocking_field")


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _in_clause(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{value}'" for value in values)
    return f"{column} IN ({quoted})"


class FeedbackReport(Base):
    """Citizen feedback about a scheme record. Free text only; no profile data."""

    __tablename__ = "feedback_reports"
    __table_args__ = (
        UniqueConstraint("client_report_id", name="uq_feedback_client_report_id"),
        CheckConstraint(
            _in_clause("issue_type", FEEDBACK_ISSUE_TYPES),
            name="ck_feedback_issue_type",
        ),
        CheckConstraint(_in_clause("status", FEEDBACK_STATUSES), name="ck_feedback_status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    client_report_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    scheme_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    issue_type: Mapped[str] = mapped_column(String(32), nullable=False)
    description: Mapped[str] = mapped_column(String(1000), nullable=False)
    language: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", server_default=text("'pending'")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        server_default=func.now(),
    )


class HelpCenter(Base):
    """A seeded help center. Unverified local fields remain flagged, not invented."""

    __tablename__ = "help_centers"
    __table_args__ = (
        CheckConstraint(
            _in_clause("center_type", HELP_CENTER_TYPES),
            name="ck_help_center_type",
        ),
    )

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    center_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(2), nullable=False, index=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    address: Mapped[str | None] = mapped_column(String(300), nullable=True)
    helpline: Mapped[str | None] = mapped_column(String(160), nullable=True)
    maps_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    services_note: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    needs_verification: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=true()
    )


class AggregateMetric(Base):
    """Privacy-preserving counter. It never stores a profile or client identifier."""

    __tablename__ = "aggregate_metrics"
    __table_args__ = (
        UniqueConstraint("metric_type", "key", "subkey", name="uq_aggregate_metric_key"),
        CheckConstraint(
            _in_clause("metric_type", METRIC_TYPES),
            name="ck_aggregate_metric_type",
        ),
        CheckConstraint("count >= 0", name="ck_aggregate_metric_count"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    metric_type: Mapped[str] = mapped_column(String(32), nullable=False)
    key: Mapped[str] = mapped_column(String(100), nullable=False)
    subkey: Mapped[str] = mapped_column(String(32), nullable=False)
    count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
        server_default=func.now(),
    )
