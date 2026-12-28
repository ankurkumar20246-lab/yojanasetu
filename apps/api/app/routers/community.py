"""Feedback, help-center lookup, and aggregate analytics endpoints."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Query, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from ..context import ContextDep
from ..db import FeedbackReport, HelpCenter, session_scope
from ..schemas import (
    AnalyticsSummaryResponse,
    FeedbackCreateRequest,
    FeedbackResponse,
    HelpCenterListResponse,
    HelpCenterResponse,
)
from ..services.analytics import analytics_summary

router = APIRouter(tags=["community"])


def _feedback_response(report: FeedbackReport) -> FeedbackResponse:
    created_at = report.created_at
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=UTC)
    return FeedbackResponse(
        id=report.id,
        client_report_id=report.client_report_id,
        scheme_id=report.scheme_id,
        issue_type=report.issue_type,
        description=report.description,
        language=report.language,
        status=report.status,
        created_at=created_at,
    )


@router.post("/feedback", response_model=FeedbackResponse, status_code=201)
def create_feedback(
    payload: FeedbackCreateRequest,
    response: Response,
    context: ContextDep,
) -> FeedbackResponse:
    """Store a feedback report; replaying a ``client_report_id`` is idempotent."""

    with session_scope(context.session_factory) as session:
        if payload.client_report_id is not None:
            existing = session.scalar(
                select(FeedbackReport).where(
                    FeedbackReport.client_report_id == payload.client_report_id
                )
            )
            if existing is not None:
                response.status_code = 200
                return _feedback_response(existing)

        report = FeedbackReport(
            id=str(uuid.uuid4()),
            client_report_id=payload.client_report_id,
            scheme_id=payload.scheme_id,
            issue_type=payload.issue_type,
            description=payload.description,
            language=payload.language,
            status="pending",
            created_at=datetime.now(UTC),
        )
        session.add(report)
        try:
            session.flush()
        except IntegrityError:
            session.rollback()
            existing = session.scalar(
                select(FeedbackReport).where(
                    FeedbackReport.client_report_id == payload.client_report_id
                )
            )
            if existing is None:
                raise
            response.status_code = 200
            return _feedback_response(existing)
        return _feedback_response(report)


@router.get("/help-centers", response_model=HelpCenterListResponse)
def list_help_centers(
    context: ContextDep,
    state: str | None = Query(default=None, max_length=2),
    district: str | None = Query(default=None, max_length=100),
    center_type: str | None = Query(default=None, max_length=32),
) -> HelpCenterListResponse:
    """Return seeded help centers filtered by state, district, or center type."""

    statement = select(HelpCenter)
    if state is not None and state.strip():
        statement = statement.where(HelpCenter.state == state.strip().upper())
    if district is not None and district.strip():
        statement = statement.where(
            func.lower(HelpCenter.district) == district.strip().lower()
        )
    if center_type is not None and center_type.strip():
        statement = statement.where(
            HelpCenter.center_type == center_type.strip().lower()
        )
    statement = statement.order_by(HelpCenter.id.asc())
    with session_scope(context.session_factory) as session:
        rows = session.scalars(statement).all()
        centers = [HelpCenterResponse.model_validate(row) for row in rows]
    return HelpCenterListResponse(help_centers=centers, total=len(centers))


@router.get("/analytics/summary", response_model=AnalyticsSummaryResponse)
def get_analytics_summary(
    context: ContextDep,
    limit: int = Query(default=10, ge=1, le=50),
) -> AnalyticsSummaryResponse:
    """Return aggregate-only top matched schemes and top blocking fields."""

    with session_scope(context.session_factory) as session:
        summary = analytics_summary(session, limit=limit)
    return AnalyticsSummaryResponse.model_validate(summary)
