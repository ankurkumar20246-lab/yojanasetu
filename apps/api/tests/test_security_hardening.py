"""Focused regression tests for Phase 7B security hardening."""

from __future__ import annotations

from collections.abc import Callable

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import Settings
from app.services.change_monitor import (
    ChangeMonitorFetchError,
    HttpSourceFetcher,
    validate_public_http_url,
)
from app.services.privacy import redact_pii

AADHAAR_TEXT = "My Aadhaar is 1234 5678 9012"


def test_admin_default_token_is_disabled_outside_local_environments(
    settings_factory: Callable[..., Settings],
    app_factory: Callable[..., FastAPI],
) -> None:
    production_default = app_factory(
        settings=settings_factory(env="production", admin_api_token="dev-admin-token")
    )
    with TestClient(production_default) as client:
        blocked = client.get(
            "/api/v1/admin/submissions", headers={"X-Admin-Token": "dev-admin-token"}
        )
        assert blocked.status_code == 503
        assert "ADMIN_API_TOKEN" in blocked.json()["detail"]

    production_explicit = app_factory(
        settings=settings_factory(env="production", admin_api_token="a-long-random-secret")
    )
    with TestClient(production_explicit) as client:
        denied = client.get("/api/v1/admin/submissions")
        assert denied.status_code == 401
        allowed = client.get(
            "/api/v1/admin/submissions", headers={"X-Admin-Token": "a-long-random-secret"}
        )
        assert allowed.status_code == 200
        assert allowed.json()["total"] == 0


def test_public_cache_header_survives_default_no_store(
    client: TestClient,
) -> None:
    public = client.get("/api/v1/public/stats")
    assert public.status_code == 200
    assert public.headers.get("cache-control", "").startswith("public")
    private = client.get("/api/v1/health")
    assert private.headers.get("cache-control") == "no-store"


def test_free_text_endpoints_reject_pii(
    client: TestClient,
) -> None:
    responses = (
        client.post("/api/v1/qa", json={"question": AADHAAR_TEXT, "lang": "en"}),
        client.post(
            "/api/v1/voice/tts",
            json={"text": AADHAAR_TEXT, "target_lang": "hi"},
        ),
        client.post(
            "/api/v1/voice/translate",
            json={"text": AADHAAR_TEXT, "source_lang": "en", "target_lang": "hi"},
        ),
    )
    for response in responses:
        assert response.status_code == 422, response.text
        assert "1234" not in response.text
        assert "5678" not in response.text


def test_malformed_identifiers_and_asr_payloads_are_rejected(client: TestClient) -> None:
    feedback = client.post(
        "/api/v1/feedback",
        json={
            "client_report_id": "bad id with spaces",
            "scheme_id": "pm-kisan",
            "issue_type": "other",
            "description": "Valid text without identifiers.",
            "language": "en",
        },
    )
    assert feedback.status_code == 422
    asr = client.post(
        "/api/v1/voice/asr",
        json={"audio_base64": "not-base64!", "source_lang": "en"},
    )
    assert asr.status_code == 422


def test_redact_pii_masks_identifiers_before_adapter_calls() -> None:
    redacted = redact_pii(
        "Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9876543210, account 123456789012"
    )
    for secret in ("1234", "ABCDE1234F", "9876543210", "123456789012"):
        assert secret not in redacted
    assert redacted.count("[redacted]") >= 4


@pytest.mark.parametrize(
    "url",
    [
        "file:///etc/passwd",
        "ftp://example.gov.in/scheme",
        "https://localhost/",
        "https://127.0.0.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.5/internal",
        "http://[::1]/",
        "https://user:pass@example.gov.in/",
        "https://service.internal/",
        "not-a-url",
    ],
)
def test_change_monitor_rejects_non_public_or_invalid_source_urls(url: str) -> None:
    with pytest.raises(ChangeMonitorFetchError):
        validate_public_http_url(url)


def test_http_source_fetcher_refuses_private_redirects() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        if str(request.url) == "https://93.184.216.34/":
            return httpx.Response(302, headers={"location": "http://127.0.0.1:8000/admin"})
        raise AssertionError(f"unexpected request to {request.url}")

    fetcher = HttpSourceFetcher()
    fetcher._client.close()
    fetcher._client = httpx.Client(transport=httpx.MockTransport(handler))
    try:
        with pytest.raises(ChangeMonitorFetchError):
            fetcher.fetch("https://93.184.216.34/")
    finally:
        fetcher.close()
    assert calls == ["https://93.184.216.34/"]


def test_http_source_fetcher_follows_public_redirects() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url) == "https://93.184.216.34/":
            return httpx.Response(301, headers={"location": "https://93.184.216.35/page"})
        if str(request.url) == "https://93.184.216.35/page":
            return httpx.Response(200, text="official page")
        raise AssertionError(f"unexpected request to {request.url}")

    fetcher = HttpSourceFetcher()
    fetcher._client.close()
    fetcher._client = httpx.Client(transport=httpx.MockTransport(handler))
    try:
        assert fetcher.fetch("https://93.184.216.34/") == "official page"
    finally:
        fetcher.close()
