"""Scheme catalog helpers: localization, filtering, and lookups."""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from .languages import load_languages


def localize_text(value: object, lang: str) -> str:
    """Return text for ``lang`` from a localized map, falling back to English."""

    if isinstance(value, Mapping):
        if lang != "en":
            localized = value.get(lang)
            if isinstance(localized, str) and localized:
                return localized
        english = value.get("en")
        if isinstance(english, str):
            return english
        for candidate in value.values():
            if isinstance(candidate, str) and candidate:
                return candidate
    if isinstance(value, str):
        return value
    return ""


def localized_title(scheme: Mapping[str, object] | None, lang: str, fallback: str = "") -> str:
    """Return a scheme's localized title or the supplied fallback."""

    if scheme is not None:
        title = localize_text(scheme.get("title"), lang)
        if title:
            return title
    return fallback


def _string_list(value: object) -> list[str]:
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, str)]


def scheme_summary(scheme: Mapping[str, object], lang: str) -> dict[str, object]:
    """Build a localized catalog summary for one validated scheme record."""

    return {
        "id": scheme.get("id"),
        "slug": scheme.get("slug"),
        "version": scheme.get("version"),
        "level": scheme.get("level"),
        "state": scheme.get("state"),
        "category": scheme.get("category"),
        "title": localize_text(scheme.get("title"), lang),
        "summary": localize_text(scheme.get("summary"), lang),
        "benefit_summary": localize_text(scheme.get("benefit_summary"), lang),
        "who_is_it_for": localize_text(scheme.get("who_is_it_for"), lang),
        "estimated_annual_benefit_inr": scheme.get("estimated_annual_benefit_inr"),
        "benefit_type": scheme.get("benefit_type"),
        "mutually_exclusive_with": _string_list(scheme.get("mutually_exclusive_with")),
        "official_url": scheme.get("official_url"),
        "source_url": scheme.get("source_url"),
        "last_verified": scheme.get("last_verified"),
        "needs_verification": scheme.get("needs_verification"),
    }


def _localize_choice(value: object, suffix_en: str, suffix_hi: str, lang: str) -> str:
    """Return a localized ``*_en`` / ``*_hi`` sibling pair from a mapping."""

    if not isinstance(value, Mapping):
        return ""
    if lang == "hi":
        hindi = value.get(suffix_hi)
        if isinstance(hindi, str) and hindi:
            return hindi
    english = value.get(suffix_en)
    return english if isinstance(english, str) else ""


def scheme_detail(scheme: Mapping[str, object], lang: str) -> dict[str, object]:
    """Build a localized full scheme record for the detail endpoint.

    Embedded QA ``test_cases`` and the raw ``eligibility_rules`` expression are
    intentionally omitted; clients receive the reviewed ``rule_clauses`` and
    the same summary fields as the catalog list.
    """

    detail = scheme_summary(scheme, lang)
    clauses: list[dict[str, object]] = []
    raw_clauses = scheme.get("rule_clauses")
    if isinstance(raw_clauses, list):
        for clause in raw_clauses:
            if not isinstance(clause, Mapping):
                continue
            condition = clause.get("condition")
            clauses.append(
                {
                    "id": clause.get("id"),
                    "field": clause.get("field"),
                    "condition": dict(condition) if isinstance(condition, Mapping) else {},
                    "pass_reason": _localize_choice(
                        clause, "pass_reason_en", "pass_reason_hi", lang
                    ),
                    "fail_reason": _localize_choice(
                        clause, "fail_reason_en", "fail_reason_hi", lang
                    ),
                }
            )

    documents: list[dict[str, object]] = []
    raw_documents = scheme.get("required_documents")
    if isinstance(raw_documents, list):
        for document in raw_documents:
            if not isinstance(document, Mapping):
                continue
            documents.append(
                {
                    "id": document.get("id"),
                    "name": _localize_choice(document, "name_en", "name_hi", lang),
                    "mandatory": document.get("mandatory"),
                    "note": document.get("note"),
                }
            )

    steps = scheme.get("application_steps")
    online: list[str] = []
    offline: list[str] = []
    if isinstance(steps, Mapping):
        online = _string_list(steps.get("online"))
        offline = _string_list(steps.get("offline"))

    detail.update(
        {
            "rule_clauses": clauses,
            "required_documents": documents,
            "application_steps": {"online": online, "offline": offline},
            "helpline": scheme.get("helpline"),
            "deadlines": scheme.get("deadlines"),
            "owner": scheme.get("owner"),
            "safety_note": scheme.get("safety_note"),
        }
    )
    return detail


def _search_blob(scheme: Mapping[str, object]) -> str:
    parts: list[str] = []
    for key in ("id", "slug", "category", "state", "level"):
        value = scheme.get(key)
        if isinstance(value, str):
            parts.append(value)
    for key in ("title", "summary", "benefit_summary", "who_is_it_for"):
        value = scheme.get(key)
        if isinstance(value, Mapping):
            parts.extend(str(item) for item in value.values() if isinstance(item, str))
    return " ".join(parts).lower()


def filter_schemes(
    schemes: Sequence[Mapping[str, object]],
    *,
    state: str | None = None,
    category: str | None = None,
    level: str | None = None,
    q: str | None = None,
    lang: str = "en",
) -> list[dict[str, object]]:
    """Filter schemes by exact state/category/level and case-insensitive text query.

    ``state`` matches the record's own ``state`` field, so ``state=UP`` returns
    Uttar Pradesh state schemes while ``state=ALL`` returns Central schemes.
    """

    state_filter = state.strip().upper() if state is not None else None
    category_filter = category.strip().lower() if category is not None else None
    level_filter = level.strip().lower() if level is not None else None
    query = q.strip().lower() if q is not None else ""
    summaries: list[dict[str, object]] = []
    for scheme in schemes:
        record_state = scheme.get("state")
        record_category = scheme.get("category")
        record_level = scheme.get("level")
        if state_filter is not None and record_state != state_filter:
            continue
        if category_filter is not None and record_category != category_filter:
            continue
        if level_filter is not None and record_level != level_filter:
            continue
        if query and query not in _search_blob(scheme):
            continue
        summaries.append(scheme_summary(scheme, lang))
    return sorted(summaries, key=lambda item: str(item.get("id", "")))


def find_scheme_by_slug(
    schemes: Sequence[Mapping[str, object]], slug: str
) -> Mapping[str, object] | None:
    for scheme in schemes:
        if scheme.get("slug") == slug:
            return scheme
    return None


def find_scheme_by_id(
    schemes: Sequence[Mapping[str, object]], scheme_id: str
) -> Mapping[str, object] | None:
    for scheme in schemes:
        if scheme.get("id") == scheme_id:
            return scheme
    return None


def languages_payload() -> dict[str, object]:
    """Return the language registry as a JSON-serializable object."""

    return load_languages()


__all__ = [
    "filter_schemes",
    "find_scheme_by_id",
    "find_scheme_by_slug",
    "languages_payload",
    "localize_text",
    "localized_title",
    "scheme_detail",
    "scheme_summary",
]
