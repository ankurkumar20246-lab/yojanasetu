"""Phase 2 tests for Alembic, seed data, persistence, privacy, and middleware."""

from __future__ import annotations

import sys
import types
from collections.abc import Callable
from datetime import datetime
from pathlib import Path
from typing import cast

import pytest
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, inspect, select, text
from sqlalchemy.orm import Session, sessionmaker

from alembic import command
from app.config import Settings
from app.db import (
    AggregateMetric,
    FeedbackReport,
    HelpCenter,
    build_engine,
    create_session_factory,
    initialize_database,
    seed_help_centers,
    session_scope,
)
from app.db.seed import HELP_CENTER_SEEDS, SeedResult
from app.main import create_app
from app.middleware import (
    RATE_LIMIT_MESSAGE,
    SECURITY_HEADERS,
    InMemorySlidingWindowRateLimiter,
)

API_ROOT = Path(__file__).resolve().parents[1]
ALEMBIC_INI = API_ROOT / "alembic.ini"
OLD_AGE_PROFILE: dict[str, object] = {
    "age": 65,
    "gender": "male",
    "state": "UP",
    "annual_income_inr": 40000,
    "area_type": "rural",
    "occupation": "other",
    "has_bank_account": True,
    "is_dbt_enabled": True,
}
EXPECTED_HELP_CENTER_DISTRICTS = {"Lucknow", "Varanasi", "Prayagraj", "Kanpur Nagar", "Gorakhpur"}
FORBIDDEN_IDENTITY_COLUMNS = {
    "aadhaar",
    "aadhaar_number",
    "account_number",
    "bank_account",
    "bank_account_number",
    "citizen_name",
    "date_of_birth",
    "dob",
    "email",
    "full_name",
    "ip_address",
    "mobile",
    "pan",
    "pan_number",
    "phone",
    "phone_number",
    "profile",
    "profile_data",
}


def _alembic_config(database_url: str) -> Config:
    config = Config(str(ALEMBIC_INI))
    config.set_main_option("sqlalchemy.url", database_url)
    return config


def _feedback_count(session_factory: sessionmaker[Session]) -> int:
    with session_scope(session_factory) as session:
        return int(session.scalar(select(func.count()).select_from(FeedbackReport)) or 0)


# --------------------------------------------------------------------------- Alembic


def test_alembic_upgrade_head_creates_all_three_tables_on_sqlite(tmp_path: Path) -> None:
    database_url = f"sqlite:///{(tmp_path / 'alembic-check.db').as_posix()}"
    engine = build_engine(database_url)
    try:
        config = _alembic_config(database_url)
        command.upgrade(config, "head")

        inspector = inspect(engine)
        tables = set(inspector.get_table_names())
        assert {
            "feedback_reports",
            "help_centers",
            "aggregate_metrics",
            "rule_submissions",
            "rule_versions",
            "change_review_tasks",
        }.issubset(tables)
        assert {column["name"] for column in inspector.get_columns("feedback_reports")} == {
            "id",
            "client_report_id",
            "scheme_id",
            "issue_type",
            "description",
            "language",
            "status",
            "created_at",
        }
        assert {column["name"] for column in inspector.get_columns("help_centers")} == {
            "id",
            "name",
            "center_type",
            "state",
            "district",
            "address",
            "helpline",
            "maps_url",
            "services_note",
            "needs_verification",
        }
        assert {column["name"] for column in inspector.get_columns("aggregate_metrics")} == {
            "id",
            "metric_type",
            "key",
            "subkey",
            "count",
            "updated_at",
        }
        unique_names = {
            item["name"] for item in inspector.get_unique_constraints("feedback_reports")
        }
        assert "uq_feedback_client_report_id" in unique_names
        metric_unique = {
            item["name"] for item in inspector.get_unique_constraints("aggregate_metrics")
        }
        assert "uq_aggregate_metric_key" in metric_unique
        assert {column["name"] for column in inspector.get_columns("rule_submissions")} == {
            "id",
            "scheme_id",
            "scheme_slug",
            "base_version",
            "proposed_yaml",
            "diff",
            "status",
            "submitted_by",
            "review_note",
            "created_at",
            "reviewed_at",
        }
        assert {column["name"] for column in inspector.get_columns("rule_versions")} == {
            "id",
            "scheme_id",
            "scheme_slug",
            "version_number",
            "yaml_content",
            "diff",
            "submission_id",
            "change_note",
            "created_at",
        }
        assert {column["name"] for column in inspector.get_columns("change_review_tasks")} == {
            "id",
            "scheme_id",
            "scheme_slug",
            "source_url",
            "old_hash",
            "new_hash",
            "status",
            "detected_at",
            "resolved_at",
            "resolution_note",
        }
        with engine.connect() as connection:
            version = connection.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalar_one()
        assert version == "0002_admin_rules"

        command.downgrade(config, "base")
        downgraded_tables = set(inspect(engine).get_table_names())
        assert {
            "feedback_reports",
            "help_centers",
            "aggregate_metrics",
            "rule_submissions",
            "rule_versions",
            "change_review_tasks",
        }.isdisjoint(downgraded_tables)

        command.upgrade(config, "head")
        upgraded_tables = set(inspect(engine).get_table_names())
        assert {
            "feedback_reports",
            "help_centers",
            "aggregate_metrics",
            "rule_submissions",
            "rule_versions",
            "change_review_tasks",
        }.issubset(upgraded_tables)
    finally:
        engine.dispose()


