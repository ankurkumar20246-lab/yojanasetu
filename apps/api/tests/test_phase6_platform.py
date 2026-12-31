"""Phase 6 tests: 20 schemes, admin rule portal, change monitor, Q&A, public API, bot."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Callable
from pathlib import Path
from typing import cast

from fastapi import FastAPI
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator, FormatChecker
from sqlalchemy import text

from app.config import Settings
from app.db import session_scope
from app.rules_engine import evaluate_scheme, freshness_status, load_schemes, parse_scheme_yaml
from app.services.change_monitor import (
    ChangeMonitorFetchError,
    MockSourceFetcher,
    SourceFetcher,
    page_hash,
)
from app.services.rag_qa import UNKNOWN_ANSWER

REPO_ROOT = Path(__file__).resolve().parents[3]
SCHEMES_DIR = REPO_ROOT / "schemes"
SCHEMA_DIR = REPO_ROOT / "packages" / "rules-schema"
PM_KISAN_YAML = REPO_ROOT / "schemes" / "central" / "pm-kisan.yaml"
ADMIN_HEADERS = {"X-Admin-Token": "test-admin-token"}

CENTRAL_NEW = {
    "pm-fasal-bima",
    "pmay-gramin",
    "pm-ujjwala",
    "pm-svanidhi",
    "pm-mudra",
    "e-shram-pmsym",
    "nsap-indira-gandhi-widow",
    "pm-jan-dhan",
}
UP_NEW = {
    "up-widow-pension",
    "up-divyangjan-pension",
    "up-pre-matric-scholarship",
    "up-vishwakarma-shram-samman",
    "up-kisan-uday",
    "up-matritva-shishu-balika",
    "up-cm-abhyudaya",
}
REQUIRED_CATEGORIES = {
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
}
FORBIDDEN_PII_COLUMNS = {
    "aadhaar",
    "aadhaar_number",
    "account_number",
    "bank_account",
    "bank_account_number",
    "citizen_name",
    "full_name",
    "date_of_birth",
    "dob",
    "mobile",
    "phone",
    "phone_number",
    "ip_address",
    "profile",
    "profile_data",
}


def _admin_settings(settings_factory: Callable[..., Settings], **overrides: object) -> Settings:
    return settings_factory(admin_api_token="test-admin-token", **overrides)


def _modified_pm_kisan(version: str) -> str:
    original = PM_KISAN_YAML.read_text(encoding="utf-8")
    updated = original.replace("version: 1.0.0", f"version: {version}", 1)
    assert updated != original
    return updated


def _broken_expected_status(version: str) -> str:
    updated = _modified_pm_kisan(version).replace(
        "expected_status: ELIGIBLE", "expected_status: NOT_ELIGIBLE", 1
    )
    assert "expected_status: NOT_ELIGIBLE" in updated
    return updated


def _table_counts(app: FastAPI) -> dict[str, int]:
    with app.state.context.engine.connect() as connection:
        tables = [
            "feedback_reports",
            "help_centers",
            "aggregate_metrics",
            "rule_submissions",
            "rule_versions",
            "change_review_tasks",
        ]
        return {
            table: int(connection.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar_one())
            for table in tables
        }


# --------------------------------------------------------------------------- schemes


def test_twenty_schemes_are_schema_valid_fresh_and_all_cases_pass() -> None:
    schemes = load_schemes()
    assert len(schemes) == 20
    by_slug = {str(scheme["slug"]): scheme for scheme in schemes}
    assert CENTRAL_NEW.issubset(by_slug)
    assert UP_NEW.issubset(by_slug)
    assert {slug for slug, s in by_slug.items() if s["level"] == "central"} == CENTRAL_NEW | {
        "pm-jay",
        "pm-kisan",
    }
    assert {slug for slug, s in by_slug.items() if s["level"] == "state"} == UP_NEW | {
        "up-kanya-sumangala",
        "up-post-matric-scholarship",
        "up-vriddhavastha-pension",
    }
    assert {str(scheme["category"]) for scheme in schemes} == REQUIRED_CATEGORIES

    schema = json.loads((SCHEMA_DIR / "scheme.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema, format_checker=FormatChecker())

    total_cases = 0
    for scheme in schemes:
        slug = str(scheme["slug"])
        errors = list(validator.iter_errors(scheme))
        assert not errors, (slug, [error.message for error in errors])
        title = cast(dict[str, object], scheme["title"])
        summary = cast(dict[str, object], scheme["summary"])
        assert isinstance(title.get("en"), str) and title["en"].strip()
        assert isinstance(title.get("hi"), str) and title["hi"].strip()
        assert isinstance(summary.get("en"), str) and summary["en"].strip()
        assert isinstance(summary.get("hi"), str) and summary["hi"].strip()
        clauses = cast(list[object], scheme["rule_clauses"])
        assert len(clauses) >= 1
        source_url = str(scheme["source_url"])
        assert ".gov.in" in source_url or ".nic.in" in source_url
        assert str(scheme["official_url"]).startswith("https://")
        assert scheme["needs_verification"] is True
        assert freshness_status(str(scheme["last_verified"])) in {"current", "due_soon"}
        test_cases = cast(list[dict[str, object]], scheme["test_cases"])
        assert len(test_cases) >= 5
        for test_case in test_cases:
            result = evaluate_scheme(
                cast(dict[str, object], test_case["profile"]), scheme, "en"
            )
            assert result["status"] == test_case["expected_status"], (
                slug,
                test_case["name"],
            )
            if "expected_missing_fields" in test_case:
                assert result["missing_fields"] == sorted(
                    cast(list[str], test_case["expected_missing_fields"])
                )
            total_cases += 1

        for path in (SCHEMES_DIR / "central" / f"{slug}.yaml", SCHEMES_DIR / "up" / f"{slug}.yaml"):
            if path.is_file():
                assert parse_scheme_yaml(path.read_text(encoding="utf-8"))["slug"] == slug
                break
        else:  # pragma: no cover - defensive
            raise AssertionError(f"YAML file not found for {slug}")

    assert total_cases == 147
    assert total_cases >= 100


# --------------------------------------------------------------------------- admin auth


def test_admin_endpoints_require_configured_token(
    settings_factory: Callable[..., Settings],
    app_factory: Callable[..., FastAPI],
) -> None:
    application = app_factory(settings=_admin_settings(settings_factory))
    with TestClient(application) as client:
        endpoints: list[tuple[str, str, dict[str, object] | None]] = [
            ("GET", "/api/v1/admin/submissions", None),
            ("POST", "/api/v1/admin/submissions", {"proposed_yaml": "x"}),
            ("POST", "/api/v1/admin/preview", {"proposed_yaml": "x"}),
            ("POST", "/api/v1/admin/submissions/missing/approve", None),
            ("POST", "/api/v1/admin/submissions/missing/reject", None),
            ("GET", "/api/v1/admin/schemes/pm-kisan/versions", None),
            ("GET", "/api/v1/admin/schemes/pm-kisan/yaml", None),
            ("POST", "/api/v1/admin/schemes/pm-kisan/rollback/1", None),
            ("POST", "/api/v1/admin/change-monitor/run", None),
            ("GET", "/api/v1/admin/change-tasks", None),
            ("POST", "/api/v1/admin/change-tasks/missing/resolve", None),
        ]
        for method, path, body in endpoints:
            missing = client.request(method, path, json=body)
            assert missing.status_code == 401, (method, path, missing.status_code)
            wrong = client.request(
                method, path, json=body, headers={"X-Admin-Token": "wrong-token"}
            )
            assert wrong.status_code == 401, (method, path, wrong.status_code)

        ok = client.get("/api/v1/admin/submissions", headers=ADMIN_HEADERS)
        assert ok.status_code == 200
        assert ok.json() == {"submissions": [], "total": 0}


# --------------------------------------------------------------------------- admin rules


def test_admin_submission_validation_diff_versions_and_rollback(
    settings_factory: Callable[..., Settings],
    app_factory: Callable[..., FastAPI],
    tmp_path: Path,
) -> None:
    rules_dir = tmp_path / "rules"
    application = app_factory(
        settings=_admin_settings(settings_factory),
        rules_dir=rules_dir,
    )
    with TestClient(application) as client:
        baseline_yaml = client.get(
            "/api/v1/admin/schemes/pm-kisan/yaml", headers=ADMIN_HEADERS
        ).json()
        assert baseline_yaml["version"] == "1.0.0"
        assert "version: 1.0.0" in baseline_yaml["yaml_content"]

        invalid_schema = _modified_pm_kisan("1.0.1").replace(
            "level: central", "level: galaxy", 1
        )
        schema_response = client.post(
            "/api/v1/admin/submissions",
            json={"proposed_yaml": invalid_schema},
            headers=ADMIN_HEADERS,
        )
        assert schema_response.status_code == 422

        failing_case = _broken_expected_status("1.0.1")
        failing_response = client.post(
            "/api/v1/admin/submissions",
            json={"proposed_yaml": failing_case},
            headers=ADMIN_HEADERS,
        )
        assert failing_response.status_code == 422
        assert "test case" in failing_response.text.lower()

        unknown_slug = _modified_pm_kisan("1.0.1").replace(
            "slug: pm-kisan", "slug: pm-not-real", 1
        ).replace("id: pm-kisan", "id: pm-not-real", 1)
        assert (
            client.post(
                "/api/v1/admin/submissions",
                json={"proposed_yaml": unknown_slug},
                headers=ADMIN_HEADERS,
            ).status_code
            == 422
        )
        assert client.get("/api/v1/admin/submissions", headers=ADMIN_HEADERS).json()["total"] == 0

        # Preview validates and shows a diff without storing a submission.
        preview = client.post(
            "/api/v1/admin/preview",
            json={"proposed_yaml": _modified_pm_kisan("1.0.1")},
            headers=ADMIN_HEADERS,
        )
        assert preview.status_code == 200
        preview_body = preview.json()
        assert preview_body["valid"] is True
        assert preview_body["scheme_slug"] == "pm-kisan"
        assert "-version: 1.0.0" in preview_body["diff"]
        assert "+version: 1.0.1" in preview_body["diff"]
        assert preview_body["cases_checked"] >= 5
        preview_invalid = client.post(
            "/api/v1/admin/preview",
            json={"proposed_yaml": failing_case},
            headers=ADMIN_HEADERS,
        ).json()
        assert preview_invalid["valid"] is False
        assert preview_invalid["diff"] == ""

        v1_yaml = _modified_pm_kisan("1.0.1")
        created = client.post(
            "/api/v1/admin/submissions",
            json={
                "proposed_yaml": v1_yaml,
                "submitted_by": "reviewer",
                "review_note": "Bump scheme version",
            },
            headers=ADMIN_HEADERS,
        )
        assert created.status_code == 201, created.text
        created_body = created.json()
        assert created_body["cases_checked"] >= 5
        submission = created_body["submission"]
        assert submission["status"] == "pending"
        assert submission["scheme_slug"] == "pm-kisan"
        assert submission["base_version"] == "1.0.0"
        assert "-version: 1.0.0" in submission["diff"]
        assert "+version: 1.0.1" in submission["diff"]
        assert submission["submitted_by"] == "reviewer"

        pending = client.get(
            "/api/v1/admin/submissions", params={"status": "pending"}, headers=ADMIN_HEADERS
        ).json()
        assert pending["total"] == 1

        approved = client.post(
            f"/api/v1/admin/submissions/{submission['id']}/approve",
            headers=ADMIN_HEADERS,
        )
        assert approved.status_code == 200, approved.text
        approved_body = approved.json()
        assert approved_body["submission"]["status"] == "approved"
        version1 = approved_body["version"]
        assert version1["version_number"] == 1
        assert version1["yaml_content"] == v1_yaml
        assert version1["submission_id"] == submission["id"]

        # Active in-memory catalog and the temp rules directory both updated.
        catalog_scheme = client.get("/api/v1/schemes/pm-kisan").json()
        assert catalog_scheme["version"] == "1.0.1"
        written = rules_dir / "central" / "pm-kisan.yaml"
        assert written.read_text(encoding="utf-8") == v1_yaml
        assert (
            client.post(
                f"/api/v1/admin/submissions/{submission['id']}/approve",
                headers=ADMIN_HEADERS,
            ).status_code
            == 422
        )

        v2_yaml = _modified_pm_kisan("1.0.2")
        second = client.post(
            "/api/v1/admin/submissions",
            json={"proposed_yaml": v2_yaml},
            headers=ADMIN_HEADERS,
        ).json()["submission"]
        assert "-version: 1.0.1" in second["diff"]
        assert "+version: 1.0.2" in second["diff"]
        approved2 = client.post(
            f"/api/v1/admin/submissions/{second['id']}/approve",
            headers=ADMIN_HEADERS,
        )
        assert approved2.status_code == 200
        assert approved2.json()["version"]["version_number"] == 2
        assert client.get("/api/v1/schemes/pm-kisan").json()["version"] == "1.0.2"

        versions = client.get(
            "/api/v1/admin/schemes/pm-kisan/versions", headers=ADMIN_HEADERS
        ).json()
        assert versions["total"] == 2
        assert [row["version_number"] for row in versions["versions"]] == [1, 2]
        assert versions["versions"][0]["yaml_content"] == v1_yaml
        assert versions["versions"][1]["yaml_content"] == v2_yaml

        rollback = client.post(
            "/api/v1/admin/schemes/pm-kisan/rollback/1", headers=ADMIN_HEADERS
        )
        assert rollback.status_code == 200, rollback.text
        rollback_body = rollback.json()
        assert rollback_body["version_number"] == 3
        assert rollback_body["yaml_content"] == v1_yaml
        assert rollback_body["change_note"] == "Rollback to version 1"
        assert client.get("/api/v1/schemes/pm-kisan").json()["version"] == "1.0.1"
        assert written.read_text(encoding="utf-8") == v1_yaml
        assert (
            client.get(
                "/api/v1/admin/schemes/pm-kisan/yaml", headers=ADMIN_HEADERS
            ).json()["yaml_content"]
            == v1_yaml
        )
        versions_after = client.get(
            "/api/v1/admin/schemes/pm-kisan/versions", headers=ADMIN_HEADERS
        ).json()
        assert [row["version_number"] for row in versions_after["versions"]] == [1, 2, 3]
        assert (
            client.post(
                "/api/v1/admin/schemes/pm-kisan/rollback/99", headers=ADMIN_HEADERS
            ).status_code
            == 404
        )

        rejected_source = client.post(
            "/api/v1/admin/submissions",
            json={"proposed_yaml": _modified_pm_kisan("1.0.3")},
            headers=ADMIN_HEADERS,
        ).json()["submission"]
        rejected = client.post(
            f"/api/v1/admin/submissions/{rejected_source['id']}/reject",
            json={"review_note": "Not needed"},
            headers=ADMIN_HEADERS,
        )
        assert rejected.status_code == 200
        assert rejected.json()["status"] == "rejected"
        assert rejected.json()["review_note"] == "Not needed"
        assert client.get("/api/v1/schemes/pm-kisan").json()["version"] == "1.0.1"
        assert (
            client.post(
                f"/api/v1/admin/submissions/{rejected_source['id']}/approve",
                headers=ADMIN_HEADERS,
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v1/admin/submissions/does-not-exist/approve",
                headers=ADMIN_HEADERS,
            ).status_code
            == 404
        )
        rejected_list = client.get(
            "/api/v1/admin/submissions",
            params={"status": "rejected"},
            headers=ADMIN_HEADERS,
        ).json()
        assert rejected_list["total"] == 1


def test_admin_approval_is_validated_even_if_stored_yaml_was_tampered(
    settings_factory: Callable[..., Settings],
    app_factory: Callable[..., FastAPI],
) -> None:
    application = app_factory(settings=_admin_settings(settings_factory))
    with TestClient(application) as client:
        created = client.post(
            "/api/v1/admin/submissions",
            json={"proposed_yaml": _modified_pm_kisan("1.0.1")},
            headers=ADMIN_HEADERS,
        )
        assert created.status_code == 201
        submission_id = created.json()["submission"]["id"]
        with session_scope(application.state.context.session_factory) as session:
            from app.db.models import RuleSubmission

            row = session.get(RuleSubmission, submission_id)
            assert row is not None
            row.proposed_yaml = _broken_expected_status("1.0.1")
        response = client.post(
            f"/api/v1/admin/submissions/{submission_id}/approve",
            headers=ADMIN_HEADERS,
        )
        assert response.status_code == 422
        assert client.get("/api/v1/schemes/pm-kisan").json()["version"] == "1.0.0"


# --------------------------------------------------------------------------- change monitor


def test_change_monitor_detects_hash_changes_without_editing_yaml(
    app: FastAPI,
    client: TestClient,
) -> None:
    context = app.state.context
    fetcher = cast(MockSourceFetcher, context.source_fetcher)
    assert page_hash("same") == hashlib.sha256(b"same").hexdigest()

    initial_yaml = client.get(
        "/api/v1/admin/schemes/pm-kisan/yaml",
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()["yaml_content"]

    first = client.post(
        "/api/v1/admin/change-monitor/run",
        headers={"X-Admin-Token": "dev-admin-token"},
    )
    assert first.status_code == 200, first.text
    first_body = first.json()
    assert first_body == {
        "checked": 20,
        "changed": 0,
        "baseline_created": 20,
        "tasks_created": 0,
        "failures": [],
    }
    open_tasks = client.get(
        "/api/v1/admin/change-tasks",
        params={"status": "open"},
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()
    assert open_tasks == {"tasks": [], "total": 0}

    pm_kisan = next(s for s in context.schemes if s["slug"] == "pm-kisan")
    source_url = cast(str, pm_kisan["source_url"])
    fetcher.pages[source_url] = "updated official page content"

    second = client.post(
        "/api/v1/admin/change-monitor/run",
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()
    assert second["checked"] == 20
    assert second["changed"] == 1
    assert second["tasks_created"] == 1
    assert second["baseline_created"] == 0

    tasks = client.get(
        "/api/v1/admin/change-tasks",
        params={"status": "open"},
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()
    assert tasks["total"] == 1
    task = tasks["tasks"][0]
    assert task["scheme_slug"] == "pm-kisan"
    assert task["source_url"] == source_url
    assert task["status"] == "open"
    assert task["old_hash"] is not None and len(task["old_hash"]) == 64
    assert len(task["new_hash"]) == 64
    assert task["old_hash"] != task["new_hash"]
    assert task["resolved_at"] is None

    # Re-running with the same page does not duplicate the open task.
    repeat = client.post(
        "/api/v1/admin/change-monitor/run",
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()
    assert repeat["tasks_created"] == 0
    assert repeat["changed"] == 0

    # Monitor never edits YAML, opens submissions, or creates rule versions.
    after_yaml = client.get(
        "/api/v1/admin/schemes/pm-kisan/yaml",
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()["yaml_content"]
    assert after_yaml == initial_yaml
    assert (
        client.get(
            "/api/v1/admin/submissions", headers={"X-Admin-Token": "dev-admin-token"}
        ).json()["total"]
        == 0
    )
    assert (
        client.get(
            "/api/v1/admin/schemes/pm-kisan/versions",
            headers={"X-Admin-Token": "dev-admin-token"},
        ).json()["total"]
        == 0
    )

    resolved = client.post(
        f"/api/v1/admin/change-tasks/{task['id']}/resolve",
        json={"resolution_note": "Reviewed official page, no rule change needed"},
        headers={"X-Admin-Token": "dev-admin-token"},
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "resolved"
    assert resolved.json()["resolution_note"] == "Reviewed official page, no rule change needed"
    assert resolved.json()["resolved_at"] is not None

    fetcher.pages[source_url] = "second official update"
    third = client.post(
        "/api/v1/admin/change-monitor/run",
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()
    assert third["tasks_created"] == 1
    again = client.get(
        "/api/v1/admin/change-tasks",
        params={"status": "open"},
        headers={"X-Admin-Token": "dev-admin-token"},
    ).json()
    assert again["total"] == 1
    dismissed = client.post(
        f"/api/v1/admin/change-tasks/{again['tasks'][0]['id']}/resolve",
        json={"dismiss": True},
        headers={"X-Admin-Token": "dev-admin-token"},
    )
    assert dismissed.json()["status"] == "dismissed"
    missing = client.post(
        "/api/v1/admin/change-tasks/not-real/resolve",
        headers={"X-Admin-Token": "dev-admin-token"},
    )
    assert missing.status_code == 404


class _FailingFetcher(SourceFetcher):
    def __init__(self, fail_urls: set[str]) -> None:
        self.fail_urls = fail_urls

    def fetch(self, url: str) -> str:
        if url in self.fail_urls:
            raise ChangeMonitorFetchError("offline")
        return f"ok:{url}"


def test_change_monitor_records_fetch_failures_and_celery_is_import_safe(
    settings_factory: Callable[..., Settings],
    app_factory: Callable[..., FastAPI],
) -> None:
    pm_kisan = next(scheme for scheme in load_schemes() if scheme["slug"] == "pm-kisan")
    application = app_factory(
        settings=_admin_settings(settings_factory),
        source_fetcher=_FailingFetcher({str(pm_kisan["source_url"])}),
    )
    with TestClient(application) as client:
        result = client.post(
            "/api/v1/admin/change-monitor/run", headers=ADMIN_HEADERS
        ).json()
        assert result["checked"] == 19
        assert result["failures"] == ["pm-kisan"]
        assert result["tasks_created"] == 0

    from app.tasks.celery_app import BEAT_SCHEDULE, celery_app, run_change_monitor_task

    assert "change-monitor-hourly" in BEAT_SCHEDULE
    assert celery_app.conf.beat_schedule is BEAT_SCHEDULE
    task_result = run_change_monitor_task()
    assert task_result["task"] == "change_monitor"
    assert task_result["mock_mode"] is True


# --------------------------------------------------------------------------- RAG Q&A


def test_qa_returns_grounded_citations_from_loaded_scheme_fields(client: TestClient) -> None:
    response = client.post(
        "/api/v1/qa",
        json={"question": "What income support does PM-Kisan give farmers?", "lang": "en"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["grounded"] is True
    assert "Information only" in body["disclaimer"]
    assert body["answer"].strip()
    assert body["citations"]
    for citation in body["citations"]:
        assert set(citation) == {
            "scheme_id",
            "slug",
            "title",
            "section",
            "source_url",
            "excerpt",
        }
        assert citation["source_url"].startswith("https://")
        assert ".gov.in" in citation["source_url"] or ".nic.in" in citation["source_url"]
        assert citation["scheme_id"] == citation["slug"]
        assert citation["excerpt"] in body["answer"]

    scoped = client.post(
        "/api/v1/qa",
        json={
            "question": "What documents are required?",
            "lang": "en",
            "scheme_slug": "pm-kisan",
        },
    ).json()
    assert scoped["grounded"] is True
    assert scoped["citations"]
    assert all(citation["slug"] == "pm-kisan" for citation in scoped["citations"])

    hindi = client.post(
        "/api/v1/qa",
        json={"question": "पीएम किसान योजना क्या है?", "lang": "hi"},
    ).json()
    assert hindi["grounded"] is True
    assert hindi["citations"]
    assert "केवल जानकारी" in hindi["disclaimer"]


def test_qa_unknown_questions_are_not_grounded_and_invent_nothing(client: TestClient) -> None:
    unknowns = [
        "What is the weather forecast on Mars tomorrow?",
        "Who won the 1998 football world cup?",
        "What is the capital city of Atlantis?",
    ]
    for question in unknowns:
        response = client.post("/api/v1/qa", json={"question": question, "lang": "en"})
        assert response.status_code == 200
        body = response.json()
        assert body == {
            "answer": UNKNOWN_ANSWER,
            "grounded": False,
            "citations": [],
            "disclaimer": body["disclaimer"],
        }
        assert "does not decide eligibility" in body["disclaimer"]

    hindi_unknown = client.post(
        "/api/v1/qa",
        json={"question": "मंगल ग्रह का मौसम कैसा है?", "lang": "hi"},
    ).json()
    assert hindi_unknown["grounded"] is False
    assert hindi_unknown["citations"] == []
    assert "मुझे नहीं पता" in hindi_unknown["answer"]
    assert hindi_unknown["answer"] != UNKNOWN_ANSWER

    missing = client.post(
        "/api/v1/qa",
        json={"question": "documents", "lang": "en", "scheme_slug": "not-a-scheme"},
    )
    assert missing.status_code == 404
    blank = client.post("/api/v1/qa", json={"question": "   ", "lang": "en"})
    assert blank.status_code == 422


# --------------------------------------------------------------------------- public API


def test_public_api_lists_filters_paginates_and_is_cacheable(client: TestClient) -> None:
    listing = client.get("/api/v1/public/schemes", params={"limit": 5, "offset": 0})
    assert listing.status_code == 200
    assert listing.headers.get("cache-control", "").startswith("public")
    body = listing.json()
    assert body["total"] == 20
    assert body["limit"] == 5
    assert body["offset"] == 0
    assert len(body["schemes"]) == 5
    first_ids = [scheme["id"] for scheme in body["schemes"]]

    second_page = client.get("/api/v1/public/schemes", params={"limit": 5, "offset": 5}).json()
    assert len(second_page["schemes"]) == 5
    assert set(first_ids).isdisjoint(scheme["id"] for scheme in second_page["schemes"])

    central = client.get("/api/v1/public/schemes", params={"level": "central", "limit": 100}).json()
    assert central["total"] == 10
    assert all(scheme["level"] == "central" for scheme in central["schemes"])

    state_level = client.get(
        "/api/v1/public/schemes", params={"level": "state", "limit": 100}
    ).json()
    assert state_level["total"] == 10
    assert all(scheme["level"] == "state" for scheme in state_level["schemes"])

    up = client.get("/api/v1/public/schemes", params={"state": "UP", "limit": 100}).json()
    assert up["total"] == 10
    assert all(scheme["state"] == "UP" for scheme in up["schemes"])

    farmers = client.get(
        "/api/v1/public/schemes", params={"category": "farmer", "limit": 100}
    ).json()
    assert farmers["total"] >= 1
    assert all(scheme["category"] == "farmer" for scheme in farmers["schemes"])

    assert client.get("/api/v1/public/schemes", params={"limit": 0}).status_code == 422
    assert client.get("/api/v1/public/schemes", params={"limit": 101}).status_code == 422

    detail = client.get("/api/v1/public/schemes/pm-kisan", params={"lang": "hi"})
    assert detail.status_code == 200
    assert detail.headers.get("cache-control", "").startswith("public")
    detail_body = detail.json()
    assert detail_body["slug"] == "pm-kisan"
    assert "किसान" in detail_body["title"]
    assert client.get("/api/v1/public/schemes/no-such-scheme").status_code == 404


def test_public_stats_are_aggregate_only(app: FastAPI, client: TestClient) -> None:
    before = _table_counts(app)
    response = client.get("/api/v1/public/stats")
    assert response.status_code == 200
    assert response.headers.get("cache-control", "").startswith("public")
    body = response.json()
    assert set(body) == {
        "total_schemes",
        "needs_verification",
        "by_level",
        "by_category",
        "freshness",
        "latest_verified",
        "oldest_verified",
    }
    assert body["total_schemes"] == 20
    assert body["needs_verification"] == 20
    assert body["by_level"] == {"central": 10, "state": 10}
    assert sum(body["by_category"].values()) == 20
    assert set(body["by_category"]) == REQUIRED_CATEGORIES
    assert set(body["freshness"]) == {"current", "due_soon", "stale"}
    assert sum(body["freshness"].values()) == 20
    assert body["latest_verified"] == "2026-12-30"
    assert body["oldest_verified"] == "2026-12-28"
    assert _table_counts(app) == before


# --------------------------------------------------------------------------- bot webhook


def test_bot_webhooks_handle_whatsapp_and_sms_without_persisting_pii(
    app: FastAPI,
    client: TestClient,
) -> None:
    before = _table_counts(app)

    whatsapp = client.post(
        "/api/v1/bot/webhook/whatsapp",
        json={
            "from": "919876543210",
            "message": "PM Kisan farmer income support",
            "lang": "en",
        },
    )
    assert whatsapp.status_code == 200, whatsapp.text
    wa_body = whatsapp.json()
    assert wa_body["channel"] == "whatsapp"
    assert "pm-kisan" in wa_body["matched_schemes"]
    assert len(wa_body["session_id"]) == 24
    assert "919876543210" not in wa_body["session_id"]
    assert "919876543210" not in whatsapp.text
    assert wa_body["outbound"]["channel"] == "whatsapp"
    assert wa_body["outbound"]["messaging_product"] == "whatsapp"
    assert wa_body["outbound"]["type"] == "text"
    assert wa_body["outbound"]["text"] == {"body": wa_body["reply"]}
    assert "Information only" in wa_body["reply"]

    nested = client.post(
        "/api/v1/bot/webhook/whatsapp",
        json={
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "messages": [
                                    {
                                        "from": "919876543210",
                                        "text": {"body": "widow pension"},
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        },
    )
    assert nested.status_code == 200, nested.text
    assert "up-widow-pension" in nested.json()["matched_schemes"]

    sms = client.post(
        "/api/v1/bot/webhook/sms",
        json={"From": "9876543210", "Body": "student scholarship", "lang": "en"},
    )
    assert sms.status_code == 200, sms.text
    sms_body = sms.json()
    assert sms_body["channel"] == "sms"
    assert isinstance(sms_body["outbound"]["text"], str)
    assert sms_body["outbound"]["messaging_product"] == "sms"
    assert any("scholarship" in slug for slug in sms_body["matched_schemes"])

    no_match = client.post(
        "/api/v1/bot/webhook/sms",
        json={"from": "9876543210", "message": "zzzz qqqq", "lang": "en"},
    )
    assert no_match.status_code == 200
    assert no_match.json()["matched_schemes"] == []
    assert "could not find" in no_match.json()["reply"]

    hindi_no_match = client.post(
        "/api/v1/bot/webhook/whatsapp",
        json={"from": "9876543210", "message": "zzzz qqqq", "lang": "hi"},
    )
    assert hindi_no_match.status_code == 200
    assert "कोई मिलान नहीं" in hindi_no_match.json()["reply"]

    for bad_message in (
        "My Aadhaar is 123456789012 please check",
        "Aadhaar 1234 5678 9012 please check",
        "Number 1234-5678-9012 please check",
    ):
        rejected = client.post(
            "/api/v1/bot/webhook/whatsapp",
            json={"from": "919876543210", "message": bad_message},
        )
        assert rejected.status_code == 422, bad_message
        assert "123456789012" not in rejected.text
        assert "1234 5678 9012" not in rejected.text
        assert "1234-5678-9012" not in rejected.text

    assert (
        client.post(
            "/api/v1/bot/webhook/telegram",
            json={"from": "abc", "message": "hello"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/bot/webhook/sms",
            json={"from": "9876543210", "message": "   "},
        ).status_code
        == 422
    )

    # Nothing was written to any database table for any bot interaction.
    assert _table_counts(app) == before
