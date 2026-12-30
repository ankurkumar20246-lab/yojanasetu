# Progress tracker

**Current phase:** Phase 5 complete
**Next phase:** Phase 6, not started
**Last updated:** 2026-12-30

Only Phases 0, 1, 2, 3, 4, and 5 are approved by this document. Scopes for Phases 6-7 are planning outlines; each phase must be confirmed at its boundary, and sessions stop at the end of the current phase for review.

> **Phase 5 re-plan note (2026-12-30):** At the Phase 4 boundary, Phase 5 was re-planned to deliver Family Mode, the What-If Simulator, the offline Nearby Help directory with scam safety and report status, opt-in local reminders, and zero-persistence Assisted CSC Mode. The earlier planning outline (additional Scheduled Language bundles and RTL locale verification) was not implemented in this phase and remains deferred; the superseded entry criteria are retained below for history.

## Phase tracker

| Phase | Scope | Status | Exit gate |
| --- | --- | --- | --- |
| **0** | Foundation and canonical contracts | **Complete** | Monorepo scaffold; Draft 2020-12 schemas; language registry; fixtures; 5/5 contract tests passing; architecture, ADR, privacy, risk, and progress docs; single Phase 0 commit |
| **1** | Deterministic rules core | **Complete** | Tri-state zero-coercion spec pinned in ADR-007; Python and TypeScript evaluators agree on every seeded `(scheme, test_case)` pair in `en` and `hi`; five validated Central/UP YAML seeds with 35 QA cases; Python, TypeScript, parity, and build gates green |
| **2** | Backend API, persistence, and adapters | **Complete** | FastAPI `/api/v1` catalog, evaluation, intake, explain, voice, feedback, help-center, and analytics endpoints; SQLAlchemy 2.0 SQLite/PostgreSQL models with Alembic `0001_initial`; idempotent UP help-center seed; mock-first BHASHINI/LLM adapters with clean deterministic fallbacks; zero-PII persistence, security headers, and rate limiter; integration tests, OpenAPI export, and lint gates green |
| **3** | React frontend, 23-language i18n, conversational intake, offline results, scheme detail, and accessibility tests | **Complete** | Mobile-first React + TypeScript app with build-time scheme snapshot; 23 selectable languages with lazy `en`/`hi`/`ta` bundles, English fallback, and RTL direction; one-question-at-a-time non-PII intake; deterministic browser evaluation (`evaluateAll`) with grouped results, reasons, missing-field chips, conflict and safety notices; scheme detail with application helper and offline-queued feedback; one-tap deletion; Vitest + axe tests green (30 tests, zero critical/serious violations) |
| **4** | Voice, offline PWA persistence, and action plan | **Complete** | Workbox service worker (`dist/sw.js`) and installable manifest with valid 192/512/maskable icons; encrypted Dexie IndexedDB storage with AES-GCM, one-way legacy migration, and one-tap wipe; browser-first voice TTS/ASR with EN/HI commands, guided `/voice` flow, top-bar read-aloud, intake microphone, and opt-in BHASHINI fallback; deduplicated document checklist persisted in Dexie; print CSS + `.txt` export + zero-PII WhatsApp/SMS/copy/SVG-QR share; Vitest + axe tests green (65 tests, 8 files, zero critical/serious violations on six pages); Phase 5 entry criteria recorded below |
| **5** | Family Mode, What-If Simulator, offline Nearby Help, local reminders, and Assisted CSC Mode | **Complete** | Up to 8 non-PII household members with deterministic per-member evaluation and conflict-aware combined benefit summary; non-mutating What-If Simulator on `/results`; offline-first `/help` directory with bundled fallback, scam guidance, and queued report status; Dexie `reminders` with opt-in browser notifications and RFC 5545 `.ics`; zero-persistence Assisted Mode with one-tap Next Citizen reset; Vitest + axe tests green (82 tests, 12 files, zero critical/serious violations on ten surfaces); Phase 6 entry criteria recorded below |
| **6** | Admin portal, change monitor, optional RAG Q&A, and extra scheme seeds | Not started | Deferred until explicitly approved; entry criteria recorded below |
| **7** | Containers, CI, Playwright end-to-end tests, and release hardening | Not started | Docker/Compose, CI workflows, Playwright, and release sign-off remain out of scope until Phase 7 is approved |

## Phase 0 completion evidence

- **Verification command:** `pytest packages/rules-schema/tests/test_schemas.py`
- **Result:** `5 passed` (Python 3.14.3, `jsonschema` 4.26.0, `pytest` 9.2.0 on Windows 11)
- **Coverage:** all three schemas valid Draft 2020-12; sample profile valid; all profile fields optional and nullable; Aadhaar, bank account, PAN, and phone keys rejected; sample scheme valid and marked `needs_verification: true` with five QA cases; language registry has 23 unique valid entries (English plus 22 Scheduled Languages) with correct tiers and right-to-left flags.
- **Commit:** `chore(phase-0): scaffold YojanaSetu monorepo, schemas, language registry, and docs` (`3562303c8a1b1cc043ad865bc1998165c229949a`).
- **Phase 0 files:** `.editorconfig`, `.env.example`, `.gitignore`, `README.md`, `package.json`, `apps/api/pyproject.toml`, `apps/api/README.md`, `apps/web/package.json`, `apps/web/README.md`, `packages/rules-schema/{profile,scheme,evaluation-result}.schema.json`, `packages/rules-schema/languages.json`, `packages/rules-schema/fixtures/{sample-profile,sample-scheme}.json`, `packages/rules-schema/tests/test_schemas.py`, `packages/rules-schema/README.md`, `packages/rules-engine-ts/{package.json,README.md}`, `schemes/central/README.md`, `schemes/up/README.md`, `infra/README.md`, and the five files under `docs/`.

## Phase 1 completion evidence

- **Specification:** ADR-007 in `docs/DECISIONS.md` pins the tri-state zero-coercion operator subset, `MISSING` handling, strong Kleene `and`/`or`/`!`, type-strict equality, status precedence, half-up confidence rounding, Hindi reasons with English fallback, sorted unique `missing_fields`, symmetric conflict flags, and conflict-aware benefit totals. `needs_verification` is copied metadata and never changes status.
- **Python engine:** `apps/api/app/rules_engine/{loader,json_logic,evaluator,metrics,cli}.py`. `json_logic.py` pins the tri-state zero-coercion expression semantics; `loader.py` parses all `schemes/**/*.y(a)ml`, validates each record against `scheme.schema.json`, validates every embedded profile against `profile.schema.json`, and reports 150/180-day freshness. CLI supports `--validate`, `--accuracy-report`, and the test-only `--parity-dump`.
- **TypeScript engine:** `packages/rules-engine-ts/src/{types,json_logic,evaluator,index}.ts` mirrors the Python split and operator/status semantics, built to `dist/` with TypeScript strict mode; tested with Vitest and `yaml`.
- **Seed records:** `schemes/central/pm-kisan.yaml`, `schemes/central/pm-jay.yaml`, `schemes/up/up-vriddhavastha-pension.yaml`, `schemes/up/up-kanya-sumangala.yaml`, and `schemes/up/up-post-matric-scholarship.yaml`. Each has localized English and Hindi copy, JSON Logic rules and equivalent atomic clauses, required documents, online and offline steps, citations, safety note, `needs_verification: true`, and 7 embedded non-PII QA cases (35 total).
- **Draft-data caveat:** all five records are seeded as drafts for human verification. Several use conservative non-PII proxies for facts that require category-specific, area-specific, or official-list checks; these are called out in each record's `who_is_it_for` and must be resolved before `needs_verification` becomes `false`.

### Verification results