# --------------------------------------------------------------------------- seed


def test_seed_help_centers_is_idempotent_and_never_invents_local_contacts(
    settings_factory: Callable[..., Settings],
) -> None:
    settings = settings_factory()
    engine = build_engine(settings.database_uri)
    try:
        initialize_database(engine)
        factory = create_session_factory(engine)
        with session_scope(factory) as session:
            first = seed_help_centers(session)
        assert first == SeedResult(inserted=7, updated=0, total=7)

        with session_scope(factory) as session:
            second = seed_help_centers(session)
        assert second == SeedResult(inserted=0, updated=0, total=7)

        with session_scope(factory) as session:
            row = session.get(HelpCenter, "up-cm-helpline-1076")
            assert row is not None
            row.services_note = "stale note"
        with session_scope(factory) as session:
            third = seed_help_centers(session)
        assert third == SeedResult(inserted=0, updated=1, total=7)

        with session_scope(factory) as session:
            centers = list(session.scalars(select(HelpCenter)).all())
        assert len(centers) == 7
        by_id = {center.id: center for center in centers}

        cm_helpline = by_id["up-cm-helpline-1076"]
        assert cm_helpline.center_type == "helpline"
        assert cm_helpline.helpline == "1076"
        assert cm_helpline.needs_verification is False
        assert cm_helpline.district is None

        welfare_helpline = by_id["up-social-welfare-helpline"]
        assert welfare_helpline.center_type == "helpline"
        assert welfare_helpline.helpline is None
        assert welfare_helpline.needs_verification is True
        assert "not verified" in (welfare_helpline.services_note or "").lower()

        district_centers = [
            center for center in centers if center.center_type == "district_welfare"
        ]
        assert {center.district for center in district_centers} == EXPECTED_HELP_CENTER_DISTRICTS
        for center in district_centers:
            assert center.address is None
            assert center.helpline is None
            assert center.needs_verification is True
            assert center.maps_url is not None
            assert center.maps_url.startswith("https://www.google.com/maps/search/?api=1&query=")

        # The only published phone number anywhere in the seed is the statewide 1076 line.
        assert {center.helpline for center in centers if center.helpline is not None} == {"1076"}
        assert {center.center_type for center in centers} == {"helpline", "district_welfare"}
        assert len(HELP_CENTER_SEEDS) == 7
    finally:
        engine.dispose()


