"""Official-source page-hash monitor.

Fetches each scheme's ``source_url`` through an injectable fetcher, stores only
SHA-256 hashes, and opens a :class:`ChangeReviewTask` when a hash changes. It
never edits, approves, or rewrites scheme YAML automatically.
"""

from __future__ import annotations

import hashlib
import uuid
from abc import ABC, abstractmethod
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from typing import TypedDict

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db.models import ChangeReviewTask

HASH_ALGORITHM = "sha256"
DEFAULT_TIMEOUT_SECONDS = 10.0


class ChangeMonitorFetchError(RuntimeError):
    """Raised when an official source page cannot be fetched."""


class SourceFetcher(ABC):
    """Minimal HTTP page fetcher interface used by the change monitor."""

    @abstractmethod
    def fetch(self, url: str) -> str:
        """Return the page body for ``url`` as text."""


class MockSourceFetcher(SourceFetcher):
    """Deterministic in-memory fetcher for local and test runs.

    ``pages`` may be mutated between monitor runs to simulate an official page
    change without any network access.
    """

    def __init__(self, pages: Mapping[str, str] | None = None) -> None:
        self.pages: dict[str, str] = dict(pages or {})

    def fetch(self, url: str) -> str:
        if url in self.pages:
            return self.pages[url]
        return f"YojanaSetu mock official source snapshot for {url}"


class HttpSourceFetcher(SourceFetcher):
    """Production fetcher using ``httpx`` with a bounded timeout."""

    def __init__(self, *, timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS) -> None:
        self._client = httpx.Client(timeout=timeout_seconds, follow_redirects=True)

    def fetch(self, url: str) -> str:
        try:
            response = self._client.get(url)
            response.raise_for_status()
            return response.text
        except (httpx.HTTPError, ValueError) as exc:
            raise ChangeMonitorFetchError(f"Failed to fetch {url}") from exc

    def close(self) -> None:
        self._client.close()


def get_source_fetcher(mock_mode: bool) -> SourceFetcher:
    """Return the mock fetcher in mock mode and the HTTP fetcher otherwise."""

    if mock_mode:
        return MockSourceFetcher()
    return HttpSourceFetcher()


def page_hash(content: str) -> str:
    """Return the lowercase SHA-256 hex digest of ``content``."""

    return hashlib.sha256(content.encode("utf-8")).hexdigest()


class ChangeMonitorRunResult(TypedDict):
    checked: int
    changed: int
    baseline_created: int
    tasks_created: int
    failures: list[str]


def _latest_task(
    session: Session, scheme_slug: str, source_url: str
) -> ChangeReviewTask | None:
    return session.scalar(
        select(ChangeReviewTask)
        .where(
            ChangeReviewTask.scheme_slug == scheme_slug,
            ChangeReviewTask.source_url == source_url,
        )
        .order_by(ChangeReviewTask.detected_at.desc(), ChangeReviewTask.id.desc())
        .limit(1)
    )


def run_change_monitor(
    session: Session,
    schemes: Sequence[Mapping[str, object]],
    fetcher: SourceFetcher,
    *,
    now: datetime | None = None,
) -> ChangeMonitorRunResult:
    """Check every scheme source URL and open review tasks for hash changes."""

    detected_at = now or datetime.now(UTC)
    checked = 0
    changed = 0
    baseline_created = 0
    tasks_created = 0
    failures: list[str] = []

    for scheme in schemes:
        scheme_id = scheme.get("id")
        scheme_slug = scheme.get("slug")
        source_url = scheme.get("source_url")
        if (
            not isinstance(scheme_id, str)
            or not isinstance(scheme_slug, str)
            or not isinstance(source_url, str)
            or not source_url
        ):
            continue
        try:
            content = fetcher.fetch(source_url)
        except (ChangeMonitorFetchError, OSError, ValueError):
            failures.append(scheme_slug)
            continue
        checked += 1
        digest = page_hash(content)
        previous = _latest_task(session, scheme_slug, source_url)
        if previous is None:
            session.add(
                ChangeReviewTask(
                    id=str(uuid.uuid4()),
                    scheme_id=scheme_id,
                    scheme_slug=scheme_slug,
                    source_url=source_url,
                    old_hash=None,
                    new_hash=digest,
                    status="resolved",
                    detected_at=detected_at,
                    resolved_at=detected_at,
                    resolution_note="baseline",
                )
            )
            baseline_created += 1
            continue
        if previous.new_hash == digest:
            continue
        changed += 1
        open_task = session.scalar(
            select(ChangeReviewTask).where(
                ChangeReviewTask.scheme_slug == scheme_slug,
                ChangeReviewTask.source_url == source_url,
                ChangeReviewTask.status == "open",
                ChangeReviewTask.new_hash == digest,
            )
        )
        if open_task is not None:
            continue
        session.add(
            ChangeReviewTask(
                id=str(uuid.uuid4()),
                scheme_id=scheme_id,
                scheme_slug=scheme_slug,
                source_url=source_url,
                old_hash=previous.new_hash,
                new_hash=digest,
                status="open",
                detected_at=detected_at,
            )
        )
        tasks_created += 1

    session.commit()
    return {
        "checked": checked,
        "changed": changed,
        "baseline_created": baseline_created,
        "tasks_created": tasks_created,
        "failures": failures,
    }


def list_change_tasks(
    session: Session, *, status: str | None = None, limit: int = 200
) -> list[ChangeReviewTask]:
    """Return change review tasks newest-first."""

    query = select(ChangeReviewTask)
    if status is not None:
        query = query.where(ChangeReviewTask.status == status)
    return list(
        session.scalars(
            query.order_by(ChangeReviewTask.detected_at.desc(), ChangeReviewTask.id.desc()).limit(
                limit
            )
        ).all()
    )


def resolve_change_task(
    session: Session,
    task_id: str,
    *,
    resolution_note: str | None = None,
    dismiss: bool = False,
    now: datetime | None = None,
) -> ChangeReviewTask | None:
    """Mark a review task resolved (or dismissed) without editing any rule YAML."""

    task = session.get(ChangeReviewTask, task_id)
    if task is None:
        return None
    if task.status == "open":
        task.status = "dismissed" if dismiss else "resolved"
        task.resolved_at = now or datetime.now(UTC)
        task.resolution_note = resolution_note
        session.commit()
    return task


__all__ = [
    "ChangeMonitorFetchError",
    "ChangeMonitorRunResult",
    "HttpSourceFetcher",
    "MockSourceFetcher",
    "SourceFetcher",
    "get_source_fetcher",
    "list_change_tasks",
    "page_hash",
    "resolve_change_task",
    "run_change_monitor",
]
