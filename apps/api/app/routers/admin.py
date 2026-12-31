"""Token-guarded admin rule portal and change-monitor endpoints."""

from __future__ import annotations

import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from ..context import ContextDep
from ..db import session_scope
from ..schemas import (
    ChangeMonitorRunResponse,
    ChangeTaskListResponse,
    ChangeTaskResolveRequest,
    ChangeTaskResponse,
    RuleCurrentYamlResponse,
    RulePreviewRequest,
    RulePreviewResponse,
    RuleSubmissionApproveResponse,
    RuleSubmissionCreateRequest,
    RuleSubmissionCreateResponse,
    RuleSubmissionListResponse,
    RuleSubmissionRejectRequest,
    RuleSubmissionResponse,
    RuleVersionListResponse,
    RuleVersionResponse,
)
from ..services.admin_rules import (
    AdminRuleError,
    approve_submission,
    create_submission,
    current_yaml_for_slug,
    list_submissions,
    list_versions,
    reject_submission,
    rollback_to_version,
    unified_yaml_diff,
    validate_proposed_yaml,
)
from ..services.catalog import find_scheme_by_slug
from ..services.change_monitor import (
    list_change_tasks,
    resolve_change_task,
    run_change_monitor,
)

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(
    context: ContextDep,
    x_admin_token: Annotated[str | None, Header(alias="X-Admin-Token")] = None,
) -> None:
    """Require the configured admin token in the ``X-Admin-Token`` header."""

    expected = context.settings.admin_api_token
    env = context.settings.env.strip().lower()
    if expected == "dev-admin-token" and env not in {"development", "local", "test"}:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin portal is disabled until ADMIN_API_TOKEN is configured",
        )
    if not expected or x_admin_token is None or not secrets.compare_digest(x_admin_token, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin token required",
        )


AdminGuard = Depends(require_admin)


def _not_found(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


@router.post(
    "/submissions",
    response_model=RuleSubmissionCreateResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[AdminGuard],
)
def submit_rule_change(
    payload: RuleSubmissionCreateRequest,
    context: ContextDep,
) -> RuleSubmissionCreateResponse:
    """Validate a proposed scheme YAML, evaluate its QA cases, and store it pending."""

    with session_scope(context.session_factory) as session:
        try:
            submission, cases_checked = create_submission(
                session,
                context,
                proposed_yaml=payload.proposed_yaml,
                submitted_by=payload.submitted_by,
                review_note=payload.review_note,
            )
        except AdminRuleError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
            ) from exc
        return RuleSubmissionCreateResponse(
            submission=RuleSubmissionResponse.model_validate(submission),
            cases_checked=cases_checked,
        )


@router.post(
    "/preview",
    response_model=RulePreviewResponse,
    dependencies=[AdminGuard],
)
def preview_rule_change(
    payload: RulePreviewRequest,
    context: ContextDep,
) -> RulePreviewResponse:
    """Validate proposed YAML and preview its diff without storing anything."""

    try:
        outcome = validate_proposed_yaml(payload.proposed_yaml)
    except AdminRuleError as exc:
        return RulePreviewResponse(
            valid=False,
            cases_checked=0,
            diff="",
            detail=str(exc),
            scheme_slug=None,
        )
    slug = outcome.scheme.get("slug")
    if not isinstance(slug, str) or find_scheme_by_slug(context.schemes, slug) is None:
        return RulePreviewResponse(
            valid=False,
            cases_checked=0,
            diff="",
            detail=f"unknown scheme slug '{slug}'",
            scheme_slug=slug if isinstance(slug, str) else None,
        )
    current_yaml = current_yaml_for_slug(context, slug)
    diff = unified_yaml_diff(current_yaml, payload.proposed_yaml, slug)
    return RulePreviewResponse(
        valid=True,
        cases_checked=outcome.cases_checked,
        diff=diff,
        detail=None,
        scheme_slug=slug,
    )


@router.get(
    "/schemes/{slug}/yaml",
    response_model=RuleCurrentYamlResponse,
    dependencies=[AdminGuard],
)
def get_scheme_yaml(slug: str, context: ContextDep) -> RuleCurrentYamlResponse:
    """Return the active YAML text for the admin form builder."""

    scheme = find_scheme_by_slug(context.schemes, slug)
    if scheme is None:
        raise _not_found("Scheme not found")
    version = scheme.get("version")
    return RuleCurrentYamlResponse(
        slug=slug,
        yaml_content=current_yaml_for_slug(context, slug),
        version=str(version) if version is not None else None,
    )