def test_help_centers_endpoint_filters_seeded_rows(client: TestClient) -> None:
    all_response = client.get("/api/v1/help-centers")
    assert all_response.status_code == 200
    all_payload = all_response.json()
    assert all_payload["total"] == 7
    assert len(all_payload["help_centers"]) == 7

    lucknow = client.get("/api/v1/help-centers", params={"district": "lucknow"}).json()
    assert lucknow["total"] == 1
    center = lucknow["help_centers"][0]
    assert center["id"] == "up-district-welfare-lucknow"
    assert center["district"] == "Lucknow"
    assert center["state"] == "UP"
    assert center["center_type"] == "district_welfare"
    assert center["address"] is None
    assert center["helpline"] is None
    assert center["needs_verification"] is True
    assert center["maps_url"].startswith("https://www.google.com/maps/search/?api=1&query=")

    kanpur = client.get(
        "/api/v1/help-centers",
        params={"district": "Kanpur Nagar", "center_type": "district_welfare"},
    ).json()
    assert [item["id"] for item in kanpur["help_centers"]] == ["up-district-welfare-kanpur-nagar"]

    helplines = client.get("/api/v1/help-centers", params={"center_type": "HELPLINE"}).json()
    assert helplines["total"] == 2
    assert {item["id"] for item in helplines["help_centers"]} == {
        "up-cm-helpline-1076",
        "up-social-welfare-helpline",
    }

    statewide = client.get(
        "/api/v1/help-centers", params={"state": "up", "district": "Varanasi"}
    ).json()
    assert [item["center_type"] for item in statewide["help_centers"]] == ["district_welfare"]

    none = client.get("/api/v1/help-centers", params={"district": "Atlantis"}).json()
    assert none == {"help_centers": [], "total": 0}


# --------------------------------------------------------------------------- schema privacy


def test_database_schema_has_no_pii_columns(app: FastAPI) -> None:
    inspector = inspect(app.state.context.engine)
    assert set(inspector.get_table_names()) == {
        "feedback_reports",
        "help_centers",
        "aggregate_metrics",
        "rule_submissions",
        "rule_versions",
        "change_review_tasks",
    }
    table_columns = {
        table: {column["name"] for column in inspector.get_columns(table)}
        for table in inspector.get_table_names()
    }
    assert table_columns["feedback_reports"] == {
        "id",
        "client_report_id",
        "scheme_id",
        "issue_type",
        "description",
        "language",
        "status",
        "created_at",
    }
    assert table_columns["aggregate_metrics"] == {
        "id",
        "metric_type",
        "key",
        "subkey",
        "count",
        "updated_at",
    }
    assert table_columns["rule_submissions"] == {
        "id",
        "scheme_id",
        "scheme_slug",
        "base_version",
        "proposed_yaml",
        "diff",
        "status",
        "submitted_by",
        "review_note",
        "created_at",
        "reviewed_at",
    }
    assert table_columns["rule_versions"] == {
        "id",
        "scheme_id",
        "scheme_slug",
        "version_number",
        "yaml_content",
        "diff",
        "submission_id",
        "change_note",
        "created_at",
    }
    assert table_columns["change_review_tasks"] == {
        "id",
        "scheme_id",
        "scheme_slug",
        "source_url",
        "old_hash",
        "new_hash",
        "status",
        "detected_at",
        "resolved_at",
        "resolution_note",
    }
    for columns in table_columns.values():
        assert columns.isdisjoint(FORBIDDEN_IDENTITY_COLUMNS)


# --------------------------------------------------------------------------- feedback


def _feedback_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "client_report_id": "report-0001",
        "scheme_id": "pm-kisan",
        "issue_type": "wrong_amount",
        "description": "The instalment amount shown seems out of date.",
        "language": "en",
    }
    payload.update(overrides)
    return payload


