# Architectural Decision Records

Decisions accepted during Phases 0 through 4. Each record states the context, the decision, and the consequences. A later change to an accepted decision requires a new or superseding ADR.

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
| [ADR-015](#adr-015-workbox-pwa-precaching-and-auto-update-strategy) | Workbox PWA precaching with `autoUpdate` and offline navigation fallback | Accepted |
| [ADR-016](#adr-016-aes-gcm-encrypted-dexie-storage-migration-and-one-tap-wipe) | AES-GCM encrypted Dexie storage, one-way legacy migration, and one-tap wipe | Accepted |
| [ADR-017](#adr-017-print-stylesheet-and-plain-text-export-instead-of-pdf-libraries) | Print stylesheet and plain-text export instead of PDF libraries | Accepted |
| [ADR-018](#adr-018-browser-first-voice-adapters-and-guided-voice-flow) | Browser-first voice adapters with opt-in BHASHINI fallback and guided voice flow | Accepted |
| [ADR-019](#adr-019-zero-pii-checklist-print-and-whatsapp-sms-qr-sharing) | Zero-PII checklist, print, and WhatsApp/SMS/SVG-QR sharing | Accepted |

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

## ADR-015: Workbox PWA precaching and auto-update strategy

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** YojanaSetu is used on low-bandwidth Android phones and must keep working after the first successful load, including client-side routes such as `/intake`, `/results`, `/checklist`, `/schemes/:slug`, and `/voice`. A hand-written service worker is easy to get wrong around hashed assets, stale scheme snapshots, and update lifecycles. A runtime-first or network-heavy strategy would defeat the offline promise.

**Decision.** `apps/web/vite.config.ts` uses `vite-plugin-pwa` in Workbox `generateSW` mode with `registerType: "autoUpdate"`, `injectRegister: null`, and `cleanupOutdatedCaches`, `clientsClaim`, and `skipWaiting` enabled. `src/main.tsx` registers the worker explicitly with `registerSW({ immediate: true })`. The manifest sets `name` and `short_name` to `YojanaSetu`, `start_url` and `scope` to `/`, `display: "standalone"`, `theme_color` and `background_color` to `#FAF9F6`, and points at the committed valid PNG icons `public/icons/icon-192.png`, `icon-512.png`, and `icon-maskable-512.png`. Workbox precaches `**/*.{js,css,html,json,ico,png,svg,webmanifest,woff2}` with `navigateFallback: "/index.html"`, so the built app shell, hashed JS/CSS chunks, icons, manifest, bundled scheme snapshot, and lazy `hi`/`ta` locale chunks are cached together. The PWA plugin is disabled in Vitest mode so tests do not try to generate or register a service worker.

**Consequences.**

- After one online load, every route and the bundled schemes work without the network; the generated `dist/sw.js` and `dist/manifest.webmanifest` are checked by the Phase 4 verification gate. In the current build Workbox precaches 14 entries (734.60 KiB), and the cache version changes with asset revisions, so updates are not pinned to a stale scheme snapshot.
- `npm run preview` (or any HTTPS/static deployment) is the place to exercise service-worker behaviour; `npm run dev` and `npm test` run without a service worker. The service worker caches public shell assets only and never caches feedback POSTs or user data.
- Adding a new static asset extension means updating `workbox.globPatterns`; runtime caching for optional API calls is intentionally not configured.
- The service worker uses Workbox's immediate claim plus client reload lifecycle (`registerSW({ immediate: true })`) rather than prompting users to update; a mid-session reload can occur when a new deployment is detected.
- `@media print` and the `.txt` export remain the document-export path; no PDF library is added to the main bundle (ADR-017).

## ADR-016: AES-GCM encrypted Dexie storage, migration, and one-tap wipe

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** Phase 3 persisted non-PII answers in plaintext `localStorage` (`yojanasetu:v1`) and feedback in `yojanasetu:feedback-queue:v1`. Phase 4 needs at-rest encryption, structured checklist and feedback tables, a one-way migration from existing users' browser data, and a deletion path that removes every persisted copy. Web Crypto is available in all modern browsers, but older or non-secure contexts can lack `crypto.subtle` and must not silently pretend to be encrypted.

**Decision.** Dexie opens database `yojanasetu` schema version 1 with four tables: `meta` (key and markers), `encryptedState` (`profile`, `preferences`, `lastEvaluationSnapshot`), `checklistState` (`{ docId, checked, updatedAt }`), and `feedbackQueue` (`{ clientReportId, schemeId, issueType, description, language, status, createdAt, syncedAt }`). `src/storage/crypto.ts` generates a 256-bit AES-GCM `CryptoKey` with `extractable: false` and usages `["encrypt", "decrypt"]`, stores it in `meta` under `device-encryption-key`, and encrypts each state slice as base64 ciphertext plus a fresh 96-bit random IV, `algorithm: "AES-GCM"`, and `mode: "aes-gcm-256"`. If Web Crypto is unavailable, `saveEncryptedState` stores JSON with `algorithm: "none"` and `mode: "unavailable"` and writes a `crypto-status` meta row with `fallback: true`; reads never create a new key, so a cleared key simply makes old rows undecryptable. On first boot `AppProvider` runs the migration: it reads the two Phase 3 `localStorage` keys, sanitises the profile, encrypts `profile`/`preferences`/`lastEvaluationSnapshot` rows, converts legacy queue entries into Dexie rows with status `pending` (skipping duplicate client report IDs), removes both legacy keys, and records `legacy-localstorage-migration` in `meta`. Encrypted writes, migration, and deletion share one promise chain so a wipe cannot race a migration write. `clearAllData()` resets profile and consent in memory while keeping the current language/read-options/text-size preferences, clears `localStorage` and `sessionStorage`, and calls `clearPersistedAppState()`, which waits for pending writes, clears all four Dexie tables (including the device key and key cache), and dispatches a storage-cleared event for hooks such as the checklist.

**Consequences.**

- Raw `encryptedState` rows in IndexedDB contain no plaintext profile answers; tests read the raw row and assert absence of values such as income, occupation, and state.
- The key is device- and browser-profile-bound and non-extractable; deleting the key permanently discards the encrypted rows. Losing browser storage also loses the key, which is acceptable because the server has no profile copy.
- Legacy Phase 3 data is migrated once and removed from plaintext storage; `readAppState()` retains a synchronous legacy read only to hydrate the first paint before boot migration completes. Any new write persists to Dexie only.
- Checklist rows store only document IDs, booleans, and timestamps, and queue rows contain only the feedback fields already allowed by ADR-014. Neither table stores identifiers.
- The `crypto-status` fallback is an honest degradation for non-secure/old engines, not a claim of encryption. Users on such engines still get one-tap deletion.
- One-tap deletion clears IndexedDB user-data tables, the device key, `localStorage`, and `sessionStorage`; the Workbox Cache Storage holds only public app-shell assets, which are repopulated on the next online load.

## ADR-017: Print stylesheet and plain-text export instead of PDF libraries

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** Citizens need to carry a scheme and document summary to a CSC or welfare office, and low-end phones may not have reliable PDF viewers or enough memory for heavy canvas/PDF libraries. `jsPDF` plus `html2canvas` would add hundreds of kilobytes gzipped to the main bundle, rasterise text (breaking selectable/accessible text and `.gov.in` links), and fight the existing print typography.

**Decision.** The action plan is an HTML document styled with an explicit `@media print` ruleset in `src/styles/globals.css`. On screen, `.no-print` hides the print summary and shows the interactive checklist; in print, navigation, buttons, dialogs, and other `.no-print` UI are hidden and the `.print-summary.print-only` article is shown. The printable article contains the YojanaSetu title, prepared date, non-affiliation disclaimer, answered allow-listed profile attributes (there are no identifier fields in the schema), matched schemes with official `.gov.in` links and helplines, and the ticked `[x]`/`[ ]` document checklist. "Print / Save PDF" calls `window.print()` so the browser's own print-to-PDF dialog handles pagination. "Download Text Summary (.txt)" builds the same content as plain text in `services/checklist.ts` (`buildTextSummary`) and downloads it via `src/lib/download.ts`, which creates a `text/plain;charset=utf-8` Blob URL when available and falls back to a URL-encoded `data:` URL. The filename is `yojanasetu-checklist-YYYY-MM-DD.txt`.

**Consequences.**

- No PDF or canvas library is shipped, keeping the gzipped JS payload aligned with the low-end Android budget; the build explicitly reports the main gzip size so regressions stay visible.
- Printed/exported text is selectable and links remain real URLs; final pagination and A4/Letter paper choice are owned by the browser print dialog and vary by browser/OS.
- Tests stub `window.print` and capture the downloaded Blob to assert the printable summary includes the disclaimer, profile answers, official links, helplines, and `[x]` marks without any `Aadhaar number:`/identifier fields.
- If a richer bespoke PDF layout is required later, it must be evaluated against the bundle budget and added as an explicit ADR; for now browser print and `.txt` are the complete export surface.

## ADR-018: Browser-first voice adapters and guided voice flow

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** Voice-first access is essential for citizens with low literacy, but browser speech support varies widely: `speechSynthesis` and `SpeechRecognition` may be missing, voices for `hi-IN`/`ta-IN` may not be installed, microphone permission may be denied, and browser recognition can depend on network connectivity. The optional backend already exposes `/api/v1/voice/tts` and `/api/v1/voice/asr` (ADR-009), but the default must work offline without sending audio anywhere.

**Decision.** `src/services/voice.ts` is a browser-first adapter layer with typed outcomes and no thrown UI errors. TTS uses `window.speechSynthesis` and `SpeechSynthesisUtterance`, selects an exact `hi-IN`/`ta-IN`/`en-IN` voice when present and otherwise a same-language prefix voice, cancels any prior utterance, tracks speaking state for subscribers, and exposes `speak(text, lang)` and `stopSpeaking()`. Only when `VITE_VOICE_BACKEND=bhashini` is set does it first try `POST /api/v1/voice/tts`, play returned base64 audio, and fall back to browser speech if the response is degraded, empty, or fails; the ASR hook `transcribeAudioWithBackend()` similarly calls `/api/v1/voice/asr` only in that opt-in mode and returns `null` on any failure. Browser ASR uses `SpeechRecognition`/`webkitSpeechRecognition` in one-shot mode with `interimResults: false` and `lang` from the language registry's `web_speech_code`; it returns typed errors (`unsupported`, `offline`, `not-allowed`, `no-speech`, `aborted`, `network`, `unknown`), and short-circuits to `offline` when `navigator.onLine` is false. `voiceLexicon.ts` and `matchSpokenAnswer()` map English and Hindi transcripts to booleans, states, enum options, numbers (including Devanagari digits), and district names, while `parseVoiceCommand()` recognises `next`/`आगे`, `back`/`पीछे`, `skip`/`छोड़ें`, `results`/`परिणाम`, `checklist`/`दस्तावेज़`, `read`/`पढ़ें`, and `stop`/`रुको`. The top bar always exposes Read Aloud/Stop backed by `getReadableText()` from the active `<main>` region; `/intake` adds a floating 56px+ microphone with a listening pulse and assertive live transcript status; `/voice` provides oversized icon controls (Listen, Speak, Next, Skip, Results), auto-reads the question and choices, repeats the heard answer before advancing, and is linked from onboarding as "Start by Voice". Unsupported/offline/denied cases show localized non-blocking messages.

**Consequences.**

- With zero configuration, voice is entirely browser-side: transcripts are matched locally and never uploaded, TTS uses installed browser voices, and unsupported browsers remain fully usable via text fallback. Browser speech recognition may itself use the browser vendor's online service and is blocked when the browser reports offline; TTS availability offline depends on installed voices.
- BHASHINI mode is opt-in through `VITE_VOICE_BACKEND=bhashini` and still degrades silently to the deterministic/browser path; no cloud account or paid key becomes mandatory.
- English and Hindi command/answer vocabularies are covered by tests; adding a language means extending `voiceLexicon.ts` and adding test vectors rather than changing UI code.
- The voice service exposes hooks and typed errors so a future push-to-talk audio capture path can use the ASR backend without rewriting the UI.

## ADR-019: Zero-PII checklist, print, and WhatsApp/SMS/QR sharing

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** A citizen may want to share a scheme list with family or a CSC operator, but the profile answers used to compute eligibility (age, income, caste category, district, etc.) and any identifier must not leave the device through share text or a QR code. The share summary also needs to work offline and without a third-party QR image service.

**Decision.** `src/services/checklist.ts` aggregates `required_documents` only from schemes whose browser evaluation status is `ELIGIBLE` or `LIKELY`, deduplicating by document ID, keeping every requiring scheme title, and marking a document mandatory if any requiring scheme marks it mandatory. Ticks live in Dexie `checklistState` through `useChecklist`; the page shows a live "X of Y documents ready (Z%)" heading, an accessible progress bar, and an empty state linking to `/intake` when no schemes match. Sharing uses `src/services/share.ts`: `buildShareSummary()` emits only a heading, matched scheme titles with their official `.gov.in` URLs and helplines, documents still to collect (with mandatory/optional label), and the non-affiliation disclaimer. It never reads profile fields, income, caste, age, district, or identifiers. `ShareSheet` is available on `/results` and `/checklist`; it builds `https://wa.me/?text=...` and `sms:?body=...` with `encodeURIComponent`, copies the same text via the Clipboard API with status feedback, and renders an inline SVG QR code offline from the bundled `qrcode` package (`QRCode.toString(summary, { type: "svg", ... })`) with the SVG injected only from that local renderer. Print/text exports include only the allow-listed non-PII profile attributes shown in ADR-017; the share summary deliberately omits even those.

**Consequences.**

- Tests assert that the share summary and both chat URLs contain matched scheme names, official links, and the disclaimer, and do not contain income, district, category, age, or profile field labels; the QR is an inline SVG generated offline.
- Anyone who receives the shared text or scans the QR sees public scheme details and the documents still needed, never the user's eligibility answers. The QR encodes the full summary text, so the recipient does not need network access to the app to read it.
- Share text length is bounded by scheme/document copy and may be long for many schemes; SMS/WhatsApp clients and OS link handlers may truncate or split very long `wa.me`/`sms:` URIs, which is outside the app's control.
- `qrcode` adds to the main bundle; it is small and offline-capable, and the build reports gzip sizes in PROGRESS so a future replacement must justify itself against that budget.

## ADR-020: Family Mode and conflict-aware household benefit aggregation

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** A household often contains several people who qualify for different schemes, and a volunteer or family member needs one combined view without losing per-person detail. Two failure modes must be avoided: storing identifying details about relatives, and adding up benefit estimates for mutually exclusive schemes that one person cannot receive together.

**Decision.** `src/lib/family.ts` models each member as `{ id, label, relationship, profile }` where `label` is a short household role checked against the PII patterns, `relationship` is one of `self | spouse | parent | child | other`, and `profile` is validated by the same non-PII allow-list as the primary citizen. A fixed `self` member with id `"self"` is always kept in sync with the primary `state.profile`; up to eight unique members are allowed. New members may optionally copy only shared household fields (`state`, `district`, `area_type`, `ration_card_type`, `annual_income_range`, `family_size`). `familyMembers` and `activeMemberId` are persisted as additional AES-GCM encrypted rows in Dexie `encryptedState` (alongside `profile` and `preferences`, plus the derived `lastEvaluationSnapshot`, for five rows total), so Phase 4 databases load with the `self`-only default and migrate in place. `AppContext.profile` resolves to the active member's profile so existing intake, results, and scheme pages edit the selected person, while `ActiveMemberPill` shows the active member on `/intake` and `/results` when more than one member exists. `FamilyPage` evaluates every member offline with `evaluateAll()`. `memberBenefitTotal()` treats active (`ELIGIBLE` or `LIKELY`) results as graph nodes, adds edges from `mutually_exclusive_conflicts` and the scheme's `mutually_exclusive_with`, and lets each connected component contribute its largest non-null `estimated_annual_benefit_inr` exactly once. The household total is the sum of those per-member totals; the same scheme may be counted for two different members because each person may qualify separately.

**Consequences.**

- A household cannot double-count conflicting pension or scholarship schemes for one member, while genuinely separate benefits for a spouse, parent, or child remain additive. Unknown or not-eligible schemes are not included.
- Per-member results remain expandable on `/family` so the combined total is always explainable from deterministic rules-engine output; the engine's source of truth is unchanged.
- Family data stays encrypted at rest and in the same five-row Dexie shape as the primary profile. `clearAllData()` and `clearPersistedAppState()` reset family state and wipe the rows.
- Member labels are limited to 40 sanitised characters and are never treated as Aadhaar, PAN, phone, or bank fields; there is no card or icon per member beyond a role label.

## ADR-021: Non-mutating What-If Simulator

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** Citizens and volunteers need to see how a change in age, income, land holding, ration card, bank account, or DBT status affects eligibility, without risking accidental edits to saved answers or sending hypothetical profiles to a server.

**Decision.** `WhatIfSimulator` lives on `/results` as a collapsible panel. Opening it evaluates a cloned draft of the active member's profile against the bundled scheme snapshot using the same synchronous `evaluateProfile()` / `evaluateAll()` path; typing into the labelled controls (`age`, `annual_income_inr`, `annual_income_range`, `land_holding_hectares`, `ration_card_type`, `has_bank_account`, `is_dbt_enabled`) updates only the local draft. `src/lib/whatIf.ts` compares baseline and simulated summaries into improved changes (newly eligible or upgraded status), worsened changes (no longer eligible or downgraded), and the net change in `total_estimated_annual_benefit_inr`. "Reset to actual answers" replaces the draft with a fresh clone of the saved profile. Only "Apply to my profile" calls `replaceProfile(draft)` for the active member. The simulator never calls the API and never reads or writes Dexie directly.

**Consequences.**

- Saved answers are byte-for-byte unchanged while simulating; tests assert saved age remains the original value before Apply.
- Applying to a non-Self member updates that member's encrypted profile through the same `withUpdatedActiveProfile` path as `/intake`, keeping `self` and `activeMemberId` consistent.
- The panel has no date picker or chart dependency and respects font scale, low-literacy, and low-bandwidth CSS modes; the Delta Summary is a `role="status"` live region readable by screen readers and the top-bar Read Aloud control.

## ADR-022: Offline-first Nearby Help directory with bundled fallback

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** The help centers exposed by `GET /api/v1/help-centers` come from the backend seed, but the PWA must work offline and with zero configuration. The seeded records are mostly flagged `needs_verification`, and the app must not invent local phone numbers or embed a map SDK.

**Decision.** `scripts/sync-schemes.mjs` mirrors the seven UP records from `apps/api/app/db/seed.py` into `src/generated/help-centers.json` at build time, using the same `quote_plus` Google Maps search URLs and the same `needs_verification` flags. `src/services/help.ts` validates sanitised records and filters by `state`, `district`, and `center_type` (`csc | panchayat | block_office | district_welfare | helpline`). `HelpPage` requests `GET /api/v1/help-centers` through the existing 4-second-timeout API client only when `navigator.onLine` is true; on offline, timeout, invalid payload, or network failure it silently uses the bundled directory and shows an "Offline directory" badge. Cards display the name, type badge, district/address, optional services note, a `needs_verification` warning when flagged, a `tel:` call button when a helpline exists, and an "Open in Maps" link with `target="_blank" rel="noopener noreferrer"`. The same page carries Scam & Safety Guidance with official `.gov.in`/`.nic.in` advice, free-application and OTP warnings, `tel:1930`, `https://cybercrime.gov.in/`, and `tel:1076`, and links from `/results`. "My Submitted Reports" reads the local Dexie `feedbackQueue` and shows `pending`/`synced`/`failed` status with "Sync Now" when online.

**Consequences.**

- With only the seeded records, the bundled directory contains two helplines and five district welfare offices; type filters for `csc`, `panchayat`, and `block_office` legitimately return the empty state until the API or seed supplies those records. No map SDK or iframe is bundled.
- Help-center data is public, non-PII seed content, so bundling it in the service-worker precache adds no privacy exposure; the payload stays small (seven records).
- The directory and safety guidance are immediately readable offline, and the top-bar Read Aloud picks up the page's main text without extra wiring.

## ADR-023: RFC 5545 `.ics` export and strictly opt-in browser notifications

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** Deadline reminders must survive offline, never leak identifying information, and work on browsers that do not support notifications or deny permission. A notification permission prompt at page load is intrusive and often denied permanently.

**Decision.** Reminders are non-PII records in Dexie table `reminders` (`id`, `schemeSlug`, `schemeTitle`, `dueDate`, `note`, `enabled`, `lastNotifiedAt`, `createdAt`); `src/services/reminders.ts` validates dates as local `YYYY-MM-DD`, caps text lengths, and rejects notes containing PII patterns. `/schemes/:slug` links to `/reminders?scheme=<slug>&title=<localized title>` prefilled. The reminders page supports create, mark done (`enabled: false`), delete, and "Download Calendar (.ics)". `buildReminderIcs()` is a pure function that emits a single all-day `VEVENT` with CRLF line endings, RFC 5545 text escaping, 75-octet line folding, `UID`, `DTSTAMP`, `DTSTART;VALUE=DATE`, and `DTEND;VALUE=DATE` so any native calendar can import it offline. In-app Due Soon logic treats enabled reminders due today, overdue, or within the next three local days as due; `DueSoonBanner` is always shown with `role="status"` and `aria-live="polite"`. Browser notifications are requested only from the explicit "Enable Browser Notifications" button; `ReminderNotifier` calls `new Notification(...)` only when `Notification.permission === "granted"` and `lastNotifiedAt` is not today's local date, then records the timestamp. Unsupported or denied browsers show non-blocking status text and keep the in-app banner. In Assisted Mode all reminder operations stay in React memory and never touch the Dexie table.

**Consequences.**

- No permission prompt is triggered by page load, boot, or creating a reminder; tests assert `Notification.requestPermission` is untouched until the button is clicked and that denied/unsupported states produce no errors.
- Native notifications fire only while the app is open in a browser that already granted permission; offline calendar import through the `.ics` file is the durable scheduling path and does not require a server or push subscription.
- Reminder data is public scheme metadata plus a note; the note is checked for 12-digit/PAN/phone patterns before saving, and `clearAllData()` wipes the `reminders` table along with the rest of Dexie.
- The `.ics` download uses the existing cross-platform `downloadTextFile()` helper, so no date-picker or calendar library is added.

## ADR-024: Zero-persistence Assisted CSC Mode

- **Status:** Accepted
- **Date:** 2026-12-30

**Context.** Volunteers and Common Service Centre operators may help several citizens on one shared device. Opening the normal app risks leaving one citizen's profile, family members, evaluation snapshot, or reminders for the next person, even in encrypted IndexedDB.

**Decision.** `AppState` gains `assistedMode: boolean` exposed by `AppContext`. The toggle appears on `/` onboarding and in the top-bar controls with an accessible pressed state. When enabled, `setAssistedMode(true)` clears the in-memory profile, family members, active member, and reminders, then calls `clearPersistedAppState()` so any previously saved rows are removed; while `assistedMode` is true the persistence effects and `persistAppState()` / Dexie reminder paths are skipped entirely, so all citizen, family, evaluation, and reminder data lives only in React state. `/reminders` shows a notice that reminders are in memory only and will be cleared for the next citizen. A persistent `AssistedBanner` with the text "Assisted Mode Active — No citizen data is saved on this device" offers "Next Citizen (Reset)", which calls `instantResetCitizen()`: it wipes profile, family, and reminder state, keeps `language`, `fontScale`, `lowLiteracyMode`, `lowBandwidthMode`, and `assistedMode: true`, and navigates to `/intake`. Boot migration discards legacy localStorage snapshots marked Assisted without writing to Dexie. Turning Assisted Mode off resumes normal encrypted persistence for the now-clean state.

**Consequences.**

- Tests spy on Dexie write methods and assert zero calls for profile, preferences, family, active member, evaluation snapshot, reminders, and checklist while Assisted Mode is active; Dexie counts and `localStorage` remain empty after adding an answer and a reminder, and one-tap reset clears the in-memory reminder and due-soon UI.
- A volunteer can enter Assisted Mode at any time; this deliberately wipes any previously saved local data on that browser so no prior citizen record remains. There is no cross-tab synchronization or recovery of cleared data.
- Closing or reloading the tab in Assisted Mode loses the current citizen's unsaved answers by design; the volunteer can still hand over the screen mid-session and use "Next Citizen (Reset)" between citizens.
- Assisted Mode does not disable non-PII public caching (schemes, languages, help centers) in the Workbox service worker, which contains no citizen data.