| Command | Result |
| --- | --- |
| `pytest apps/api/tests/test_rules_engine.py packages/rules-schema/tests/test_schemas.py` | `16 passed` (11 Phase 1 + 5 Phase 0) |
| `npm run typecheck` in `packages/rules-engine-ts` | Passed (source and test configs) |
| `npm test` in `packages/rules-engine-ts` | `47 passed` across 2 files, including Python/TypeScript parity |
| `npm run build` in `packages/rules-engine-ts` | Passed; emitted `dist/` (ignored build output) |
| `python -m app.rules_engine.cli --validate` (from `apps/api` or with `PYTHONPATH=apps/api`) | 5 schemes, 35 embedded profiles valid; all records within 180 days |
| `python -m app.rules_engine.cli --accuracy-report` | 35/35 status and exact matches, 100.00% |
| Cross-language parity | 35 cases x 2 languages (`en`, `hi`) = 70 exact full-object matches |

### Accuracy metrics (seeded QA corpus)

| Status | Precision | Recall | Support | Predicted |
| --- | ---: | ---: | ---: | ---: |
| `ELIGIBLE` | 100.00% | 100.00% | 10 | 10 |
| `LIKELY` | 100.00% | 100.00% | 5 | 5 |
| `NEED_MORE_INFO` | 100.00% | 100.00% | 8 | 8 |
| `NOT_ELIGIBLE` | 100.00% | 100.00% | 12 | 12 |

Overall status accuracy: 35/35 (100.00%). Overall exact-match accuracy (status plus expected missing fields where provided): 35/35 (100.00%). These figures describe agreement with the embedded draft QA cases, not real-world eligibility accuracy.

### Scope guard

- No FastAPI endpoints, Pydantic request/response models, database models, or React/PWA UI were added.
- No language-model or external provider calls exist in the rules engine.
- No real citizen data is processed; every embedded profile passes `profile.schema.json` and contains no Aadhaar, PAN, phone, or bank account numbers.
- `npm install` added only lightweight workspace dev dependencies (`typescript`, `vitest`, `yaml`, `@types/node`) and a root `package-lock.json`.

### Files created or modified in Phase 1

```text
README.md
package-lock.json
apps/api/README.md
apps/api/app/__init__.py
apps/api/app/rules_engine/__init__.py
apps/api/app/rules_engine/loader.py
apps/api/app/rules_engine/json_logic.py
apps/api/app/rules_engine/evaluator.py
apps/api/app/rules_engine/metrics.py
apps/api/app/rules_engine/cli.py
apps/api/tests/test_rules_engine.py
packages/rules-engine-ts/README.md
packages/rules-engine-ts/package.json
packages/rules-engine-ts/tsconfig.json
packages/rules-engine-ts/tsconfig.test.json
packages/rules-engine-ts/vitest.config.ts
packages/rules-engine-ts/src/types.ts
packages/rules-engine-ts/src/json_logic.ts
packages/rules-engine-ts/src/evaluator.ts
packages/rules-engine-ts/src/index.ts
packages/rules-engine-ts/tests/fixtures.ts
packages/rules-engine-ts/tests/evaluator.test.ts
packages/rules-engine-ts/tests/parity.test.ts
packages/rules-schema/evaluation-result.schema.json
packages/rules-schema/scheme.schema.json
packages/rules-schema/fixtures/sample-scheme.json
packages/rules-schema/README.md
schemes/central/README.md
schemes/central/pm-kisan.yaml
schemes/central/pm-jay.yaml
schemes/up/README.md
schemes/up/up-vriddhavastha-pension.yaml
schemes/up/up-kanya-sumangala.yaml
schemes/up/up-post-matric-scholarship.yaml
docs/ARCHITECTURE.md
docs/DECISIONS.md
docs/PROGRESS.md
docs/RISKS.md
```

## Phase 2 completion evidence

- **Scope:** FastAPI backend, SQLAlchemy 2.0 persistence (SQLite default, PostgreSQL opt-in), Alembic migrations, mock-first BHASHINI and LLM adapters, privacy-preserving aggregate metrics, zero-PII feedback and help-center storage, middleware, integration tests, OpenAPI export, and documentation. ADR-008 through ADR-011 record the Phase 2 decisions.
- **Application:** `apps/api/app/main.py` exposes `create_app(settings, schemes, bhashini_adapter, llm_adapter)` with typed `AppContext` state, lifespan engine disposal, sanitized 422 validation errors (rejected values are never echoed), optional Sentry initialization only when `SENTRY_DSN` is set and `sentry_sdk` is installed, and CORS -> security headers -> rate limit -> routes middleware ordering.
- **Endpoints under `/api/v1` (13 operations):** `GET /health`, `GET /languages`, `GET /schemes`, `GET /schemes/{slug}`, `POST /evaluate`, `POST /intake/extract`, `POST /explain`, `POST /voice/asr`, `POST /voice/tts`, `POST /voice/translate`, `POST /feedback`, `GET /help-centers`, and `GET /analytics/summary`. The exported contract is `docs/openapi.json`.
- **Persistence (`apps/api/app/db/`, `apps/api/alembic/`):** synchronous SQLAlchemy 2.0 models for `feedback_reports`, `help_centers`, and `aggregate_metrics` with zero PII columns; Alembic revision `0001_initial` creates all three tables and supports downgrade/upgrade; `initialize_database` and the idempotent `seed_help_centers` cover local startup. The seed inserts seven UP entries: the official CM Helpline 1076, a flagged Social Welfare helpline placeholder, and flagged district welfare offices for Lucknow, Varanasi, Prayagraj, Kanpur Nagar, and Gorakhpur using maps search URLs and no invented local phone numbers or addresses.
- **Adapters (`apps/api/app/adapters/`):** `BhashiniAdapter` (`asr`, `translate`, `tts`, `transliterate`) with deterministic `MockBhashiniAdapter` (tagged mock text and a valid silent WAV) and `HttpBhashiniAdapter`; `LLMAdapter` (`extract_profile_fields`, `explain_result`) with deterministic EN/HI `MockLLMAdapter` and `OpenAICompatibleLLMAdapter`. The HTTP LLM adapter retries once on invalid JSON or schema/PII violations, then degrades to `degraded=True` with a localized follow-up question; explanations never invent facts outside deterministic reasons. Eligibility is computed only by `apps/api/app/rules_engine/`.
- **Services and routes:** `app/services/{catalog,intake,intake_questions,analytics,privacy,languages}.py`; routers in `app/routers/{catalog,eligibility,voice,community}.py`; strict Pydantic v2 schemas in `app/schemas.py` mirroring `packages/rules-schema/`; sliding-window rate limiter and security headers in `app/middleware.py`; optional `app/config.py` settings with local-first defaults.
- **Frontend/PWA boundary:** no React frontend, Dexie storage, or service worker was added; `apps/web` remains the Phase 0 placeholder. No Docker or CI files were added to `infra/`.

### Verification results

| Command | Result |
| --- | --- |
| `python -m pytest` (repository root) | `69 passed` (53 Phase 2 + 11 Phase 1 + 5 Phase 0), zero warnings |
| `ruff check apps/api` | `All checks passed!` |
| `python apps/api/scripts/export_openapi.py` | Wrote `docs/openapi.json` with all `/api/v1` endpoints |
| Alembic upgrade/downgrade/upgrade on temp SQLite | Covered by `test_alembic_upgrade_head_creates_all_three_tables_on_sqlite` |
| Seed idempotency and official-helpline constraints | Covered by `test_seed_help_centers_is_idempotent_and_never_invents_local_contacts` |

Phase 2 tests live in `apps/api/tests/conftest.py`, `test_api_core.py` (19 tests), `test_api_adapters.py` (20 tests), and `test_api_persistence_and_security.py` (14 tests). Every test runs against an isolated temporary SQLite database with `MOCK_MODE=true`; no test touches a repository database file or the network.

### Files created or modified in Phase 2

