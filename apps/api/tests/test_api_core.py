"""Phase 2 integration tests for catalog, evaluation, intake, and explanation."""

from __future__ import annotations

from collections.abc import Callable
from typing import cast

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.rules_engine import load_schemes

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

RELEVANT_FIELDS_FULL_PROFILE: dict[str, object] = {
    "age": 65,
    "state": "UP",
    "gender": "female",
    "district": "Lucknow",
    "area_type": "rural",
    "occupation": "farmer",
    "annual_income_inr": 40000,
    "annual_income_range": "below_1_lakh",
    "ration_card_type": "AAY",
    "land_holding_hectares": 1.5,
    "education_level": "graduate",
    "is_student": True,
    "has_bank_account": True,
    "is_dbt_enabled": True,
    "family_size": 4,
    "marital_status": "married",
    "has_disability": False,
    "disability_percentage": 0,
}


def _evaluate(
    client: TestClient, profile: dict[str, object], lang: str = "en"
) -> dict[str, object]:
    response = client.post("/api/v1/evaluate", json={"profile": profile, "lang": lang})
    assert response.status_code == 200, response.text
    return cast(dict[str, object], response.json())


# --------------------------------------------------------------------------- health


def test_health_reports_local_first_configuration(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload == {
        "status": "ok",
        "app_name": "YojanaSetu",
        "mock_mode": True,
        "db_backend": "sqlite",
        "schemes_loaded": 20,
    }


# --------------------------------------------------------------------------- languages


def test_languages_returns_full_registry(client: TestClient) -> None:
    response = client.get("/api/v1/languages")
    assert response.status_code == 200
    payload = response.json()
    languages = payload["languages"]
    assert len(languages) == 23
    codes = {entry["code"] for entry in languages}
    assert {"en", "hi", "ta", "ur", "ks", "sd"}.issubset(codes)
    assert payload["default_language"] == "en"


# --------------------------------------------------------------------------- schemes


def test_scheme_list_filters_and_localizes(client: TestClient) -> None:
    all_response = client.get("/api/v1/schemes")
    assert all_response.status_code == 200
    all_payload = all_response.json()
    assert all_payload["total"] == 20
    assert [item["id"] for item in all_payload["schemes"]] == [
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
    ]

    state_payload = client.get("/api/v1/schemes", params={"state": "up"}).json()
    assert state_payload["total"] == 10
    assert {item["state"] for item in state_payload["schemes"]} == {"UP"}

    central_payload = client.get("/api/v1/schemes", params={"state": "ALL"}).json()
    assert central_payload["total"] == 10
    assert {item["id"] for item in central_payload["schemes"]} == {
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
    }

    farmer_payload = client.get("/api/v1/schemes", params={"category": "farmer"}).json()
    assert [item["id"] for item in farmer_payload["schemes"]] == [
        "pm-fasal-bima",
        "pm-kisan",
        "up-kisan-uday",
    ]

    level_payload = client.get("/api/v1/schemes", params={"level": "central"}).json()
    assert level_payload["total"] == 10

    query_payload = client.get("/api/v1/schemes", params={"q": "scholarship"}).json()
    assert [item["id"] for item in query_payload["schemes"]] == [
        "up-post-matric-scholarship",
        "up-pre-matric-scholarship",
    ]

    hindi_payload = client.get(
        "/api/v1/schemes", params={"lang": "hi", "category": "farmer"}
    ).json()
    assert (
        hindi_payload["schemes"][0]["title"]
        == "प्रधानमंत्री फसल बीमा योजना (पीएमएफबीवाई)"
    )

    no_match = client.get("/api/v1/schemes", params={"q": "no-such-scheme-anywhere"}).json()
    assert no_match == {"schemes": [], "total": 0}


def test_scheme_list_rejects_unsupported_language(client: TestClient) -> None:
    response = client.get("/api/v1/schemes", params={"lang": "xx"})
    assert response.status_code == 422


def test_scheme_detail_and_localization(client: TestClient) -> None:
    response = client.get("/api/v1/schemes/up-vriddhavastha-pension", params={"lang": "hi"})
    assert response.status_code == 200
    detail = response.json()
    assert detail["id"] == "up-vriddhavastha-pension"
    assert detail["title"] == "उत्तर प्रदेश वृद्धावस्था पेंशन"
    assert detail["level"] == "state"
    assert detail["state"] == "UP"
    assert detail["estimated_annual_benefit_inr"] == 12000
    assert detail["mutually_exclusive_with"] == ["up-widow-pension", "up-divyangjan-pension"]
    assert "test_cases" not in detail
    assert "eligibility_rules" not in detail
    assert len(detail["rule_clauses"]) == 6
    assert all(clause["pass_reason"] and clause["fail_reason"] for clause in detail["rule_clauses"])
    assert "आयु" in detail["rule_clauses"][0]["pass_reason"]
    assert detail["required_documents"]
    assert detail["required_documents"][0]["name"]
    assert detail["application_steps"]["online"]
    assert detail["application_steps"]["offline"]
    assert detail["needs_verification"] is True
    assert detail["safety_note"]

    english = client.get("/api/v1/schemes/pm-jay").json()
    assert english["title"] == "Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (PM-JAY)"
    assert english["official_url"] == "https://pmjay.gov.in/"


def test_scheme_detail_unknown_slug_returns_404(client: TestClient) -> None:
    response = client.get("/api/v1/schemes/does-not-exist")
    assert response.status_code == 404
    assert response.json() == {"detail": "Scheme not found"}


# --------------------------------------------------------------------------- evaluate


def test_evaluate_returns_sorted_results_and_benefit_total(client: TestClient) -> None:
    payload = _evaluate(client, OLD_AGE_PROFILE)
    results = payload["results"]
    assert [item["scheme_id"] for item in results] == [
        "pmay-gramin",
        "up-vriddhavastha-pension",
        "pm-jay",
        "up-divyangjan-pension",
        "up-post-matric-scholarship",
        "e-shram-pmsym",
        "nsap-indira-gandhi-widow",
        "pm-fasal-bima",
        "pm-jan-dhan",
        "pm-kisan",
        "pm-mudra",
        "pm-svanidhi",
        "pm-ujjwala",
        "up-cm-abhyudaya",
        "up-kanya-sumangala",
        "up-kisan-uday",
        "up-matritva-shishu-balika",
        "up-pre-matric-scholarship",
        "up-vishwakarma-shram-samman",
        "up-widow-pension",
    ]
    assert [item["status"] for item in results] == [
        "ELIGIBLE",
        "ELIGIBLE",
        "NEED_MORE_INFO",
        "NEED_MORE_INFO",
        "NEED_MORE_INFO",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
        "NOT_ELIGIBLE",
    ]
    assert results[0]["confidence"] == 1.0
    assert results[0]["mutually_exclusive_conflicts"] == []
    assert payload["total_estimated_annual_benefit_inr"] == 12000
    assert all(isinstance(item["mutually_exclusive_conflicts"], list) for item in results)

    pm_jay = next(item for item in results if item["scheme_id"] == "pm-jay")
    assert pm_jay["missing_fields"] == ["district", "family_size", "ration_card_type"]
    assert pm_jay["reasons_failed"] == []


def test_evaluate_hindi_reasons_and_validation(client: TestClient) -> None:
    payload = _evaluate(client, OLD_AGE_PROFILE, lang="hi")
    old_age = next(
        item for item in payload["results"] if item["scheme_id"] == "up-vriddhavastha-pension"
    )
    assert "आवेदक की आयु 60 वर्ष या उससे अधिक है।" in old_age["reasons_passed"]

    bad_lang = client.post("/api/v1/evaluate", json={"profile": OLD_AGE_PROFILE, "lang": "zz"})
    assert bad_lang.status_code == 422

    unknown_key = client.post(
        "/api/v1/evaluate",
        json={"profile": {**OLD_AGE_PROFILE, "occupation_code": "X"}, "lang": "en"},
    )
    assert unknown_key.status_code == 422

    out_of_range = client.post("/api/v1/evaluate", json={"profile": {"age": 140}, "lang": "en"})
    assert out_of_range.status_code == 422


def test_evaluate_flags_conflicts_and_avoids_double_counting(
    app_factory: Callable[..., FastAPI],
) -> None:
    schemes = load_schemes()
    old_age = next(scheme for scheme in schemes if scheme["id"] == "up-vriddhavastha-pension")
    widow = {
        **old_age,
        "id": "up-widow-pension",
        "slug": "up-widow-pension",
        "mutually_exclusive_with": [],
    }
    application = app_factory(schemes=[old_age, widow])
    profile = {
        "age": 65,
        "gender": "female",
        "marital_status": "widowed",
        "state": "UP",
        "annual_income_inr": 40000,
        "area_type": "rural",
        "has_bank_account": True,
        "is_dbt_enabled": True,
    }
    with TestClient(application) as client:
        payload = _evaluate(client, profile)
    by_id = {item["scheme_id"]: item for item in payload["results"]}
    assert by_id["up-vriddhavastha-pension"]["status"] == "ELIGIBLE"
    assert by_id["up-widow-pension"]["status"] == "ELIGIBLE"
    assert by_id["up-vriddhavastha-pension"]["mutually_exclusive_conflicts"] == ["up-widow-pension"]
    assert by_id["up-widow-pension"]["mutually_exclusive_conflicts"] == ["up-vriddhavastha-pension"]
    assert payload["total_estimated_annual_benefit_inr"] == 12000


def test_evaluate_rejects_pii_fields_without_echoing_values(client: TestClient) -> None:
    secret_aadhaar = "123456789012"
    secret_account = "9988776655443322"
    for key, value in (
        ("aadhaar_number", secret_aadhaar),
        ("bank_account_number", secret_account),
        ("phone", "9876543210"),
        ("pan", "ABCDE1234F"),
    ):
        response = client.post(
            "/api/v1/evaluate",
            json={"profile": {**OLD_AGE_PROFILE, key: value}, "lang": "en"},
        )
        assert response.status_code == 422, key
        body = response.text
        assert value not in body
        assert "aadhaar_number" in body or "Extra inputs are not permitted" in body


# --------------------------------------------------------------------------- intake


def test_intake_extract_english_extracts_fields_and_next_question(client: TestClient) -> None:
    response = client.post(
        "/api/v1/intake/extract",
        json={
            "text": (
                "I am 62 years old and a farmer from Uttar Pradesh. I have 1.5 hectares of land."
            ),
            "lang": "en",
        },
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["extracted_fields"] == {
        "age": 62,
        "state": "UP",
        "occupation": "farmer",
        "land_holding_hectares": 1.5,
    }
    assert payload["merged_profile"] == payload["extracted_fields"]
    assert payload["degraded"] is False
    assert payload["follow_up_question"] is None
    assert payload["progress_percent"] == 22
    assert payload["missing_fields"] == [
        "annual_income_inr",
        "annual_income_range",
        "area_type",
        "disability_percentage",
        "district",
        "education_level",
        "family_size",
        "gender",
        "has_bank_account",
        "has_disability",
        "is_dbt_enabled",
        "is_student",
        "marital_status",
        "ration_card_type",
    ]
    question = payload["next_question"]
    assert question["field"] == "has_bank_account"
    assert question["input_type"] == "boolean"
    assert question["allow_skip"] is True
    assert [option["value"] for option in question["options"]] == ["true", "false"]
    assert question["skip_label"] == "Skip for now"


def test_intake_extract_hindi_and_skip_metadata(client: TestClient) -> None:
    response = client.post(
        "/api/v1/intake/extract",
        json={
            "text": "मेरी उम्र 65 वर्ष है। मैं उत्तर प्रदेश में रहता हूँ और किसान हूँ। मेरे पास 2 हेक्टेयर भूमि है।",
            "lang": "hi",
        },
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["extracted_fields"] == {
        "age": 65,
        "state": "UP",
        "occupation": "farmer",
        "land_holding_hectares": 2.0,
    }
    question = payload["next_question"]
    assert question["field"] == "has_bank_account"
    assert question["question"] == "क्या व्यक्ति का बैंक खाता है?"
    assert question["skip_label"] == "अभी छोड़ें"
    assert any(option["label"] == "हाँ" for option in question["options"])


def test_intake_extract_empty_profile_asks_age_first(client: TestClient) -> None:
    response = client.post("/api/v1/intake/extract", json={"text": "Hello there"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["extracted_fields"] == {}
    assert payload["merged_profile"] == {}
    assert payload["progress_percent"] == 0
    assert payload["next_question"]["field"] == "age"
    assert payload["next_question"]["input_type"] == "integer"
    assert payload["next_question"]["options"] == []


def test_intake_extract_merges_current_profile_and_completes(client: TestClient) -> None:
    merge_response = client.post(
        "/api/v1/intake/extract",
        json={
            "text": "I am 45 years old and a farmer from Uttar Pradesh.",
            "current_profile": {"age": 30, "state": "UP", "district": "Lucknow"},
            "lang": "en",
        },
    )
    assert merge_response.status_code == 200
    payload = merge_response.json()
    assert payload["extracted_fields"]["age"] == 45
    assert payload["merged_profile"]["age"] == 45
    assert payload["merged_profile"]["district"] == "Lucknow"
    assert payload["merged_profile"]["occupation"] == "farmer"

    complete_response = client.post(
        "/api/v1/intake/extract",
        json={"text": "hello", "current_profile": RELEVANT_FIELDS_FULL_PROFILE},
    )
    assert complete_response.status_code == 200
    complete = complete_response.json()
    assert complete["extracted_fields"] == {}
    assert complete["progress_percent"] == 100
    assert complete["next_question"] is None
    assert complete["missing_fields"] == []
    assert complete["degraded"] is False


def test_intake_extract_drops_pii_from_text(client: TestClient) -> None:
    text = (
        "My Aadhaar number is 1234 5678 9012, my PAN is ABCDE1234F, "
        "my phone is 9876543210 and my bank account is 9988776655443322. "
        "I am 40 years old."
    )
    response = client.post("/api/v1/intake/extract", json={"text": text})
    assert response.status_code == 200
    payload = response.json()
    # "bank account" legitimately maps to the non-PII boolean, never to a number.
    assert payload["extracted_fields"] == {"age": 40, "has_bank_account": True}
    assert payload["merged_profile"] == {"age": 40, "has_bank_account": True}
    serialized = response.text
    for secret in ("1234 5678 9012", "ABCDE1234F", "9876543210", "9988776655443322"):
        assert secret not in serialized


def test_intake_extract_rejects_pii_in_current_profile(client: TestClient) -> None:
    secret = "123456789012"
    response = client.post(
        "/api/v1/intake/extract",
        json={"text": "I am 40 years old", "current_profile": {"aadhaar_number": secret}},
    )
    assert response.status_code == 422
    assert secret not in response.text

    for bad_text in ("", "   "):
        blank = client.post("/api/v1/intake/extract", json={"text": bad_text})
        assert blank.status_code == 422

    too_long = client.post("/api/v1/intake/extract", json={"text": "a" * 2001})
    assert too_long.status_code == 422

    bad_lang = client.post("/api/v1/intake/extract", json={"text": "hello", "lang": "zz"})
    assert bad_lang.status_code == 422


# --------------------------------------------------------------------------- explain


def test_explain_is_grounded_in_deterministic_reasons(client: TestClient) -> None:
    evaluation_result = {
        "scheme_id": "pm-kisan",
        "slug": "pm-kisan",
        "status": "NOT_ELIGIBLE",
        "confidence": 0.6,
        "reasons_passed": ["Age is 18 or older."],
        "reasons_failed": ["Occupation is not farmer."],
        "missing_fields": ["district"],
        "estimated_annual_benefit_inr": 6000,
        "mutually_exclusive_conflicts": [],
        "source_url": "https://pmkisan.gov.in/",
        "last_verified": "2026-12-28",
        "needs_verification": True,
    }
    response = client.post(
        "/api/v1/explain", json={"evaluation_result": evaluation_result, "lang": "en"}
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["scheme_id"] == "pm-kisan"
    assert payload["scheme_title"] == "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)"
    assert payload["status"] == "NOT_ELIGIBLE"
    assert payload["degraded"] is False
    assert payload["explanation"] == "\n".join(
        [
            "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN): One or more rule checks did not pass.",
            "Reasons in favour:",
            "- Age is 18 or older.",
            "Reasons against:",
            "- Occupation is not farmer.",
            "Information still needed:",
            "- district",
        ]
    )
    # Amounts and other facts outside the deterministic reasons are never invented.
    assert "6,000" not in payload["explanation"]
    assert "6000" not in payload["explanation"]

    hindi = client.post(
        "/api/v1/explain", json={"evaluation_result": evaluation_result, "lang": "hi"}
    ).json()
    assert hindi["scheme_title"] == "प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान)"
    assert "एक या अधिक नियम जाँच पूरे नहीं हुए।" in hindi["explanation"]
    assert "पक्ष में कारण:" in hindi["explanation"]
    assert "विपक्ष में कारण:" in hindi["explanation"]
    assert "- Occupation is not farmer." in hindi["explanation"]


def test_explain_round_trip_from_evaluate_and_unknown_scheme(client: TestClient) -> None:
    evaluated = _evaluate(client, OLD_AGE_PROFILE, lang="hi")
    old_age = next(
        item for item in evaluated["results"] if item["scheme_id"] == "up-vriddhavastha-pension"
    )
    response = client.post("/api/v1/explain", json={"evaluation_result": old_age, "lang": "hi"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["degraded"] is False
    assert payload["explanation"].startswith("उत्तर प्रदेश वृद्धावस्था पेंशन: सभी नियम जाँच पूरे हुए।")
    for reason in old_age["reasons_passed"]:
        assert f"- {reason}" in payload["explanation"]

    unknown_result = {
        **old_age,
        "scheme_id": "unknown-scheme",
        "slug": "unknown-scheme",
        "status": "NEED_MORE_INFO",
        "confidence": 0.5,
        "reasons_passed": [],
        "reasons_failed": [],
        "missing_fields": ["state"],
        "mutually_exclusive_conflicts": [],
    }
    unknown = client.post(
        "/api/v1/explain", json={"evaluation_result": unknown_result, "lang": "en"}
    )
    assert unknown.status_code == 200
    assert unknown.json()["scheme_title"] == "unknown-scheme"
    assert "- state" in unknown.json()["explanation"]


def test_explain_rejects_invalid_result_shapes(client: TestClient) -> None:
    valid = {
        "scheme_id": "pm-kisan",
        "slug": "pm-kisan",
        "status": "ELIGIBLE",
        "confidence": 1.0,
        "reasons_passed": ["Age is 18 or older."],
        "reasons_failed": [],
        "missing_fields": [],
        "estimated_annual_benefit_inr": 6000,
        "mutually_exclusive_conflicts": [],
        "source_url": "https://pmkisan.gov.in/",
        "last_verified": "2026-12-28",
        "needs_verification": True,
    }
    extra = client.post(
        "/api/v1/explain",
        json={"evaluation_result": {**valid, "profile": {"age": 65}}, "lang": "en"},
    )
    assert extra.status_code == 422

    bad_status = client.post(
        "/api/v1/explain",
        json={"evaluation_result": {**valid, "status": "MAYBE"}, "lang": "en"},
    )
    assert bad_status.status_code == 422

    bad_confidence = client.post(
        "/api/v1/explain",
        json={"evaluation_result": {**valid, "confidence": 1.5}, "lang": "en"},
    )
    assert bad_confidence.status_code == 422

    bad_field = client.post(
        "/api/v1/explain",
        json={"evaluation_result": {**valid, "missing_fields": ["aadhaar_number"]}, "lang": "en"},
    )
    assert bad_field.status_code == 422