def test_feedback_create_and_idempotent_replay(app: FastAPI, client: TestClient) -> None:
    session_factory: sessionmaker[Session] = app.state.context.session_factory

    created = client.post("/api/v1/feedback", json=_feedback_payload())
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["client_report_id"] == "report-0001"
    assert body["scheme_id"] == "pm-kisan"
    assert body["issue_type"] == "wrong_amount"
    assert body["language"] == "en"
    assert body["status"] == "pending"
    assert body["description"] == "The instalment amount shown seems out of date."
    assert isinstance(body["id"], str) and len(body["id"]) == 36
    created_at = datetime.fromisoformat(body["created_at"])
    assert created_at.tzinfo is not None
    assert created_at.utcoffset() is not None
    assert _feedback_count(session_factory) == 1

    replay = client.post("/api/v1/feedback", json=_feedback_payload())
    assert replay.status_code == 200
    assert replay.json() == body
    assert _feedback_count(session_factory) == 1

    replay_changed = client.post(
        "/api/v1/feedback",
        json=_feedback_payload(description="A different description for the same report."),
    )
    assert replay_changed.status_code == 200
    assert replay_changed.json()["id"] == body["id"]
    assert replay_changed.json()["description"] == body["description"]
    assert _feedback_count(session_factory) == 1

    second = client.post("/api/v1/feedback", json=_feedback_payload(client_report_id="report-0002"))
    assert second.status_code == 201
    assert second.json()["id"] != body["id"]

    without_id_one = client.post("/api/v1/feedback", json=_feedback_payload(client_report_id=None))
    without_id_two = client.post("/api/v1/feedback", json=_feedback_payload(client_report_id=None))
    assert without_id_one.status_code == 201
    assert without_id_two.status_code == 201
    assert without_id_one.json()["id"] != without_id_two.json()["id"]
    assert without_id_one.json()["client_report_id"] is None
    assert _feedback_count(session_factory) == 4

    with session_scope(session_factory) as session:
        stored = session.scalars(
            select(FeedbackReport).order_by(FeedbackReport.client_report_id)
        ).all()
    assert [row.client_report_id for row in stored] == [None, None, "report-0001", "report-0002"]


def test_feedback_validation_rejects_pii_and_malformed_input(
    app: FastAPI, client: TestClient
) -> None:
    session_factory: sessionmaker[Session] = app.state.context.session_factory
    created = client.post("/api/v1/feedback", json=_feedback_payload())
    assert created.status_code == 201

    invalid_payloads: list[dict[str, object]] = [
        _feedback_payload(client_report_id="bad-type", issue_type="not_a_type"),
        _feedback_payload(client_report_id="blank", description="   "),
        _feedback_payload(client_report_id="too-long", description="x" * 1001),
        _feedback_payload(client_report_id="bad-scheme", scheme_id="PM KISAN"),
        _feedback_payload(client_report_id="bad-lang", language="zz"),
        _feedback_payload(client_report_id="x" * 101),
        {**_feedback_payload(client_report_id="extra"), "aadhaar_number": "123456789012"},
    ]
    for payload in invalid_payloads:
        response = client.post("/api/v1/feedback", json=payload)
        assert response.status_code == 422, payload

    for secret, description in (
        ("1234 5678 9012", "My Aadhaar is 1234 5678 9012 and the amount is wrong."),
        ("ABCDE1234F", "The PAN ABCDE1234F belongs to the applicant."),
        ("9876543210", "Call me on 9876543210 about this scheme."),
        ("9988776655443322", "Refund it to account 9988776655443322 please."),
    ):
        response = client.post(
            "/api/v1/feedback",
            json=_feedback_payload(client_report_id="pii", description=description),
        )
        assert response.status_code == 422, secret
        assert secret not in response.text

    assert _feedback_count(session_factory) == 1

    allowed = client.post(
        "/api/v1/feedback",
        json=_feedback_payload(
            client_report_id="numbers-ok",
            description="The 2026 deadline and the INR 6000 amount look wrong.",
        ),
    )
    assert allowed.status_code == 201
    assert _feedback_count(session_factory) == 2


# --------------------------------------------------------------------------- analytics


