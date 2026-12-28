# Architectural Decision Records

Decisions accepted during Phases 0, 1, 2, and 3. Each record states the context, the decision, and the consequences. A later change to an accepted decision requires a new or superseding ADR.

| ADR | Decision | Status |
| --- | --- | --- |
| [ADR-001](#adr-001-project-name-yojanasetu) | Project name is YojanaSetu | Accepted |
| [ADR-002](#adr-002-isomorphic-json-logic-for-eligibility) | Isomorphic JSON Logic in Python and TypeScript | Accepted |
| [ADR-003](#adr-003-local-dev-defaults-and-production-topology) | SQLite and in-memory defaults; PostgreSQL, Redis, Celery for Docker/production | Accepted |
| [ADR-004](#adr-004-zero-pii-default) | Zero-PII default with local encrypted IndexedDB storage | Accepted |
| [ADR-005](#adr-005-language-tiers-and-registry) | Core 3 languages (`en`, `hi`, `ta`) plus lazy-loaded registry for the remaining Scheduled Languages | Accepted |
| [ADR-006](#adr-006-initial-geography-central-and-uttar-pradesh) | Central schemes and Uttar Pradesh as the initial seed | Accepted |
| [ADR-007](#adr-007-tri-state-zero-coercion-evaluation-model) | Tri-state zero-coercion JSON Logic, status precedence, and batch conflict rules | Accepted |
| [ADR-008](#adr-008-synchronous-sqlalchemy-20-with-sqlite-development-default) | Synchronous SQLAlchemy 2.0 with SQLite development default and opt-in PostgreSQL | Accepted |
| [ADR-009](#adr-009-provider-agnostic-adapter-contracts) | Provider-agnostic BHASHINI and LLM adapter contracts with deterministic mock defaults | Accepted |
| [ADR-010](#adr-010-privacy-preserving-aggregate-counters) | Privacy-preserving aggregate counters instead of event or profile storage | Accepted |
| [ADR-011](#adr-011-idempotent-feedback-sync) | Idempotent feedback submission via client-generated report IDs | Accepted |
| [ADR-012](#adr-012-build-time-yaml-to-json-bundling-for-the-web-app) | Build-time YAML-to-JSON scheme bundling for the browser | Accepted |
| [ADR-013](#adr-013-23-language-i18n-with-lazy-locales-and-rtl-direction) | 23-language i18n with lazy locale bundles, English fallback, and RTL direction | Accepted |
| [ADR-014](#adr-014-client-side-pii-guardrail-and-optional-api-fallbacks) | Client-side PII guardrail, optional API fallbacks, and offline feedback queue | Accepted |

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

## ADR-007: Tri-state zero-coercion evaluation model

- **Status:** Accepted
- **Date:** 2026-12-28
- **Supersedes:** the Phase 0 provisional wording that an unverified record with passing rules yields `LIKELY` (for example in the Phase 0 status table and schema descriptions). The schemas' structural contracts and `$id` versions remain `1.0.0`; only descriptive text is clarified.

**Context.** Phase 1 needs one exact, auditable evaluation model shared by the Python API and the offline TypeScript PWA. Ordinary JSON Logic implementations coerce `null` or missing values to zero/false and disagree across languages on equality, rounding, and logical evaluation. That could turn an unanswered income or age field into a false pass or false fail. The seeded records are deliberately marked `needs_verification: true` while still needing deterministic QA statuses for fully passing profiles.

**Decision.**

- **Operator subset.** Both engines support only `and`, `or`, `!`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `in`, and `var`. Scheme rules remain data, never executable code.
- **Atomic clause states.** Each clause in `rule_clauses` evaluates to `PASS`, `FAIL`, or `MISSING`. If the clause's `field` is absent, `null`, `"unknown"`, or `"UNKNOWN"`, the clause is `MISSING` and its condition is not evaluated.
- **Zero coercion.** Comparisons with a missing, `null`, or `undefined` operand return `MISSING`; `null < 2` is never treated as `true`. Equality is type-strict (no number/string/boolean coercion). Ordered comparisons require two JSON numbers; a present value of another type makes the comparison `FAIL` rather than being coerced. A `var` read of an absent, null, or unknown value is `MISSING`.
- **Three-valued logic.** `and` returns `FAIL` if any operand fails, otherwise `MISSING` if any operand is missing, otherwise `PASS`. `or` returns `PASS` if any operand passes, otherwise `MISSING` if any operand is missing, otherwise `FAIL`. `!` maps `PASS` to `FAIL`, `FAIL` to `PASS`, and preserves `MISSING`.
- **Status precedence.**
  1. Any required clause `FAIL` -> `NOT_ELIGIBLE`.
  2. Otherwise, every clause `PASS` -> `ELIGIBLE` with `confidence = 1.0`.
  3. Otherwise (zero failures, at least one `MISSING`): if at least 70% of clauses passed (`passed * 10 >= 7 * total`) and every missing field is one of `has_bank_account`, `is_dbt_enabled`, or `district`, the status is `LIKELY`; otherwise it is `NEED_MORE_INFO`.
- **Confidence.** For every non-`ELIGIBLE` outcome, confidence is `passed / total` rounded half-up to two decimals using the same integer-arithmetic formula in both languages. It measures rule coverage and data completeness, never a model probability.
- **Explanation fields.** `reasons_passed` and `reasons_failed` follow clause order using the reviewed English or Hindi reason; `hi` selects Hindi and every other requested language falls back to English. `missing_fields` is the sorted, deduplicated list of clause `field` names for `MISSING` clauses.
- **Metadata.** `needs_verification` is copied from the scheme record and never changes the deterministic status. A true flag remains a mandatory provisional-data warning for later UI and API layers.
- **Batch evaluation.** `evaluate_all` sorts by `ELIGIBLE`, `LIKELY`, `NEED_MORE_INFO`, `NOT_ELIGIBLE`, then by `scheme_id`. When two active (`ELIGIBLE` or `LIKELY`) schemes are linked by `mutually_exclusive_with` (a declaration by either side is sufficient), both results list the other under `mutually_exclusive_conflicts`. Each connected conflict group contributes only its largest non-null annual benefit to `total_estimated_annual_benefit_inr`, so exclusive schemes are never double-counted; non-active schemes and null estimates contribute zero.

**Consequences.**

- Python and TypeScript tests assert exact equality of `status`, `confidence`, `missing_fields`, `reasons_passed`, `reasons_failed`, and the full result object for every seeded `(scheme, test_case)` pair in `en` and `hi`.
- New operators, arity rules, secondary fields, or status precedence changes are cross-language contract changes requiring an ADR update and new parity vectors.
- A verified `needs_verification: false` record does not change status logic; verification review affects warning copy and publication approval, not the evaluator.
- The Phase 0 sample fixture's expected statuses and schema descriptions are aligned to this model without changing their schema validation structure.

## ADR-008: Synchronous SQLAlchemy 2.0 with SQLite development default

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** Phase 2 introduces persistence for feedback, seeded help centers, and aggregate counters. The API must run on Windows without installing a database server or async driver, while self-hosted deployments must still be able to use PostgreSQL. Async SQLAlchemy drivers add platform-specific build friction and do not provide a benefit for the small, short transactions this service performs.

**Decision.** Use synchronous SQLAlchemy 2.0 (`Engine`, `Session`, `DeclarativeBase`, typed `Mapped[...]` columns) behind the `app/db/` module. `Settings.database_uri` resolves to `sqlite:///./yojanasetu.db` whenever `USE_SQLITE=true`; PostgreSQL is opt-in with `USE_SQLITE=false` and a `postgresql+psycopg://` `DATABASE_URL`. Alembic in `apps/api/alembic/` owns the schema history with one initial revision (`0001_initial`); `initialize_database` mirrors it with `create_all` only for local/test convenience. FastAPI route handlers that touch the database are plain `def` functions so Starlette runs them in its threadpool. SQLite engines use `check_same_thread=False`; in-memory test URLs use `StaticPool`.

**Consequences.**

- Local development and tests need no database server and work identically on Windows, Linux, and macOS.
- PostgreSQL support is a URL switch, but a live PostgreSQL run is not exercised in the zero-dependency test suite; CI/self-hosted jobs must run `alembic upgrade head` against the target database.
- Schema changes require a new Alembic revision plus an update to the ORM models; `create_all` never substitutes for migrations in deployed environments.
- Async database access is not part of the contract; route handlers must not await ORM sessions.

## ADR-009: Provider-agnostic adapter contracts

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** Voice, translation, extraction, and explanations may optionally use BHASHINI or an OpenAI-compatible language-model endpoint, but the default local install must work offline and must never depend on a paid or cloud provider. Provider payload formats and model names change independently of YojanaSetu.

**Decision.** Define abstract adapter interfaces in `app/adapters/bhashini.py` (`BhashiniAdapter` with `asr`, `translate`, `tts`, `transliterate`) and `app/adapters/llm.py` (`LLMAdapter` with `extract_profile_fields` and `explain_result`). Each has a deterministic offline mock and an optional HTTP implementation (`HttpBhashiniAdapter`, `OpenAICompatibleLLMAdapter`, both using `httpx` with explicit timeouts and error wrapping). Factories return the mock whenever `MOCK_MODE=true` or credentials, base URL, or model are missing. Invalid or PII-bearing model output is validated against `profile.schema.json` / the strict profile model; the HTTP LLM adapter retries once on invalid JSON or schema violations, then returns a clean `degraded=True` fallback with a localized follow-up question. Voice endpoints return `degraded=True` and `fallback_mode: "browser_web_speech"` on adapter failure, and `/explain` falls back to deterministic reasons. System prompts forbid eligibility decisions; models only propose non-PII fields or restate deterministic reasons.

**Consequences.**

- No adapter is required for `npm run dev`, tests, or offline use; missing configuration leaves the deterministic path untouched.
- Eligibility is always computed by `apps/api/app/rules_engine/`; adapter output can never change status, reasons, missing fields, or benefit totals.
- Provider credentials exist only in server environment variables and are never returned to clients or embedded in error messages.
- Adding a provider means implementing the abstract interface and a factory branch, not changing routes, schemas, or rule evaluation.
- Mock responses are clearly tagged (`[mock ...]`, silent WAV) so tests and UI can detect non-production behavior.

## ADR-010: Privacy-preserving aggregate counters

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** The project needs coarse usage insight (which schemes match, which fields block citizens) without creating a copy of citizen profiles, identifiers, or per-request event logs on the server. Feedback and help-center data must likewise be useful for operations without becoming a PII store.

**Decision.** Persist only three tables, all zero-PII: `feedback_reports` (optional client-generated report ID, scheme ID, issue type, free-text description with a PII-pattern validator, language, status, UTC timestamp), `help_centers` (seeded official helplines only; unverified local offices carry `needs_verification=true` and a maps search URL instead of invented contact details), and `aggregate_metrics` (`metric_type` in `scheme_match`/`blocking_field`, `key` as scheme ID or field name, `subkey` as status or `"missing"`, monotonically incremented `count`, `updated_at`). `/evaluate` increments counters for scheme statuses and missing fields of `NEED_MORE_INFO`/`LIKELY` results only. Request validation errors strip rejected values, and PII-pattern keys such as `aadhaar_number` or `bank_account_number` fail with HTTP 422 without echoing the value.

**Consequences.**

- Analytics endpoints can only return aggregate counts; there is no table or column that can leak a profile, IP address, or identifier.
- Blocking-field counts are limited to schema field names, never free-text values.
- Feedback descriptions reject Aadhaar, PAN, bank account, and mobile-number patterns; rejection is a validation error, not stored data.
- Aggregate counters are not enough to reconstruct individual journeys or run per-user analytics, by design.
- Help-center seeds never fabricate phone numbers or addresses; the only published helpline in the initial UP seed is the official CM Helpline 1076.

## ADR-011: Idempotent feedback sync

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** Offline-first clients may queue feedback reports and retry them after connectivity returns. Without idempotency, retries create duplicate rows and inflate the review queue.

**Decision.** `POST /api/v1/feedback` accepts an optional client-generated `client_report_id` (max 100 characters) that is unique in `feedback_reports`. The first accepted report returns HTTP 201. A replay with an existing `client_report_id` returns HTTP 200 with the original stored report unchanged, even if other fields differ. Reports without a `client_report_id` are always inserted as new rows. A database `IntegrityError` from a concurrent insert is handled by re-reading and returning the existing row.

**Consequences.**

- Offline clients can retry feedback safely with a stable ID; duplicates are prevented at both the application and database-constraint level.
- The API distinguishes creation (201) from replay (200) so clients can tell whether their report was already recorded.
- Clients that omit `client_report_id` accept at-least-once semantics; the PWA should always generate one.
- Because replays return the original row, changing the payload for an existing ID does not edit a report; moderation state changes need a separate admin workflow.

## ADR-012: Build-time YAML-to-JSON bundling for the web app

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** The scheme records live as validated YAML files under `schemes/**/*.yaml` and the language registry lives in `packages/rules-schema/languages.json`. Browser bundles cannot parse YAML with Node's `fs`/`path` modules, and fetching scheme data at runtime would make a first visit depend on the network. The browser also needs the same rule clauses and localized copy that the Python engine validates.

**Decision.** `apps/web/scripts/sync-schemes.mjs` walks `schemes/`, parses every `.yaml`/`.yml` file with the `yaml` package, checks required fields, localized `en`/`hi` copy, clause shapes, `.gov.in` official and source URLs, `YYYY-MM-DD` verification dates, and unique IDs/slugs, then writes `apps/web/src/generated/schemes.json` and `apps/web/src/generated/languages.json`. The script runs from `sync-data`, which is wired into `predev`, `prebuild`, and `pretest` so the committed snapshot cannot drift from the source records. The app imports the generated JSON statically (`src/lib/data.ts`) and evaluates with the browser-safe build of `@yojanasetu/rules-engine`, which has no Node built-ins; `packages/rules-engine-ts` gained a `prepare` script so its `dist/` build exists after `npm install`.

**Consequences.**

- The client bundle ships the validated scheme snapshot and needs no runtime fetch, filesystem access, or YAML parser, so results work offline on first load.
- The generated JSON files are committed build inputs; editing a scheme YAML requires re-running `npm run sync-data` (or any npm script, which runs it automatically) and committing the refreshed snapshot.
- `sync-schemes.mjs` checks structure and safety invariants but is not a full JSON Schema validator; the Python loader and Phase 0 schema tests remain the authoritative validation gate for scheme records.
- Generated data is not edited by hand. Adding fields to the scheme schema requires updating both the sync script and `src/types/scheme.ts`.

## ADR-013: 23-language i18n with lazy locales and RTL direction

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** The onboarding screen must let a citizen pick English or any of the 22 Scheduled Languages in its own script, while Phase 3 only ships complete interface translations for English, Hindi, and Tamil. Bundling all 23 locales would inflate the main bundle on low-bandwidth phones, and showing a broken or half-translated screen would be worse than showing clear English. Urdu, Sindhi, and Kashmiri also need right-to-left layout.

**Decision.** Use `i18next` + `react-i18next` with `fallbackLng: "en"`. `en.json` is imported statically; `hi.json` and `ta.json` are loaded with dynamic `import()` through `setI18nLanguage(code)` and registered on first use, so Vite emits them as separate chunks. The generated language registry drives the 23 selectable options (native names, codes, `rtl` flags) and stays on screen even when a locale file is absent. `AppProvider` always sets `<html lang>` to the chosen code and `dir="rtl"` for `ks`, `sd`, and `ur`, while switching i18next to English when no locale bundle exists; the top bar then shows a small notice that the language is not translated yet and English is being shown. A second notice explains that scheme names and descriptions fall back to English where translations are missing. All UI copy lives in `src/i18n/locales/{en,hi,ta}.json`, every layout uses logical CSS properties (`margin-inline`, `padding-inline`, `inset-inline-start`, `border-inline-start`) so RTL needs no separate stylesheet, and body text never drops below 16px. Native fonts are not downloaded: font stacks prefer locally installed Noto/script fonts so the app stays offline and CSP-clean.

**Consequences.**

- The first load and non-Hindi/Tamil users pay only for English copy; Hindi and Tamil add about 7 kB gzipped each and only when selected.
- Selecting any of the 23 languages is always possible, and the interface honestly reports when it is showing English fallback text.
- Adding a complete translation for another Scheduled Language means adding its JSON file, adding a lazy loader entry in `src/i18n/index.ts`, and updating the fallback expectation that only `en`/`hi`/`ta` carry a bundle.
- Scheme copy and `application_steps`/document notes remain English/Hindi only in the bundled draft data; Tamil and other languages see English scheme text with the fallback notice.
- Right-to-left support is structural (direction plus logical properties) and is covered by a unit assertion that `ur`, `sd`, and `ks` set `dir="rtl"`; visual RTL review with native readers remains a later-phase accessibility task.

## ADR-014: Client-side PII guardrail and optional API fallbacks

- **Status:** Accepted
- **Date:** 2026-12-28

**Context.** YojanaSetu never asks for Aadhaar, PAN, bank account, or phone numbers, but two free-text paths could still receive them by accident: the optional "type in your own words" intake box and the "Is this wrong?" feedback form. The first one may call `POST /api/v1/intake/extract` and the second `POST /api/v1/feedback`. Those calls must never be mandatory and must not leak identifiers when the optional backend is absent or slow.

**Decision.** Answers live only in React state persisted to `localStorage` under `yojanasetu:v1` as an allow-listed, non-PII profile (`sanitizeProfile` keeps only the 20 schema field names with scalar values). Before either free-text path sends or queues anything, `containsSensitiveIdentifier` checks for any 12+ digit sequence (including spaced/dashed Aadhaar-like numbers), PAN-style `[A-Z]{5}\d{4}[A-Z]`, and 10-digit mobile numbers starting 6–9; matches show an inline warning and no network call is made. The optional API client in `src/services/api.ts` follows `docs/openapi.json` (camel/snake fields, 422 validation errors, 201 feedback creation) with a 4 second `AbortController` timeout and `VITE_API_BASE_URL` defaulting to `http://127.0.0.1:8000`. `ApiUnavailableError` and network failures degrade silently: the intake box explains the helper is unreachable and the question flow continues, the scheme detail page falls back to a deterministic plain-language summary built from the rules-engine result, and failed feedback submissions are stored in `localStorage` under `yojanasetu:feedback-queue:v1` with a stable `client_report_id` (ADR-011) and reported as queued. Resubmitting the same dialog reuses its report ID. One-tap "Delete my data" clears the profile, consent flag, and feedback queue but keeps language, reading options, and text-size preferences. A rejected 422 on feedback is shown as an error instead of being queued, because the server already refused the payload.

**Consequences.**

- No request leaves the browser unless the user types into an optional helper or feedback form, and even then obvious identifiers are blocked on the device first.
- Eligibility, reasons, missing fields, benefit totals, and the default explanation never depend on the network or on any cloud account.
- The guardrail is pattern-based and cannot catch every kind of personal detail; copy continues to instruct users not to enter identifiers, and the backend repeats PII validation server-side.
- The offline feedback queue is a plain `localStorage` list and has no background sync in Phase 3; a later phase with a service worker can flush it when connectivity returns.
- Clearing browsing storage removes local answers, so persistence beyond `localStorage` (encrypted Dexie) is tracked as Phase 4 work.