@router.get(
    "/submissions",
    response_model=RuleSubmissionListResponse,
    dependencies=[AdminGuard],
)
def get_submissions(
    context: ContextDep,
    submission_status: Annotated[str | None, Query(alias="status", max_length=16)] = None,
) -> RuleSubmissionListResponse:
    """List rule submissions, optionally filtered by status."""

    with session_scope(context.session_factory) as session:
        rows = list_submissions(session, status=submission_status)
        validated = [RuleSubmissionResponse.model_validate(row) for row in rows]
        return RuleSubmissionListResponse(submissions=validated, total=len(validated))


@router.post(
    "/submissions/{submission_id}/approve",
    response_model=RuleSubmissionApproveResponse,
    dependencies=[AdminGuard],
)
def approve_rule_submission(
    submission_id: str,
    context: ContextDep,
) -> RuleSubmissionApproveResponse:
    """Approve a pending submission, snapshot a RuleVersion, and activate the rules."""

    with session_scope(context.session_factory) as session:
        try:
            submission, version = approve_submission(session, context, submission_id)
        except LookupError as exc:
            raise _not_found(str(exc)) from exc
        except AdminRuleError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
            ) from exc
        return RuleSubmissionApproveResponse(
            submission=RuleSubmissionResponse.model_validate(submission),
            version=RuleVersionResponse.model_validate(version),
        )


@router.post(
    "/submissions/{submission_id}/reject",
    response_model=RuleSubmissionResponse,
    dependencies=[AdminGuard],
)
def reject_rule_submission(
    submission_id: str,
    context: ContextDep,
    payload: RuleSubmissionRejectRequest | None = None,
) -> RuleSubmissionResponse:
    """Reject a pending submission without changing active rules."""

    with session_scope(context.session_factory) as session:
        try:
            submission = reject_submission(
                session,
                submission_id,
                review_note=payload.review_note if payload is not None else None,
            )
        except LookupError as exc:
            raise _not_found(str(exc)) from exc
        except AdminRuleError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
            ) from exc
        return RuleSubmissionResponse.model_validate(submission)


@router.get(
    "/schemes/{slug}/versions",
    response_model=RuleVersionListResponse,
    dependencies=[AdminGuard],
)
def get_scheme_versions(slug: str, context: ContextDep) -> RuleVersionListResponse:
    """Return version snapshots for one scheme."""

    with session_scope(context.session_factory) as session:
        rows = list_versions(session, slug)
        validated = [RuleVersionResponse.model_validate(row) for row in rows]
        return RuleVersionListResponse(versions=validated, total=len(validated))


@router.post(
    "/schemes/{slug}/rollback/{version_number}",
    response_model=RuleVersionResponse,
    dependencies=[AdminGuard],
)
def rollback_scheme(
    slug: str,
    version_number: int,
    context: ContextDep,
) -> RuleVersionResponse:
    """Restore a prior RuleVersion and record a new version entry."""

    with session_scope(context.session_factory) as session:
        try:
            version = rollback_to_version(session, context, slug, version_number)
        except LookupError as exc:
            raise _not_found(str(exc)) from exc
        except AdminRuleError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
            ) from exc
        return RuleVersionResponse.model_validate(version)


@router.post(
    "/change-monitor/run",
    response_model=ChangeMonitorRunResponse,
    dependencies=[AdminGuard],
)
def run_monitor(context: ContextDep) -> ChangeMonitorRunResponse:
    """Hash official source pages and open review tasks for changes."""

    with session_scope(context.session_factory) as session:
        result = run_change_monitor(session, context.schemes, context.source_fetcher)
        return ChangeMonitorRunResponse(**result)


@router.get(
    "/change-tasks",
    response_model=ChangeTaskListResponse,
    dependencies=[AdminGuard],
)
def get_change_tasks(
    context: ContextDep,
    task_status: Annotated[str | None, Query(alias="status", max_length=16)] = None,
) -> ChangeTaskListResponse:
    """List change review tasks newest-first, optionally by status."""

    with session_scope(context.session_factory) as session:
        rows = list_change_tasks(session, status=task_status)
        validated = [ChangeTaskResponse.model_validate(row) for row in rows]
        return ChangeTaskListResponse(tasks=validated, total=len(validated))


@router.post(
    "/change-tasks/{task_id}/resolve",
    response_model=ChangeTaskResponse,
    dependencies=[AdminGuard],
)
def resolve_task(
    task_id: str,
    context: ContextDep,
    payload: ChangeTaskResolveRequest | None = None,
) -> ChangeTaskResponse:
    """Resolve or dismiss a change task; no scheme YAML is modified."""

    with session_scope(context.session_factory) as session:
        resolve_note = payload.resolution_note if payload is not None else None
        dismiss = payload.dismiss if payload is not None else False
        task = resolve_change_task(
            session,
            task_id,
            resolution_note=resolve_note,
            dismiss=dismiss,
        )
        if task is None:
            raise _not_found("Change task not found")
        return ChangeTaskResponse.model_validate(task)


__all__ = ["require_admin", "router"]