def test_analytics_counts_are_aggregate_only(app: FastAPI, client: TestClient) -> None:
    session_factory: sessionmaker[Session] = app.state.context.session_factory

    empty = client.get("/api/v1/analytics/summary")
    assert empty.status_code == 200
    assert empty.json() == {"top_matched_schemes": [], "top_blocking_fields": []}

    for _ in range(2):
        response = client.post("/api/v1/evaluate", json={"profile": OLD_AGE_PROFILE, "lang": "en"})
        assert response.status_code == 200
    empty_profile_eval = client.post("/api/v1/evaluate", json={"profile": {}, "lang": "en"})
    assert empty_profile_eval.status_code == 200

    summary = client.get("/api/v1/analytics/summary", params={"limit": 50})
    assert summary.status_code == 200
    data = summary.json()

    assert data["top_matched_schemes"][:2] == [
        {"scheme_id": "pm-jay", "status": "NEED_MORE_INFO", "count": 3},
        {"scheme_id": "up-divyangjan-pension", "status": "NEED_MORE_INFO", "count": 3},
    ]
    assert data["top_blocking_fields"][:2] == [
        {"field": "has_bank_account", "count": 18},
        {"field": "age", "count": 17},
    ]
    leading_counts = {item["field"]: item["count"] for item in data["top_blocking_fields"]}
    assert leading_counts["age"] == 17
    assert leading_counts["state"] == 11
    assert leading_counts["district"] == 3
    assert leading_counts["ration_card_type"] == 5
    assert leading_counts["annual_income_inr"] == 9

    limited = client.get("/api/v1/analytics/summary", params={"limit": 2}).json()
    assert len(limited["top_matched_schemes"]) == 2
    assert len(limited["top_blocking_fields"]) == 2

    with session_scope(session_factory) as session:
        metric_rows = list(session.scalars(select(AggregateMetric)).all())
    assert metric_rows
    scheme_ids = {
        "e-shram-pmsym",
        "nsap-indira-gandhi-widow",
        "pm-fasal-bima",
        "pm-jan-dhan",
        "pm-jay",
        "pm-kisan",
        "pm-mudra",
        "pm-svanidhi",
        "pm-ujjwala",
        "pmay-gramin",
        "up-cm-abhyudaya",
        "up-divyangjan-pension",
        "up-kanya-sumangala",
        "up-kisan-uday",
        "up-matritva-shishu-balika",
        "up-post-matric-scholarship",
        "up-pre-matric-scholarship",
        "up-vishwakarma-shram-samman",
        "up-vriddhavastha-pension",
        "up-widow-pension",
    }
    statuses = {"ELIGIBLE", "LIKELY", "NEED_MORE_INFO", "NOT_ELIGIBLE"}
    for row in metric_rows:
        if row.metric_type == "scheme_match":
            assert row.key in scheme_ids
            assert row.subkey in statuses
        else:
            assert row.metric_type == "blocking_field"
            assert row.subkey == "missing"
            assert row.key.replace("_", "").isalpha()
        assert row.count >= 1

    # Evaluate with identifiable district text, then confirm it never reaches storage.
    identifiable_profile = {
        **OLD_AGE_PROFILE,
        "district": "Lucknow",
        "age": 71,
        "annual_income_inr": 12345,
    }
    evaluated = client.post(
        "/api/v1/evaluate", json={"profile": identifiable_profile, "lang": "en"}
    )
    assert evaluated.status_code == 200
    with session_scope(session_factory) as session:
        stored_metrics = list(session.scalars(select(AggregateMetric)).all())
        stored_feedback = list(session.scalars(select(FeedbackReport)).all())
    serialized = " ".join(
        str(value)
        for row in [*stored_metrics, *stored_feedback]
        for value in (
            row.id,
            row.metric_type if isinstance(row, AggregateMetric) else row.issue_type,
            row.key if isinstance(row, AggregateMetric) else row.scheme_id,
            row.subkey if isinstance(row, AggregateMetric) else row.description,
            row.count if isinstance(row, AggregateMetric) else row.language,
        )
    )
    assert "Lucknow" not in serialized
    assert "12345" not in serialized


# --------------------------------------------------------------------------- middleware