```text
.env.example
pytest.ini
apps/api/pyproject.toml
apps/api/README.md
apps/api/alembic.ini
apps/api/alembic/env.py
apps/api/alembic/script.py.mako
apps/api/alembic/versions/0001_initial.py
apps/api/app/config.py
apps/api/app/context.py
apps/api/app/main.py
apps/api/app/middleware.py
apps/api/app/schemas.py
apps/api/app/adapters/__init__.py
apps/api/app/adapters/bhashini.py
apps/api/app/adapters/llm.py
apps/api/app/adapters/llm_base.py
apps/api/app/adapters/mock_llm.py
apps/api/app/db/__init__.py
apps/api/app/db/base.py
apps/api/app/db/models.py
apps/api/app/db/session.py
apps/api/app/db/seed.py
apps/api/app/routers/__init__.py
apps/api/app/routers/catalog.py
apps/api/app/routers/community.py
apps/api/app/routers/eligibility.py
apps/api/app/routers/voice.py
apps/api/app/services/__init__.py
apps/api/app/services/analytics.py
apps/api/app/services/catalog.py
apps/api/app/services/intake.py
apps/api/app/services/intake_questions.py
apps/api/app/services/languages.py
apps/api/app/services/privacy.py
apps/api/app/rules_engine/*.py (lint-only import/StrEnum/cache cleanups)
apps/api/scripts/export_openapi.py
apps/api/tests/conftest.py
apps/api/tests/test_api_core.py
apps/api/tests/test_api_adapters.py
apps/api/tests/test_api_persistence_and_security.py
docs/DECISIONS.md
docs/PROGRESS.md
docs/ARCHITECTURE.md
docs/openapi.json
README.md
```

## Phase 3 completion evidence

