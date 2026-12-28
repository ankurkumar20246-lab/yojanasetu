"""Privacy-preserving aggregate counters for evaluation analytics.

Only scheme IDs, deterministic statuses, and profile field names are stored.
Profiles, free-text input, client identifiers, and IP addresses are never
written to these tables.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from typing import TypedDict

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db.models import AggregateMetric

_ACTIVE_MISSING_STATUSES = frozenset({"NEED_MORE_INFO", "LIKELY"})


class SchemeMatchMetricDict(TypedDict):
    scheme_id: str
    status: str
    count: int


class BlockingFieldMetricDict(TypedDict):
    field: str
    count: int


class AnalyticsSummaryDict(TypedDict):
    top_matched_schemes: list[SchemeMatchMetricDict]
    top_blocking_fields: list[BlockingFieldMetricDict]


def _increments(
    results: Sequence[Mapping[str, object]],
) -> dict[tuple[str, str, str], int]:
    counts: dict[tuple[str, str, str], int] = {}
    for result in results:
        scheme_id = result.get("scheme_id")
        status = result.get("status")
        if isinstance(scheme_id, str) and isinstance(status, str):
            key = ("scheme_match", scheme_id, status)
            counts[key] = counts.get(key, 0) + 1
        if status in _ACTIVE_MISSING_STATUSES:
            missing_fields = result.get("missing_fields")
            if isinstance(missing_fields, list):
                for field in missing_fields:
                    if isinstance(field, str):
                        key = ("blocking_field", field, "missing")
                        counts[key] = counts.get(key, 0) + 1
    return counts


def record_evaluation_metrics(
    session: Session, results: Sequence[Mapping[str, object]]
) -> None:
    """Increment aggregate counters for one evaluation batch and commit."""

    counts = _increments(results)
    now = datetime.now(UTC)
    for (metric_type, metric_key, subkey), delta in counts.items():
        metric = session.scalar(
            select(AggregateMetric).where(
                AggregateMetric.metric_type == metric_type,
                AggregateMetric.key == metric_key,
                AggregateMetric.subkey == subkey,
            )
        )
        if metric is None:
            session.add(
                AggregateMetric(
                    metric_type=metric_type,
                    key=metric_key,
                    subkey=subkey,
                    count=delta,
                    updated_at=now,
                )
            )
        else:
            metric.count += delta
            metric.updated_at = now
    session.commit()


def analytics_summary(session: Session, limit: int = 10) -> AnalyticsSummaryDict:
    """Return top scheme matches and top blocking fields from aggregate rows."""

    match_rows = session.scalars(
        select(AggregateMetric)
        .where(AggregateMetric.metric_type == "scheme_match")
        .order_by(
            AggregateMetric.count.desc(),
            AggregateMetric.key.asc(),
            AggregateMetric.subkey.asc(),
        )
        .limit(limit)
    ).all()
    top_matches: list[SchemeMatchMetricDict] = [
        {"scheme_id": row.key, "status": row.subkey, "count": row.count} for row in match_rows
    ]

    field_rows = session.execute(
        select(AggregateMetric.key, AggregateMetric.count)
        .where(AggregateMetric.metric_type == "blocking_field")
        .order_by(AggregateMetric.count.desc(), AggregateMetric.key.asc())
        .limit(limit)
    ).all()
    top_fields: list[BlockingFieldMetricDict] = [
        {"field": key, "count": count} for key, count in field_rows
    ]
    return {
        "top_matched_schemes": top_matches,
        "top_blocking_fields": top_fields,
    }


__all__ = ["analytics_summary", "record_evaluation_metrics"]
