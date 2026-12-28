"""Idempotent seed data for Uttar Pradesh help centers.

Only the statewide CM Helpline number (1076) is published as a phone number.
Local office addresses, phone numbers, and the dedicated Social Welfare
helpline number are intentionally left unverified and marked
``needs_verification: true``. Each record includes a standard Google Maps
search URL so a citizen can find the current office location.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from urllib.parse import quote_plus

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from .models import HelpCenter
from .session import build_engine, create_session_factory, initialize_database, session_scope


def maps_search_url(query: str) -> str:
    """Return a standard Google Maps search URL for ``query``."""

    return f"https://www.google.com/maps/search/?api=1&query={quote_plus(query)}"


@dataclass(frozen=True)
class HelpCenterSeed:
    id: str
    name: str
    center_type: str
    state: str
    district: str | None
    address: str | None
    helpline: str | None
    maps_url: str
    services_note: str
    needs_verification: bool


LOCAL_NOTE = (
    "Sample district entry. Street address, office hours, and local phone number are not "
    "verified in this draft. Call the statewide CM Helpline 1076 or check Google Maps before "
    "visiting."
)

DISTRICT_SEEDS: tuple[tuple[str, str], ...] = (
    ("lucknow", "Lucknow"),
    ("varanasi", "Varanasi"),
    ("prayagraj", "Prayagraj"),
    ("kanpur-nagar", "Kanpur Nagar"),
    ("gorakhpur", "Gorakhpur"),
)

HELP_CENTER_SEEDS: tuple[HelpCenterSeed, ...] = (
    HelpCenterSeed(
        id="up-cm-helpline-1076",
        name="UP CM Helpline 1076",
        center_type="helpline",
        state="UP",
        district=None,
        address=None,
        helpline="1076",
        maps_url=maps_search_url("CM Helpline Office Uttar Pradesh Lucknow"),
        services_note=(
            "Statewide Uttar Pradesh helpline for scheme information and grievance registration. "
            "Use it to confirm current district office contact details."
        ),
        needs_verification=False,
    ),
    HelpCenterSeed(
        id="up-social-welfare-helpline",
        name="UP Social Welfare Department Helpline",
        center_type="helpline",
        state="UP",
        district=None,
        address=None,
        helpline=None,
        maps_url=maps_search_url("Social Welfare Department Uttar Pradesh Lucknow"),
        services_note=(
            "Dedicated Social Welfare Department helpline number is not verified in this draft. "
            "Call CM Helpline 1076 for routing and confirm the number on the official Social "
            "Welfare Department portal."
        ),
        needs_verification=True,
    ),
    *(
        HelpCenterSeed(
            id=f"up-district-welfare-{slug}",
            name=f"District Social Welfare Office, {district}",
            center_type="district_welfare",
            state="UP",
            district=district,
            address=None,
            helpline=None,
            maps_url=maps_search_url(f"District Social Welfare Office {district} Uttar Pradesh"),
            services_note=LOCAL_NOTE,
            needs_verification=True,
        )
        for slug, district in DISTRICT_SEEDS
    ),
)


@dataclass(frozen=True)
class SeedResult:
    inserted: int
    updated: int
    total: int


def seed_help_centers(session: Session) -> SeedResult:
    """Insert or update seed help centers; safe to run repeatedly.

    The caller owns the transaction. Existing rows are only written when a
    seeded field changed, so a second identical run performs no writes.
    """

    inserted = 0
    updated = 0
    for seed in HELP_CENTER_SEEDS:
        values = asdict(seed)
        existing = session.get(HelpCenter, seed.id)
        if existing is None:
            session.add(HelpCenter(**values))
            inserted += 1
            continue
        changed = False
        for field, value in values.items():
            if field != "id" and getattr(existing, field) != value:
                setattr(existing, field, value)
                changed = True
        if changed:
            updated += 1
    session.flush()
    total = session.scalar(select(func.count()).select_from(HelpCenter)) or 0
    return SeedResult(inserted=inserted, updated=updated, total=int(total))


def main() -> int:
    """Create missing tables (if needed), seed help centers, and print a summary."""

    settings = get_settings()
    engine = build_engine(settings.database_uri)
    try:
        initialize_database(engine)
        factory = create_session_factory(engine)
        with session_scope(factory) as session:
            result = seed_help_centers(session)
    finally:
        engine.dispose()
    print(
        f"Seed complete: inserted={result.inserted} updated={result.updated} "
        f"total_help_centers={result.total}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