- **Scope delivered:** mobile-first React 19 + TypeScript + Vite + Tailwind v4 frontend under `apps/web`, 23-language i18n (English plus all 22 Scheduled Languages selectable in native script), conversational one-question-at-a-time non-PII intake, deterministic browser results via `@yojanasetu/rules-engine`, scheme detail with an application helper and feedback, one-tap data deletion, and automated accessibility/behavior tests. ADR-012 (build-time YAML-to-JSON bundling), ADR-013 (lazy 23-language i18n, English fallback, RTL direction), and ADR-014 (client-side PII guardrail, optional API fallbacks, offline feedback queue) record the design decisions.
- **Routes:** `/` onboarding (language cards with core `en`/`hi`/`ta` first and an expandable "All 22 Indian Languages" grid, privacy and consent card, "Check My Schemes" CTA, easy-read and low-data options); `/intake` (one question per screen, Uttar Pradesh suggested and preselected, conditional land question for farmer/agricultural labourer households, progress "Question X of Y", Back, Skip / I don't know on every question, Jump to Results once 3 fields are answered, optional free-text box with `?focus=<field>` return-to-results mode); `/results` (in-browser `evaluateAll`, summary with eligible/likely counts, estimated annual benefit and conflict warning, scam/safety notice, Eligible / Likely Eligible / Need More Info / Not Eligible groups, cards with confidence, draft tag, passed/failed reasons, missing-field chips to `/intake?focus=<field>`, and detail link); `/schemes/:slug` (benefit, who it is for, live status and reasons with optional offline-safe explanation, documents, online and offline steps, official `.gov.in` link, helpline with conditional `tel:` link, deadlines, `last_verified`, `source_url`, draft disclaimer, read-only application helper with per-field Copy/Copied! feedback, and "Is this wrong?" feedback modal that posts to `/api/v1/feedback` or queues locally when offline).
- **State and privacy:** `AppProvider` persists `language`, `profile`, `lowLiteracyMode`, `lowBandwidthMode`, `fontScale`, and `consentAccepted` to `localStorage` (`yojanasetu:v1`) with an allow-listed profile; "Delete my data" confirms in a modal and clears profile, consent, and the feedback queue; free-text and feedback inputs reject 12+ digit sequences, PAN, and mobile-number patterns before any request. No request is made unless the user submits free text or feedback; `VITE_API_BASE_URL` is optional and every API call has a 4 second timeout and a local fallback.
- **i18n:** `en.json` bundled; `hi.json` and `ta.json` loaded as lazy chunks on selection; `<html lang>` follows the chosen code and `dir="rtl"` is set for `ks`, `sd`, and `ur`; languages without a bundle keep the chosen `lang`/`dir` while showing English with a small notice; all three locale files have 320 identical keys (parity checked).
- **Accessibility:** semantic `header`/`main`/`nav`/`footer` landmarks, skip link, 48px minimum touch targets, visible 3px focus rings, `aria-live` updates, native radio groups labelled by question headings, modal dialog focus trap and Escape close, logical CSS properties only, and flat editorial-stationery tokens from the design law (no gradients, no banned "AI" copy, no external fonts).

### Verification results

| Command | Result |
| --- | --- |
| `npm run sync-data` in `apps/web` | `Synced 5 schemes and 23 languages to src/generated.` |
| `npx tsc --noEmit` in `apps/web` | Passed, exit code 0 |
| `npm test` in `apps/web` | **5 test files passed, 30 tests passed** (Vitest 5.1.2, jsdom 29) |
| `npm run build` in `apps/web` | Passed; `tsc --noEmit && vite build`, 2308 modules transformed |
| `python -m pytest` (repository root) | **69 passed** (unchanged Phase 0-2 regression) |
| `npm test` in `packages/rules-engine-ts` | **2 test files passed, 47 tests passed** (unchanged regression) |

### Frontend test breakdown

| File | Tests | Coverage |
| --- | ---: | --- |
| `src/__tests__/onboarding.test.tsx` | 5 | 23 native-script language choices; Hindi switch translates UI and sets `<html lang="hi">`; Urdu sets `dir="rtl"` with English fallback notice; easy-read, low-data, and text-size toggles; delete-data confirmation clears profile and consent |
| `src/__tests__/intake-and-results.test.tsx` | 3 | Full offline UP farmer walkthrough (UP, age 42, farmer, 1.2 ha, 10 skips, bank + DBT yes) to `pm-kisan` ELIGIBLE with passed reasons, benefit `₹6,000`, no fetch calls; missing-field CTA navigates to `/intake?focus=ration_card_type` and returns to results; 12-digit free-text warning blocks fetch and offline extract shows fallback notice; Back navigation preserves answers |
| `src/__tests__/scheme-detail.test.tsx` | 9 | `last_verified` `<time>`, `source_url` and official `.gov.in` links with `target="_blank" rel="noopener noreferrer"`, draft disclaimer, conditional `tel:` link when a number exists; helper rows read-only with per-field Copy → "Copied!" and clipboard contents; unanswered rows link to focused intake; offline explain fallback; feedback 201 success without queue; offline feedback queued under `yojanasetu:feedback-queue:v1`; PII in feedback blocked; not-found state |
| `src/__tests__/accessibility.test.tsx` | 4 | axe-core 4.14.1 on Onboarding, Intake, Results, and Scheme Detail: **0 critical, 0 serious violations** |
| `src/__tests__/lib.test.ts` | 9 | Scheme snapshot metadata, 23-language registry and RTL flags, English fallback detection, privacy patterns, profile sanitising, INR/answer formatting, helpline extraction, lazy Hindi load and English fallback |

### Production bundle sizes (`apps/web/dist`)

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| `index.html` | 0.62 kB | 0.38 kB |
| `assets/index-BX2PPOsj.css` | 24.18 kB | 5.44 kB |
| `assets/index-BAeMVTe3.js` (app + React + router + i18next + English copy + scheme snapshot) | 449.56 kB | 134.29 kB |
| `assets/hi-DjX-ueyI.js` (lazy Hindi locale) | 26.90 kB | 6.81 kB |
| `assets/ta-Ck5jzhqd.js` (lazy Tamil locale) | 33.76 kB | 6.96 kB |

### Scope guard and deferred to Phase 4

- No Workbox service worker, web app manifest, encrypted Dexie/IndexedDB storage, voice capture or read-aloud, document checklist, or PDF/print export was added in Phase 3. Answers persist in `localStorage` (`yojanasetu:v1`) and the feedback queue in `yojanasetu:feedback-queue:v1`.
- No backend code, API schemas, `docs/openapi.json`, scheme YAML, or rules-engine source was modified. The only changes outside `apps/web` and docs are the root `package-lock.json` and a `prepare` script in `packages/rules-engine-ts/package.json` so the engine builds after `npm install`.
- No environment variables are required: `npm run dev`, `npm test`, and `npm run build` all run with zero configuration.
- Phase 4 scope was re-planned at the Phase 3 boundary: conversational intake, explainability, missing-field prompts, and application steps landed early in Phase 3, while PWA caching, encrypted IndexedDB, voice, checklists, and print/PDF export moved to Phase 4.

### Files created or modified in Phase 3

```text
apps/web/index.html
apps/web/package.json
apps/web/tsconfig.json
apps/web/vite.config.ts
apps/web/README.md
apps/web/scripts/sync-schemes.mjs
apps/web/src/App.tsx
apps/web/src/main.tsx
apps/web/src/styles/globals.css
apps/web/src/types/scheme.ts
apps/web/src/generated/schemes.json
apps/web/src/generated/languages.json
apps/web/src/i18n/index.ts
apps/web/src/i18n/locales/en.json
apps/web/src/i18n/locales/hi.json
apps/web/src/i18n/locales/ta.json
apps/web/src/lib/{clipboard,data,evaluation,format,intakeFlow,privacy,profileFields}.ts
apps/web/src/services/{api,feedbackQueue}.ts
apps/web/src/state/{AppContext.tsx,storage.ts}
apps/web/src/components/{Dialog,FeedbackDialog,Footer,HelperCard,Layout,Reasons,SchemeCard,StatusBadge,TopBar}.tsx
apps/web/src/components/intake/QuestionForm.tsx
apps/web/src/pages/{IntakePage,OnboardingPage,ResultsPage,SchemeDetailPage}.tsx
apps/web/src/test/{setup.ts,utils.tsx}
apps/web/src/__tests__/{accessibility,intake-and-results,onboarding,scheme-detail}.test.tsx
apps/web/src/__tests__/lib.test.ts
packages/rules-engine-ts/package.json
package-lock.json
docs/DECISIONS.md
docs/PROGRESS.md
README.md
```

## Phase 4 completion evidence

- **Scope delivered:** voice-first mode, Workbox offline PWA, encrypted Dexie storage with one-way migration and offline feedback sync, personalised document checklist, print/PDF-via-print CSS and `.txt` export, zero-PII WhatsApp/SMS/copy/SVG-QR share, automated tests, and docs. ADR-015 (Workbox PWA strategy), ADR-016 (AES-GCM Dexie storage, migration, and wipe), ADR-017 (print CSS and text export instead of PDF libraries), ADR-018 (browser-first voice adapters and guided voice flow), and ADR-019 (zero-PII checklist/print/share) record the Phase 4 design decisions.
- **Routes:** existing `/`, `/intake`, `/results`, and `/schemes/:slug` updated, plus `/voice` (oversized icon-led guided flow with Listen, Speak, Next, Skip, Results; auto-reads question and choices; repeats the heard answer before advancing) and `/checklist` (deduplicated document checklist with live progress, Dexie ticks, print summary, `.txt` download, and share sheet). Onboarding links "Start by Voice" to `/voice`; top nav links to `/checklist`; `/results` links to `/checklist`; `/checklist` links back to `/results` and shows an `/intake` empty state.
- **Encrypted storage (`src/storage/`):** Dexie database `yojanasetu` v1 with `meta`, `encryptedState` (`profile`, `preferences`, `lastEvaluationSnapshot`), `checklistState` (`{ docId, checked, updatedAt }`), and `feedbackQueue` (`{ clientReportId, schemeId, issueType, description, language, status, createdAt, syncedAt }`). Web Crypto AES-GCM 256 uses a non-extractable device `CryptoKey` in `meta` with a fresh 96-bit IV per write; if Web Crypto is unavailable, records are stored with `algorithm: "none"`, `mode: "unavailable"`, and a flagged `crypto-status` meta row. Boot migration moves Phase 3 `yojanasetu:v1` state and `yojanasetu:feedback-queue:v1` reports into Dexie (queue rows become camelCase pending records), removes the legacy `localStorage` keys, and records a migration marker. `clearAllData()` wipes all four Dexie tables (including the device key and cache), clears `localStorage` and `sessionStorage`, and resets profile/consent in memory while keeping current language/read-options/text-size preferences.
- **Offline feedback sync:** `services/sync.ts` submits immediately when online, queues in Dexie on offline or network failure, re-throws 422 validation failures instead of queueing, and replays pending reports on boot (when online), on the window `online` event, and from the top bar "Sync now" button. HTTP 200/201/409 mark reports `synced`; 422 marks `failed`; network errors leave the remaining queue `pending`. The top bar shows an online/offline pill, pending report count, "Sync now" when online with pending items, sync status messages, and an optional "Install app" button when `beforeinstallprompt` fires.
- **Voice:** `services/voice.ts` provides browser-first TTS (`speak`/`stopSpeaking`, matching `hi-IN`/`ta-IN`/`en-IN` voices, shared speaking state) and one-shot ASR (`startListening`/`stopListening` via `handle.stop()`, typed errors, offline short-circuit, `SpeechRecognition`/`webkitSpeechRecognition`). Opt-in `VITE_VOICE_BACKEND=bhashini` calls `POST /api/v1/voice/tts` and exports the `POST /api/v1/voice/asr` hook, degrading to browser speech/local paths on failure. English and Hindi navigation commands (`next`, `back`, `skip`, `results`, `checklist`, `read`, `stop`) and answer matching cover booleans, states, enum options, numbers including Devanagari digits, and district names. Persistent top-bar Read Aloud/Stop uses `getReadableText()` from the active `<main>` region; `/intake` has a floating 56px+ microphone with listening pulse and assertive live status; `/voice` implements the guided flow.
- **Checklist, print, and share:** `services/checklist.ts` aggregates and deduplicates `required_documents` across `ELIGIBLE` and `LIKELY` schemes with requiring scheme titles and a mandatory flag (true if any requiring scheme requires it). `ChecklistPage` shows "X of Y documents ready (Z%)" with an accessible progress bar and persists "I already have this" ticks in Dexie. The print stylesheet hides navigation/buttons/modals and shows `.print-summary` with disclaimer, allow-listed profile attributes, matched `.gov.in` links and helplines, and ticked `[x]`/`[ ]` checklist; "Print / Save PDF" calls `window.print()`, and "Download Text Summary (.txt)" downloads `yojanasetu-checklist-YYYY-MM-DD.txt`. `ShareSheet` on `/results` and `/checklist` emits a zero-PII summary (scheme names, official links, helplines, missing documents, disclaimer; no profile answers) with WhatsApp, SMS, clipboard copy, and offline inline SVG QR via `qrcode`.
- **PWA:** `vite-plugin-pwa` v2 with `registerType: "autoUpdate"`; manifest `name`/`short_name` `YojanaSetu`, `start_url: "/"`, `display: "standalone"`, colors `#FAF9F6`, valid PNG icons at `public/icons/icon-192.png`, `icon-512.png`, and `icon-maskable-512.png`; Workbox precaches HTML/JS/CSS/JSON/icons/manifest/lazy locales, uses `navigateFallback: "/index.html"`, `cleanupOutdatedCaches`, `clientsClaim`, and `skipWaiting`; `main.tsx` registers with `registerSW({ immediate: true })`. Build emits `dist/manifest.webmanifest`, `dist/sw.js`, and `dist/workbox-*.js`.
- **i18n and accessibility:** `en.json`, `hi.json`, and `ta.json` each have 430 identical keys (Phase 4 strings merged). Existing semantic landmarks, skip link, logical CSS properties, visible focus rings, 48px touch targets, and RTL direction handling are retained; the intake microphone is at least 56px. Axe-core 4.14.1 runs on six pages (Onboarding, Intake, Results, Scheme Detail, Checklist, Voice) with zero critical/serious violations.
- **Scope guard:** no Phase 5 features were implemented: no Family Mode, What-If Simulator, Nearby Help directory UI, or push/local reminders, and no additional locale bundles beyond `en`/`hi`/`ta`. No backend API, `docs/openapi.json`, scheme YAML, rules-engine source, Docker, or CI files were modified. No `jspdf` or `html2canvas` dependency was added; `VITE_API_BASE_URL` and `VITE_VOICE_BACKEND` remain optional and the app runs with zero environment variables.

### Verification results

| Command | Result |
| --- | --- |
| `npm run sync-data` in `apps/web` | `Synced 5 schemes and 23 languages to src/generated.` |
| `npx tsc --noEmit` in `apps/web` | Passed, exit code 0 |
| `npm test` in `apps/web` | **8 test files passed, 65 tests passed** (Vitest 5.1.2, jsdom 29.1.1); axe-core 4.14.1: **0 critical, 0 serious violations** across 6 pages |
| `npm run build` in `apps/web` | Passed; `tsc --noEmit && vite build`, 2359 modules transformed; PWA plugin generated `dist/sw.js` and `dist/workbox-9c191d2f.js` with **14 precache entries (734.60 KiB)**; `dist/manifest.webmanifest` present; Vite emitted its standard >500 kB chunk-size warning for the main bundle (recorded, not suppressed) |
| `python -m pytest` (repository root) | **69 passed** (52.10s; unchanged Phase 0-2 regression) |
| `npm test` in `packages/rules-engine-ts` | **2 test files passed, 47 tests passed** (unchanged regression) |

### Frontend test breakdown

| File | Tests | Coverage |
| --- | ---: | --- |
| `src/__tests__/storage-and-sync.test.tsx` | 10 | AES-GCM encrypted Dexie write/read with raw-row plaintext absence and non-extractable key; Phase 3 local state/queue migration and legacy key removal; flagged Web Crypto fallback; wipe of all four tables + device key + web storage; offline queueing; 422 re-throw; 200/201/409 synced, 422 failed, network pending then retry; online-pill/pending badge/online-event auto-sync/"Sync now"; `beforeinstallprompt` install button |
| `src/__tests__/voice.test.tsx` | 18 | Speech code mapping; EN + HI navigation commands; spoken-answer matching (booleans, states, options, numbers/Devanagari digits, district); localized spoken prompts; TTS matching voices/cancel/state/unsupported; BHASHINI TTS failure fallback and ASR hook; top-bar Read Aloud/Stop and unsupported notice; SpeechRecognition one-shot language/result/error/offline/unsupported; `/intake` mic answer + command; `/voice` auto-read, confirmation before advancing, skip, results guard, Dexie persistence; onboarding/top-bar links |
| `src/__tests__/checklist-and-share.test.tsx` | 5 | Empty state link to `/intake`; deduplicated checklist aggregation, progress heading/bar, Dexie tick persistence, mandatory/scheme labels, print summary content and `window.print()`, `.txt` download content; zero-PII share summary and WhatsApp/SMS URL encoding; offline inline SVG QR; results/checklist ShareSheet copy + QR interactions and `/results` → `/checklist` link |
| `src/__tests__/accessibility.test.tsx` | 6 | axe-core 4.14.1 on Onboarding, Intake, Results, Scheme Detail, Checklist, and Voice; **0 critical, 0 serious violations** |
| `src/__tests__/onboarding.test.tsx` | 5 | 23 native-script language choices; Hindi switch translates UI and sets `<html lang="hi">` with Dexie preferences; Urdu RTL + English fallback; easy-read/low-data/text-size toggles; delete-data confirmation wipes Dexie tables and localStorage while keeping language |
| `src/__tests__/intake-and-results.test.tsx` | 3 | Offline UP farmer walkthrough to `pm-kisan` ELIGIBLE; missing-field focus round-trip; free-text PII warning/fallback and Back navigation preservation |
| `src/__tests__/scheme-detail.test.tsx` | 9 | `last_verified`/`source_url`/official links, draft disclaimer, conditional `tel:`, helper copy, offline explain fallback, feedback 201, Dexie-queued offline feedback, PII block, not-found state |
| `src/__tests__/lib.test.ts` | 9 | Scheme snapshot metadata, 23-language registry/RTL, English fallback detection, privacy patterns, profile sanitising, INR/answer formatting, helpline extraction, lazy Hindi load and fallback |
| **Total** | **65** | **8 test files** |

### Production bundle sizes (`apps/web/dist`)

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| `index.html` | 0.80 kB | 0.44 kB |
| `manifest.webmanifest` | 0.54 kB | not reported by Vite |
| `assets/index-CZPmd-Bf.css` | 32.22 kB | 6.77 kB |
| `assets/index-CfUaabPZ.js` (app + React + router + i18next + English copy + scheme snapshot + Dexie + qrcode) | 623.48 kB | 189.82 kB |
| `assets/workbox-window.prod.es5-XocebZZQ.js` | 5.64 kB | 2.20 kB |
| `assets/hi-BgG2rl3o.js` (lazy Hindi locale) | 36.63 kB | 8.62 kB |
| `assets/ta-DkMkyE4J.js` (lazy Tamil locale) | 46.06 kB | 8.79 kB |
| `sw.js` (Workbox service worker; 1,699 bytes) | 1.70 kB | not reported by Vite |
| `workbox-9c191d2f.js` (Workbox runtime; 15,112 bytes) | 15.11 kB | not reported by Vite |

Workbox precache manifest: 14 entries, 734.60 KiB total (app shell HTML/CSS/JS, `hi`/`ta` lazy chunks, manifest, and three icons). No PDF/canvas library is present.

### Files created or modified in Phase 4

```text
README.md
docs/DECISIONS.md
docs/PROGRESS.md
apps/web/README.md
apps/web/package.json
apps/web/index.html
apps/web/vite.config.ts
apps/web/public/icons/icon-192.png
apps/web/public/icons/icon-512.png
apps/web/public/icons/icon-maskable-512.png
apps/web/src/main.tsx
apps/web/src/vite-env.d.ts
apps/web/src/App.tsx
apps/web/src/styles/globals.css
apps/web/src/i18n/locales/en.json
apps/web/src/i18n/locales/hi.json
apps/web/src/i18n/locales/ta.json
apps/web/src/lib/download.ts
apps/web/src/lib/profileFields.ts
apps/web/src/services/api.ts
apps/web/src/services/checklist.ts
apps/web/src/services/feedbackQueue.ts
apps/web/src/services/readable.ts
apps/web/src/services/share.ts
apps/web/src/services/sync.ts
apps/web/src/services/voice.ts
apps/web/src/services/voiceLexicon.ts
apps/web/src/state/AppContext.tsx
apps/web/src/state/SyncContext.tsx
apps/web/src/state/storage.ts
apps/web/src/state/useChecklist.ts
apps/web/src/storage/appState.ts
apps/web/src/storage/crypto.ts
apps/web/src/storage/db.ts
apps/web/src/storage/keys.ts
apps/web/src/components/TopBar.tsx
apps/web/src/components/Footer.tsx
apps/web/src/components/FeedbackDialog.tsx
apps/web/src/components/intake/QuestionForm.tsx
apps/web/src/components/share/ShareSheet.tsx
apps/web/src/components/voice/ReadAloudButton.tsx
apps/web/src/components/voice/VoiceMicButton.tsx
apps/web/src/components/voice/voiceErrorKey.ts
apps/web/src/pages/ChecklistPage.tsx
apps/web/src/pages/IntakePage.tsx
apps/web/src/pages/OnboardingPage.tsx
apps/web/src/pages/ResultsPage.tsx
apps/web/src/pages/VoiceFlowPage.tsx
apps/web/src/test/setup.ts
apps/web/src/__tests__/accessibility.test.tsx
apps/web/src/__tests__/checklist-and-share.test.tsx
apps/web/src/__tests__/onboarding.test.tsx
apps/web/src/__tests__/scheme-detail.test.tsx
apps/web/src/__tests__/storage-and-sync.test.tsx
apps/web/src/__tests__/voice.test.tsx
package-lock.json
```

## Phase 5 completion evidence

- **Scope delivered:** Family Mode, the What-If Simulator, the offline-first Nearby Help directory with scam guidance and report status, local deadline reminders with calendar export and opt-in notifications, and zero-persistence Assisted CSC Mode. ADR-020 (household benefit aggregation), ADR-021 (non-mutating What-If Simulator), ADR-022 (offline help-center fallback), ADR-023 (RFC 5545 `.ics` and opt-in notifications), and ADR-024 (zero-persistence Assisted Mode) record the design decisions.
- **Routes and navigation:** added `/family` (Family Mode), `/help` (Nearby Help, Scam & Safety, My Submitted Reports), and `/reminders` (local deadlines). Responsive keyboard-accessible top-bar links and footer links point to all three routes; `/results` adds a link to `/help`; `/schemes/:slug` links "Set deadline reminder" to `/reminders?scheme=<slug>&title=<localized title>`; `/intake` and `/results` show `ActiveMemberPill` when more than one family member exists. Onboarding and the top bar both expose the "Volunteer / CSC Assisted Mode" toggle.
- **Family Mode:** `src/lib/family.ts` validates and sanitises up to 8 non-PII members (`self | spouse | parent | child | other`), keeps the fixed `self` member synced with the primary profile, optionally copies the six shared household fields, and evaluates every member offline with `evaluateAll()`. `FamilyPage` shows a combined Household Summary card with eligible/likely counts and combined estimated annual benefit, plus expandable per-member result cards, add/remove controls, "Make active", and "Edit answers" (sets `activeMemberId` and navigates to `/intake`). `memberBenefitTotal()` de-duplicates mutually exclusive groups per member by largest non-null annual benefit, using `mutually_exclusive_conflicts` and scheme `mutually_exclusive_with`, so no member double-counts conflicting schemes.
- **What-If Simulator:** `src/components/WhatIfSimulator.tsx` is a collapsible panel on `/results` initialised from a cloned copy of the active member profile. It exposes labelled controls for `age`, `annual_income_inr`, `annual_income_range`, `land_holding_hectares`, `ration_card_type`, `has_bank_account`, and `is_dbt_enabled`, re-evaluates live offline with `evaluateAll()`, and shows a `role="status"` Delta Summary with green Newly Eligible/Upgraded, amber/red No Longer Eligible/Downgraded, and the net change in `total_estimated_annual_benefit_inr`. "Reset to actual answers" restores the clone; "Apply to my profile" is the only action that writes to the saved active member profile.
- **Nearby Help and safety:** `scripts/sync-schemes.mjs` emits `src/generated/help-centers.json` mirroring the seven records in `apps/api/app/db/seed.py` with exact `quote_plus` Google Maps search URLs so `/help` works offline. `src/services/help.ts` sanitises bundled records, filters by `state` (default `UP`), `district`, and `center_type` (`csc | panchayat | block_office | district_welfare | helpline`), and tries `GET /api/v1/help-centers` when online before falling back to the bundled directory with an "Offline directory" badge. Cards show name, type badge, district/state/address, optional services note, a `needs_verification` warning when true, a `tel:` Call button, and "Open in Maps" (`target="_blank" rel="noopener noreferrer"`). Scam & Safety Guidance states that official portals end in `.gov.in`/`.nic.in`, applying is free, and OTPs must never be shared or middlemen paid; it links `tel:1930`, `https://cybercrime.gov.in/`, and `tel:1076`. "My Submitted Reports" reads Dexie `feedbackQueue`, shows `pending`/`synced`/`failed` status, and offers "Sync Now" when online.
- **Reminders and notifications:** Dexie schema v2 adds the `reminders` table (`id`, `schemeSlug`, `schemeTitle`, `dueDate`, `note`, `enabled`, `lastNotifiedAt`, `createdAt`) while preserving `meta`, `encryptedState`, `checklistState`, and `feedbackQueue`; existing Phase 4 encrypted rows load and migrate in place to five `encryptedState` rows (`profile`, `preferences`, `familyMembers`, `activeMemberId`, `lastEvaluationSnapshot`). `src/services/reminders.ts` validates local dates, rejects PII patterns in notes, builds a pure RFC 5545 single-event `.ics` calendar with CRLF, escaping, and 75-octet folding, and supports create/mark done/delete. On app load, enabled reminders due today, overdue, or within 3 days always render in the accessible `DueSoonBanner` (`role="status"`, `aria-live="polite"`). `ReminderNotifier` fires `new Notification(...)` only when permission is already `granted` and the reminder was not already notified today; `Notification.requestPermission()` is called only from the explicit "Enable Browser Notifications" button on `/reminders`, and unsupported/denied states degrade without errors.
- **Assisted CSC Mode:** `AppState` and `AppContext` gain `assistedMode`. Enabling it clears in-memory citizen/family/reminder state and wipes previously persisted rows via `clearPersistedAppState()`, while all persistence effects and Dexie reminder writes are skipped so no citizen, profile, family, evaluation, or reminder data reaches Dexie or `localStorage`. `AssistedBanner` displays "Assisted Mode Active — No citizen data is saved on this device" with one-tap "Next Citizen (Reset)"; `instantResetCitizen()` wipes profile, family, and reminders, keeps `language`, `fontScale`, `lowLiteracyMode`, `lowBandwidthMode`, and `assistedMode: true`, and navigates to `/intake`. `/reminders` shows the in-memory clearing notice; boot migration discards legacy Assisted snapshots without Dexie writes. `clearAllData()` wipes the new `reminders` table and resets family/active-member state as well.
- **i18n, accessibility, and Read Aloud:** all Phase 5 strings were added to `en.json`, `hi.json`, and `ta.json`; the three locale files have 565 identical keys. New pages use semantic landmarks, labelled controls, logical CSS properties, visible focus rings, 44px+ touch targets, and honor font scale, low-literacy, and low-bandwidth modes. Top-bar Read Aloud reads the active `<main>` content, including Family, Help, Reminders, and the What-If Delta Summary.
- **Scope guard:** no Phase 6 or Phase 7 work was started: no admin portal, change monitor/Celery jobs, RAG Q&A endpoint, additional scheme YAML, Docker/Compose files, CI workflow, or Playwright suite. No backend code, `docs/openapi.json`, scheme YAML, rules-engine source, or Phase 4/7 dependencies were modified. No chart, map SDK, date-picker, PDF, or canvas dependency was added; `npm run dev`, `npm test`, and `npm run build` still require zero environment variables and run on Windows PowerShell with cross-platform Node scripts.
- **Deferred:** additional Scheduled Language bundles beyond `en`/`hi`/`ta`, localized scheme copy beyond `en`/`hi`, and verified visual RTL layouts remain deferred from the superseded planning outline.

### Verification results

| Command | Result |
| --- | --- |
| `npm run sync-data` in `apps/web` | `Synced 5 schemes, 23 languages, and 7 help centers to src/generated.` |
| `npx tsc --noEmit` in `apps/web` | Passed, exit code 0 |
| `npm test` in `apps/web` | **12 test files passed, 82 tests passed** (Vitest 5.1.2, jsdom 29.1.1); axe-core 4.14.1: **0 critical, 0 serious violations** across ten tested surfaces |
| `npm run build` in `apps/web` | Passed; `tsc --noEmit && vite build`, 2373 modules transformed; PWA plugin generated `dist/sw.js` and `dist/workbox-9c191d2f.js` with **14 precache entries (821.82 KiB)**; `dist/manifest.webmanifest` present; Vite emitted its standard >500 kB chunk-size warning for the main bundle (recorded, not suppressed) |
| `python -m pytest` (repository root) | **69 passed** (unchanged Phase 0-2 regression, 50.85s) |
| `npm test` in `packages/rules-engine-ts` | **2 test files passed, 47 tests passed** (unchanged regression) |

### Frontend test breakdown

| File | Tests | Coverage |
| --- | ---: | --- |
| `src/__tests__/storage-and-sync.test.tsx` | 10 | Existing encrypted storage, migration, sync, and wipe coverage updated for five encrypted rows and `reminders` table wipe |
| `src/__tests__/voice.test.tsx` | 18 | Unchanged Phase 4 voice coverage |
| `src/__tests__/checklist-and-share.test.tsx` | 5 | Unchanged Phase 4 checklist/print/share coverage |
| `src/__tests__/accessibility.test.tsx` | 10 | axe-core 4.14.1 on Onboarding, Intake, Results, Scheme Detail, Checklist, Voice, Family, Help, Reminders, and Results with the What-If Simulator panel open; **0 critical, 0 serious violations** |
| `src/__tests__/onboarding.test.tsx` | 5 | Unchanged Phase 3 onboarding coverage |
| `src/__tests__/intake-and-results.test.tsx` | 3 | Unchanged Phase 3 walkthrough coverage |
| `src/__tests__/scheme-detail.test.tsx` | 9 | Unchanged Phase 3 scheme-detail coverage |
| `src/__tests__/lib.test.ts` | 9 | Unchanged library/privacy coverage |
| `src/__tests__/family-mode.test.tsx` | 3 | Deterministic 42-year-old UP farmer + 65-year-old UP BPL parent household aggregation without double-counting conflicts; combined summary and expandable member cards; add non-Self member with shared fields, encrypted Dexie persistence (raw rows exclude labels/profile values), active-member switch to `/intake`, `clearAllData()` wipes Dexie tables |
| `src/__tests__/what-if.test.tsx` | 1 | 58-year-old UP BPL profile becomes newly eligible for old-age pension at age 62, saved profile remains age 58 until "Apply to my profile", Reset restores actual answers, Apply persists age 62 |
| `src/__tests__/help-and-safety.test.tsx` | 4 | Mocked online `GET /api/v1/help-centers`; offline fallback to seven bundled records with "Offline directory" badge and no fetch; district and `center_type` filters with `tel:` and Maps (`noopener noreferrer`) links; Scam & Safety `tel:1930`/cybercrime portal links and `feedbackQueue` pending/synced statuses |
| `src/__tests__/reminders-and-assisted.test.tsx` | 5 | Prefilled reminder creation persisted in Dexie `reminders`; Due Soon banner for due date within 3 days; RFC 5545 `.ics` structure, CRLF, UID, and description; no automatic permission request, denied permission message, unsupported browser degradation; native notification only when granted and not yet notified today; Assisted Mode exact banner, zero Dexie writes, clear in-memory notice, one-tap Next Citizen reset preserving language/font scale/accessibility modes |
| **Total** | **82** | **12 test files** |

### Production bundle sizes (`apps/web/dist`)

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| `index.html` | 0.80 kB | 0.44 kB |
| `manifest.webmanifest` | 0.54 kB | not reported by Vite |
| `assets/index-CwdsXvVy.css` | 37.28 kB | 7.63 kB |
| `assets/index-C7Q5zxLU.js` (app + React + router + i18next + English copy + scheme snapshot + help directory + Dexie + qrcode) | 678.05 kB | 202.91 kB |
| `assets/workbox-window.prod.es5-XocebZZQ.js` | 5.64 kB | 2.20 kB |
| `assets/hi-DITZ-mHi.js` (lazy Hindi locale) | 49.46 kB | 11.15 kB |
| `assets/ta-BJi93Atx.js` (lazy Tamil locale) | 62.91 kB | 11.49 kB |
| `sw.js` (Workbox service worker; 1,699 bytes) | 1.70 kB | not reported by Vite |
| `workbox-9c191d2f.js` (Workbox runtime; 15,112 bytes) | 15.11 kB | not reported by Vite |

Workbox precache manifest: 14 entries, 821.82 KiB total. Main JS gzip grew by 13.09 kB over Phase 4 (189.82 kB to 202.91 kB) for Family Mode, What-If Simulator, help directory fallback, reminder/Assisted Mode UI, and the 135 new `en`/`hi`/`ta` keys; no chart, map, date-picker, PDF, or canvas library is present.

### Files created or modified in Phase 5

```text
apps/web/scripts/sync-schemes.mjs
apps/web/src/App.tsx
apps/web/src/components/ActiveMemberPill.tsx
apps/web/src/components/AssistedBanner.tsx
apps/web/src/components/DueSoonBanner.tsx
apps/web/src/components/Footer.tsx
apps/web/src/components/Layout.tsx
apps/web/src/components/ReminderNotifier.tsx
apps/web/src/components/TopBar.tsx
apps/web/src/components/WhatIfSimulator.tsx
apps/web/src/generated/help-centers.json
apps/web/src/i18n/locales/en.json
apps/web/src/i18n/locales/hi.json
apps/web/src/i18n/locales/ta.json
apps/web/src/lib/family.ts
apps/web/src/lib/whatIf.ts
apps/web/src/pages/FamilyPage.tsx
apps/web/src/pages/HelpPage.tsx
apps/web/src/pages/IntakePage.tsx
apps/web/src/pages/OnboardingPage.tsx
apps/web/src/pages/RemindersPage.tsx
apps/web/src/pages/ResultsPage.tsx
apps/web/src/pages/SchemeDetailPage.tsx
apps/web/src/services/api.ts
apps/web/src/services/help.ts
apps/web/src/services/reminders.ts
apps/web/src/state/AppContext.tsx
apps/web/src/state/storage.ts
apps/web/src/storage/appState.ts
apps/web/src/storage/db.ts
apps/web/src/styles/globals.css
apps/web/src/types/help.ts
apps/web/src/__tests__/accessibility.test.tsx
apps/web/src/__tests__/family-mode.test.tsx
apps/web/src/__tests__/help-and-safety.test.tsx
apps/web/src/__tests__/reminders-and-assisted.test.tsx
apps/web/src/__tests__/storage-and-sync.test.tsx
apps/web/src/__tests__/what-if.test.tsx
README.md
apps/web/README.md
docs/DECISIONS.md
docs/PROGRESS.md
```

## Phase 3 entry criteria (satisfied; retained for history)

Phase 3 (React frontend and offline PWA foundation) did not begin until every item below was true and recorded in the review thread or issue tracker.

1. **Phase 2 sign-off.** A maintainer has reviewed the Phase 2 endpoints, the zero-PII schema and seed data, the adapter contracts and fallbacks, the OpenAPI export, and the 53 new integration tests, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 2 commit exists, and `python -m pytest`, `ruff check apps/api`, and `python apps/api/scripts/export_openapi.py` pass from a fresh checkout after installing the Python dependencies in `apps/api/pyproject.toml` and running `npm install` at the root.
3. **Phase 3 scope frozen in writing.** The agreed scope is limited to the React frontend and offline PWA under `apps/web`: installable app shell, encrypted Dexie storage, non-PII intake, bundled scheme snapshot, core en/hi/ta interface, local deterministic evaluation, and one-tap deletion. Docker/Compose files, CI workflows, change-monitor jobs, and scheme data edits remain out of scope.
4. **API contract stability.** `docs/openapi.json` and the FastAPI schemas are the contract for any optional API client. Changes to endpoint shapes or the profile, scheme, or evaluation-result schemas require an ADR, a version bump where applicable, regenerated OpenAPI, and updated Python/TypeScript parity tests.
5. **Local-first behavior.** The PWA must evaluate eligibility offline with `@yojanasetu/rules-engine` and the bundled scheme snapshot without calling the API. Any API call for intake extraction, explanations, voice, feedback, or analytics is optional and must degrade to the deterministic local path on failure or when unconfigured.
6. **Privacy and accessibility plan.** The Phase 3 implementation plan names the storage-encryption approach, one-tap deletion tests, CSP/no-third-party-script policy, 44px touch targets, logical CSS properties for RTL, and WCAG 2.2 AA focus and contrast checks.
7. **Phase 3 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 3 in progress with its agreed scope. No Phase 4 task may be merged during Phase 3.

## Phase 4 entry criteria

Phase 4 (voice, offline PWA persistence, and action plan) does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 3 sign-off.** A maintainer has reviewed the `/`, `/intake`, `/results`, and `/schemes/:slug` screens, the 23-language selector and English fallback notices, the PII guardrails on free text and feedback, the 30 frontend tests (including zero critical/serious axe violations on the four pages), the bundle sizes above, and ADR-012 through ADR-014, with no unresolved blocking comment. Phase 3 review notes requesting copy, layout, or contrast changes are folded in before Phase 4 starts.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 3 commit exists, and from a fresh checkout after installing Python dependencies and running `npm install` at the root: `npm test` in `apps/web` reports 30 passed, `npx tsc --noEmit` and `npm run build` in `apps/web` pass, `python -m pytest` at the root reports 69 passed, and `npm test` in `packages/rules-engine-ts` reports 47 passed. `npm run sync-data` reproduces the committed `src/generated/*.json` without diff.
3. **Phase 4 scope frozen in writing.** The agreed scope is limited to: Workbox service worker precaching and an installable web app manifest with a cache-update strategy that never pins a stale scheme snapshot; encrypted Dexie IndexedDB storage with a one-way migration of `yojanasetu:v1` answers and one-tap deletion that also wipes IndexedDB and Cache Storage; voice intake and read-aloud using browser speech APIs with an optional opt-in BHASHINI adapter through the existing `docs/openapi.json` endpoints; document checklists; and print-safe/PDF export of the scheme action plan. Scheme YAML edits, new backend endpoints, Docker, and CI workflows remain out of scope unless separately approved.
4. **Storage and migration plan.** The Phase 4 plan names the IndexedDB encryption approach and key handling, how existing `localStorage` answers and the `yojanasetu:feedback-queue:v1` queue migrate or are cleared, and how "Delete my data" removes every derived copy (IndexedDB, Cache Storage, `localStorage`, in-memory state) with an automated test.
5. **Offline and API contract stability.** `docs/openapi.json` stays the contract for optional `/api/v1/intake/extract`, `/api/v1/explain`, `/api/v1/feedback`, and `/api/v1/voice/*` calls with the existing 4 second timeout and silent deterministic fallback. The feedback queue keeps using `client_report_id` idempotency (ADR-011). `npm run dev`, `npm run build`, and `npm test` still require zero environment variables, and no paid, cloud, or telemetry dependency becomes mandatory.
6. **Privacy, voice consent, and accessibility plan.** The plan specifies the microphone permission flow and on-device-first speech fallback, no audio upload without explicit opt-in, PII checks before any voice transcript or explanation is sent, axe coverage for every new surface or dialog, continued `en`/`hi`/`ta` + English-fallback copy discipline in `src/i18n/locales/*.json`, and a bundle-size budget for service-worker and voice chunks so the main bundle does not regress silently.
7. **Phase 4 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 4 in progress with its agreed scope. No Phase 5 task may be merged during Phase 4.

## Phase 5 entry criteria (superseded by re-plan; retained for history)

The outline below was the original Phase 5 planning scope. At the Phase 4 boundary Phase 5 was re-planned to the Family Mode / What-If / Nearby Help / reminders / Assisted CSC Mode scope recorded in ADR-020 through ADR-024 and the completion evidence above. The multilingual items remain deferred.

Phase 5 (multilingual access and language quality) does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 4 sign-off.** A maintainer has reviewed the `/voice` and `/checklist` screens, the top-bar online/offline sync and read-aloud controls, the install prompt, encrypted Dexie storage and one-way migration, one-tap wipe, offline feedback sync, print/print-CSS and `.txt` exports, zero-PII share sheet, the 65 frontend tests (including zero critical/serious axe violations on six pages), the bundle sizes and PWA artifacts above, and ADR-015 through ADR-019, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 4 commit exists, and from a fresh checkout after installing Python dependencies and running `npm install` at the root: `npm run sync-data` in `apps/web` reproduces `src/generated` without diff, `npx tsc --noEmit` and `npm run build` in `apps/web` pass and emit `dist/manifest.webmanifest` and `dist/sw.js`, `npm test` reports 65 passed across 8 files, `python -m pytest` reports 69 passed, and `npm test` in `packages/rules-engine-ts` reports 47 passed.
3. **Phase 5 scope frozen in writing.** The agreed scope is limited to the remaining Scheduled Languages: locale bundles and review workflow for languages beyond `en`/`hi`/`ta`, localized scheme copy beyond `en`/`hi`, lazy loading for non-core languages, and verified right-to-left layouts for `ks`, `sd`, and `ur`. Family Mode, the What-If Simulator, the Nearby Help directory UI, and push/local reminders remain out of scope unless the product scope and this tracker are explicitly updated in a separate decision.
4. **Translation and review plan.** Each new locale has a named reviewer, a copy-parity gate against `en.json`, an explicit list of untranslated scheme fields, and a rule that machine translation is never marked verified without human review; the `en`/`hi`/`ta` key parity check is extended to every shipped bundle.
5. **RTL, font, and accessibility plan.** Logical CSS properties are audited, local Noto/script font stacks are documented (no third-party font downloads), native-reader visual RTL verification is planned for `ks`/`sd`/`ur`, and axe coverage is extended to every new surface or dialog.
6. **Local-first and contract stability.** `npm run dev`, `npm run build`, and `npm test` still require zero environment variables; no mandatory cloud account, paid API, or telemetry is introduced; English fallback stays visible where a locale or scheme translation is missing; optional API calls remain governed by `docs/openapi.json` and the existing silent local fallbacks.
7. **Phase 5 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 5 in progress with its agreed scope. No Phase 5 task may be merged during Phase 4, and no Phase 6 task may be merged during Phase 5.

## Phase 6 entry criteria

Phase 6 (admin portal, change monitor, optional RAG Q&A, and extra scheme seeds) does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 5 sign-off.** A maintainer has reviewed `/family`, `/help`, `/reminders`, the What-If Simulator on `/results`, the Assisted Mode toggle/banner and one-tap reset, the updated encrypted Dexie schema and wipe behavior, the 82 frontend tests (including zero critical/serious axe violations on ten surfaces), the bundle sizes and PWA artifacts above, and ADR-020 through ADR-024, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 5 commit exists, and from a fresh checkout after installing Python dependencies and running `npm install` at the root: `npm run sync-data` in `apps/web` reproduces `src/generated` without diff and reports 5 schemes, 23 languages, and 7 help centers; `npx tsc --noEmit` and `npm run build` in `apps/web` pass and emit `dist/manifest.webmanifest` and `dist/sw.js`; `npm test` reports 82 passed across 12 files; `python -m pytest` reports 69 passed; and `npm test` in `packages/rules-engine-ts` reports 47 passed.
3. **Phase 6 scope frozen in writing.** The agreed scope is limited to the admin portal, change monitor/Celery jobs, optional retrieval-augmented Q&A, and additional validated scheme YAML seeds. It must not regress the local-first deterministic path: new schemes must pass schema validation, parity, and freshness checks, and any RAG/LLM path is optional and degrades silently to deterministic explanations. Docker/Compose, CI workflows, and Playwright end-to-end tests remain reserved for Phase 7 unless explicitly re-scoped.
4. **Privacy and storage safety.** Any admin or change-monitor surface must remain separate from citizen data, use no citizen PII, and keep the backend zero-PII tables unchanged without a new ADR. New scheme seeds must stay non-PII, carry official citations, safety notes, `needs_verification` flags, and QA cases, and re-run Python/TypeScript parity.
5. **Local-first and contract stability.** `npm run dev`, `npm run build`, and `npm test` in `apps/web` still require zero environment variables; no mandatory cloud account, paid API, telemetry, or non-open provider is introduced. Existing optional API calls remain governed by `docs/openapi.json` (updated only for new endpoints with regenerated OpenAPI) and the 4-second timeout/silent fallback rules.
6. **i18n and accessibility plan.** Any new UI strings are added to `en.json`, `hi.json`, and `ta.json` in parity, axe coverage extends to new surfaces, and Read Aloud plus font-scale/low-literacy/low-bandwidth modes continue to work. Family Mode, What-If Simulator, Nearby Help, reminders, and Assisted Mode behaviors are treated as regression surfaces.
7. **Phase 6 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 6 in progress with its agreed scope. No Phase 6 task may be merged during Phase 5 close-out, and no Phase 7 task may be merged during Phase 6.

## Working agreement

- One phase or sub-phase per session, followed by the verification gate and review.
- A phase is complete only when its exit gate above is met and recorded here with a verification result.
- Do not start Phase 6 as part of Phase 5 close-out.