def test_security_headers_present_on_success_and_error_responses(client: TestClient) -> None:
    for response in (
        client.get("/api/v1/health"),
        client.get("/api/v1/schemes/not-a-real-scheme"),
        client.post("/api/v1/evaluate", json={"profile": {"age": 999}, "lang": "en"}),
    ):
        for header, value in SECURITY_HEADERS:
            assert response.headers.get(header) == value, (response.status_code, header)
        assert response.headers.get("cache-control") == "no-store"
    assert SECURITY_HEADERS == (
        ("X-Content-Type-Options", "nosniff"),
        ("X-Frame-Options", "DENY"),
        ("Referrer-Policy", "strict-origin-when-cross-origin"),
        ("Permissions-Policy", "geolocation=(), camera=()"),
        (
            "Content-Security-Policy",
            "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        ),
    )


def test_cors_allows_configured_origin_only(client: TestClient) -> None:
    allowed = client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    denied = client.get("/api/v1/health", headers={"Origin": "https://evil.example"})
    assert denied.status_code == 200
    assert "access-control-allow-origin" not in denied.headers

    preflight = client.options(
        "/api/v1/evaluate",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_in_memory_rate_limiter_uses_sliding_window_per_key() -> None:
    now = [1000.0]
    limiter = InMemorySlidingWindowRateLimiter(limit=2, window_seconds=60, clock=lambda: now[0])

    assert limiter.check("host-a").allowed is True
    assert limiter.check("host-a").allowed is True
    denied = limiter.check("host-a")
    assert denied.allowed is False
    assert denied.retry_after_seconds == 60

    assert limiter.check("host-b").allowed is True

    now[0] += 30
    denied_later = limiter.check("host-a")
    assert denied_later.allowed is False
    assert denied_later.retry_after_seconds == 30

    now[0] += 30.1
    assert limiter.check("host-a").allowed is True

    limiter.reset()
    assert limiter.check("host-a").allowed is True
    assert limiter.check("host-a").allowed is True
    assert limiter.check("host-a").allowed is False

    with pytest.raises(ValueError):
        InMemorySlidingWindowRateLimiter(limit=0)
    with pytest.raises(ValueError):
        InMemorySlidingWindowRateLimiter(limit=1, window_seconds=0)


def test_rate_limit_middleware_returns_429_with_retry_after_and_resets(
    settings_factory: Callable[..., Settings],
    app_factory: Callable[..., FastAPI],
) -> None:
    settings = settings_factory(rate_limit_per_minute=2)
    application = app_factory(settings=settings)
    with TestClient(application) as client:
        preflight = client.options(
            "/api/v1/evaluate",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        assert preflight.status_code == 200

        first = client.get("/api/v1/health")
        second = client.get("/api/v1/health")
        assert first.status_code == 200
        assert second.status_code == 200

        limited = client.get("/api/v1/health")
        assert limited.status_code == 429
        assert limited.json() == {"detail": RATE_LIMIT_MESSAGE}
        retry_after = limited.headers.get("Retry-After")
        assert retry_after is not None
        assert 1 <= int(retry_after) <= 60
        for header, value in SECURITY_HEADERS:
            assert limited.headers.get(header) == value

        application.state.context.rate_limiter.reset()
        recovered = client.get("/api/v1/health")
        assert recovered.status_code == 200


# --------------------------------------------------------------------------- configuration


def _clear_settings_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in (
        "APP_NAME",
        "ENV",
        "MOCK_MODE",
        "USE_SQLITE",
        "DATABASE_URL",
        "REDIS_URL",
        "CORS_ORIGINS",
        "RATE_LIMIT_PER_MINUTE",
        "BHASHINI_USER_ID",
        "BHASHINI_API_KEY",
        "LLM_PROVIDER",
        "LLM_API_KEY",
        "LLM_BASE_URL",
        "LLM_MODEL",
        "SENTRY_DSN",
        "ADMIN_API_TOKEN",
        "ADMIN_RULES_DIR",
    ):
        monkeypatch.delenv(name, raising=False)


def test_settings_defaults_match_local_first_contract(monkeypatch: pytest.MonkeyPatch) -> None:
    _clear_settings_environment(monkeypatch)
    settings = Settings(_env_file=None)
    assert settings.app_name == "YojanaSetu"
    assert settings.env == "development"
    assert settings.mock_mode is True
    assert settings.use_sqlite is True
    assert settings.database_url == "sqlite:///./yojanasetu.db"
    assert settings.database_uri == "sqlite:///./yojanasetu.db"
    assert settings.redis_url == ""
    assert settings.cors_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert settings.rate_limit_per_minute == 60
    assert settings.bhashini_user_id == ""
    assert settings.bhashini_api_key == ""
    assert settings.llm_provider == "mock"
    assert settings.llm_api_key == ""
    assert settings.llm_base_url == ""
    assert settings.llm_model == ""
    assert settings.sentry_dsn == ""
    assert settings.admin_api_token == "dev-admin-token"
    assert settings.admin_rules_dir == ""

    postgres_url = "postgresql+psycopg://yojanasetu:secret@localhost:5432/yojanasetu"
    postgres = Settings(_env_file=None, use_sqlite=False, database_url=postgres_url)
    assert postgres.database_uri == postgres_url

    sqlite_override = Settings(
        _env_file=None, use_sqlite=True, database_url="sqlite:///./custom.db"
    )
    assert sqlite_override.database_uri == "sqlite:///./custom.db"

    forced_sqlite = Settings(
        _env_file=None, use_sqlite=True, database_url="postgresql+psycopg://ignored"
    )
    assert forced_sqlite.database_uri == "sqlite:///./yojanasetu.db"


def test_settings_reads_comma_and_json_cors_origins_from_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _clear_settings_environment(monkeypatch)
    monkeypatch.setenv("CORS_ORIGINS", "http://a.example, http://b.example")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "25")
    monkeypatch.setenv("ADMIN_API_TOKEN", "env-secret-token")
    monkeypatch.setenv("ADMIN_RULES_DIR", "C:/tmp/yojanasetu-rules")
    comma_settings = Settings(_env_file=None)
    assert comma_settings.cors_origins == ["http://a.example", "http://b.example"]
    assert comma_settings.rate_limit_per_minute == 25
    assert comma_settings.admin_api_token == "env-secret-token"
    assert comma_settings.admin_rules_dir == "C:/tmp/yojanasetu-rules"

    monkeypatch.setenv("CORS_ORIGINS", '["http://c.example"]')
    json_settings = Settings(_env_file=None)
    assert json_settings.cors_origins == ["http://c.example"]

    monkeypatch.setenv("CORS_ORIGINS", "")
    empty_settings = Settings(_env_file=None)
    assert empty_settings.cors_origins == []


def test_optional_sentry_hook_only_initialises_when_configured(
    monkeypatch: pytest.MonkeyPatch,
    settings_factory: Callable[..., Settings],
) -> None:
    calls: list[dict[str, object]] = []
    fake_sentry = types.ModuleType("sentry_sdk")

    def fake_init(**kwargs: object) -> None:
        calls.append(kwargs)

    fake_sentry.init = fake_init
    monkeypatch.setitem(sys.modules, "sentry_sdk", fake_sentry)

    no_dsn = create_app(settings=settings_factory(sentry_dsn=""))
    try:
        assert calls == []
    finally:
        cast(Engine, no_dsn.state.context.engine).dispose()

    with_dsn = create_app(
        settings=settings_factory(sentry_dsn="https://public@sentry.example/1", env="staging")
    )
    try:
        assert calls == [
            {
                "dsn": "https://public@sentry.example/1",
                "environment": "staging",
                "traces_sample_rate": 0.0,
                "send_default_pii": False,
            }
        ]
    finally:
        cast(Engine, with_dsn.state.context.engine).dispose()

    # When sentry_sdk is absent, configuring a DSN must still start the app cleanly.
    monkeypatch.setitem(sys.modules, "sentry_sdk", None)
    without_package = create_app(
        settings=settings_factory(sentry_dsn="https://public@sentry.example/1")
    )
    try:
        assert without_package.state.context.settings.sentry_dsn != ""
    finally:
        cast(Engine, without_package.state.context.engine).dispose()
