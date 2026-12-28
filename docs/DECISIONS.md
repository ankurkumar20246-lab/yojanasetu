# Architectural Decision Records

Decisions accepted during Phase 0. Each record states the context, the decision, and the consequences. A later change to an accepted decision requires a new or superseding ADR.

| ADR | Decision | Status |
| --- | --- | --- |
| [ADR-001](#adr-001-project-name-yojanasetu) | Project name is YojanaSetu | Accepted |
| [ADR-002](#adr-002-isomorphic-json-logic-for-eligibility) | Isomorphic JSON Logic in Python and TypeScript | Accepted |
| [ADR-003](#adr-003-local-dev-defaults-and-production-topology) | SQLite and in-memory defaults; PostgreSQL, Redis, Celery for Docker/production | Accepted |
| [ADR-004](#adr-004-zero-pii-default) | Zero-PII default with local encrypted IndexedDB storage | Accepted |
| [ADR-005](#adr-005-language-tiers-and-registry) | Core 3 languages (`en`, `hi`, `ta`) plus lazy-loaded registry for the remaining Scheduled Languages | Accepted |
| [ADR-006](#adr-006-initial-geography-central-and-uttar-pradesh) | Central schemes and Uttar Pradesh as the initial seed | Accepted |

## ADR-001: Project name YojanaSetu

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** The product needs a name that works across Indian languages, signals a bridge between citizens and welfare schemes, and cannot be mistaken for a government portal. Names built around government programme branding or "official" wording risk implied endorsement and confusion with scam lookalikes.

**Decision.** Use **YojanaSetu** (योजना सेतु), with `yojanasetu` as the repository and package namespace. "Yojana" means scheme and "Setu" means bridge. The brand is civic and descriptive, not an acronym. YojanaSetu is positioned as an independent, open-source civic-tech project, never as a government portal. All surfaces use a non-affiliation disclaimer, avoid government emblems, and direct applications only to official sources.

**Consequences.**

- The name does not claim official status and is usable in Hindi and English copy.
- The project must consistently show a clear "not a government portal" notice to reduce impersonation risk.
- Name and trademark availability, domain selection, and final open-source license are launch-readiness checks, not established by this ADR.
- Scheme records remain the authoritative bridge to official portals; YojanaSetu does not host application forms.

## ADR-002: Isomorphic JSON Logic for eligibility

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** Eligibility must be explainable, auditable, and identical whether a citizen is offline in a browser or calling the backend. Two separate hand-written rule implementations would drift silently, and language models cannot guarantee deterministic or contestable outcomes.

**Decision.** Store eligibility exclusively as JSON Logic in scheme records. Both the Python backend and the TypeScript browser package evaluate the same expression format with the same operator subset, null/coercion rules, and missing-field checks. Explanations come from reviewed `rule_clauses`. Both engines emit `evaluation-result.schema.json` and are tested against shared golden vectors. Language models never evaluate, override, or generate eligibility rules.

**Consequences.**

- Offline and online evaluation produce the same status, missing fields, and reasons for the same profile and scheme version.
- Scheme authors can audit rules as data; no executable code is shipped in scheme YAML.
- YojanaSetu owns parity testing and must restrict itself to operators implemented in both languages, including any custom utility operators.
- Missing or null fields must be surfaced deterministically rather than coerced to zero or false.
- Adding an operator is a cross-language change requiring a contract update, tests, and review in both packages.

## ADR-003: Local dev defaults and production topology

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** Contributors and reviewers should be able to run checks on Windows, Linux, or macOS quickly without installing PostgreSQL, Redis, or container tooling. Production or self-hosted deployments may need durable storage, caching, and background work for scheme ingestion and change monitoring.

**Decision.** Local development defaults to `USE_SQLITE=true` and `MOCK_MODE=true`, with SQLite for persistence and an in-memory cache. No external service or paid account is required. Docker and production deployments are opt-in and use PostgreSQL, Redis, and Celery workers. The offline PWA never requires the backend at all. `MOCK_MODE=true` disables external adapters; it does not mock or alter deterministic eligibility.

**Consequences.**

- `npm run dev` and local API work can start with zero environment variables.
- SQLite and in-memory components must stay behind repository/cache interfaces so PostgreSQL and Redis can replace them without touching rule code.
- Production-only features such as Celery change-monitor jobs and optional provider adapters are unavailable or stubbed in local mode.
- Compose deployment lives in `infra/` and is documented, not required for Phase 0 or ordinary development.

## ADR-004: Zero-PII default

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** Welfare applications are a target for fraud and identity theft. Aadhaar numbers, bank account numbers, PAN, and phone numbers create legal, security, and trust liabilities that are unnecessary for eligibility matching. Most eligibility checks need coarse attributes such as age, income band, occupation, category, land holding, and boolean bank/DBT readiness.

**Decision.** The default is zero PII:

- `profile.schema.json` contains only non-PII attributes and sets `additionalProperties: false`. Aadhaar, bank account, PAN, and phone fields do not exist.
- Bank and DBT facts are stored only as `has_bank_account` and `is_dbt_enabled` booleans.
- Profiles and derived data live in the browser in encrypted IndexedDB storage using Dexie and Web Crypto, protected further by CSP and a no-third-party-script policy.
- No profile, voice recording, or uploaded document is sent to a server by default. Optional providers or server calls require explicit configuration and consent.
- There is no tracking, advertising, or telemetry SDK.

**Consequences.**

- Accidental PII entry is rejected at the schema boundary and covered by tests.
- The product cannot pre-fill application forms with identifiers; citizens enter those only on official portals.
- Encryption keys are device-bound where browser support allows; device security and browser profile access remain part of the threat model and must be documented for citizens.
- One-tap deletion and local data retention rules are product requirements, not optional settings.

## ADR-005: Language tiers and registry

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** India's Eighth Schedule lists 22 languages, and English is also essential. Translating and reviewing every screen and scheme in 23 languages from day one would slow the core product and risk low-quality legal copy. Ignoring most languages would exclude citizens from the voice-first promise.

**Decision.** `packages/rules-schema/languages.json` is the single registry for English and all 22 Scheduled Languages (23 entries). It records `code`, `english_name`, `native_name`, `script`, `bhashini_code`, `web_speech_code`, `rtl`, and `tier`. The **core 3 languages are `en`, `hi`, and `ta`**; UI copy for these is bundled and reviewed eagerly. The registry entry for every other Scheduled Language is `lazy`: its metadata is always available, while its UI strings, fonts, and voice packs load on demand. English is the fallback. `bhashini_code` follows BHASHINI's language list; `web_speech_code` is a BCP 47 hint that must be feature-detected at runtime.

**Consequences.**

- Routes and components use locale parameters and logical CSS properties from the beginning so lazy languages and right-to-left locales (`ks`, `sd`, `ur`) need no restructuring.
- Hindi and Tamil copy, including scheme reasons and core UI, must be reviewed before a record is marked verified; machine translation output alone is not marked verified.
- Missing browser speech support falls back to text input; missing translations fall back to English with a visible notice.
- Adding or correcting locale metadata is a registry edit, not a code rewrite.

## ADR-006: Initial geography Central and Uttar Pradesh

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** A rules repository is only useful if its coverage is deep enough to help a citizen complete a real discovery journey. Spreading across every state and Central ministry at once would multiply review and freshness work before the rules engine and contribution process are proven.

**Decision.** Seed the first catalog with Central Government schemes (`schemes/central`, `level: central`, `state: ALL`) and Uttar Pradesh state schemes (`schemes/up`, `level: state`, `state: UP`). Other states are out of scope until the Phase 2 pipeline consistently enforces schema validation, embedded QA, citation review, and the 180-day freshness policy for the initial scope.

**Consequences.**

- The first release targets Central-State overlap, which is common for Uttar Pradesh citizens and exercises state-specific rules in the engine.
- Contributors must not add other states opportunistically during the seed. The registry, schema fields, and locale model remain India-wide.
- Expanding beyond Uttar Pradesh requires a later ADR or documented scope decision with named data stewards and re-verification capacity.
- Central and UP scheme records stay separate; state top-ups are never merged into a Central record.
