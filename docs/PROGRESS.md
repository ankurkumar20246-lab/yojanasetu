# Progress tracker

**Current phase:** Phase 7 complete — v1.0 release ready
**Next phase:** None active; post-v1.0 directions are listed in `docs/ROADMAP.md`
**Last updated:** 2026-12-31

Phases 0 through 7 are complete. Phase 7 was delivered in three sub-phases: 7A (containerization, CI, scheme freshness guard), 7B (route-level code splitting, Playwright end-to-end suite, OWASP and zero-PII security hardening), and 7C (release documentation: `README.md`, post-v1.0 roadmap, ADRs, and final verification). v1.0 is ready for release sign-off.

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
| **6** | 20-scheme catalogue, admin rule portal, change monitor, grounded Q&A, public API, and mock messaging adapters | **Complete** | 20 schema-valid Central+UP schemes across 10 categories with 147 passing QA cases and 294 exact Python/TS parity evaluations; token-guarded `/admin` with validated diff, append-only versions, and rollback; human-gated hash-only change monitor with optional Celery beat stub; deterministic cited BM25 Q&A with offline `/ask` fallback; cacheable public API and stateless WhatsApp/SMS mock webhooks; 80 backend + 159 TS + 92 frontend tests passing; zero critical/serious axe violations on 12 surfaces; Phase 7 entry criteria recorded below |
| **7** | Containers, CI, Playwright end-to-end tests, and release hardening | **Complete** | **7A:** optional local-first Docker/Compose stack (SQLite default, PostgreSQL profile), non-root multi-stage API/web images with Nginx SPA/cache/security headers and `/api/` proxy, 180-day scheme freshness guard, and GitHub Actions CI covering Python lint/tests, TS rules engine, freshness, web typecheck/tests/build, and Docker build validation. **7B:** Vite 8 route-level code splitting (entry `135.50 kB` gzip), Playwright Chromium E2E suite (4 specs) with CI report artifacts, and OWASP/zero-PII hardening documented in `docs/SECURITY.md` with 17 regression tests. **7C:** finalized `README.md`, `docs/ROADMAP.md`, ADR-030 through ADR-034, and v1.0 verification evidence. Final gates: ruff clean, 20/20 fresh schemes, 102 backend tests, 159 TS parity tests, 93 web unit/a11y tests, 4 Playwright E2E tests, and a clean production build with PWA artifacts |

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

## Phase 6 completion evidence

- **Scope delivered:** expanded the catalogue to 20 validated schemes (10 Central and 10 Uttar Pradesh) across all 10 required categories; added the token-guarded admin rule portal with validated YAML preview/diff, append-only versions, and rollback; added a human-gated change monitor with hash-only review tasks and an optional import-safe Celery beat stub; added strictly grounded deterministic BM25 Q&A (`/api/v1/qa`) with offline browser fallback on `/ask`; added the cacheable read-only public API and stateless WhatsApp/SMS mock bot webhooks; wired `/ask` and `/admin` into the React app with full `en`/`hi`/`ta` copy and accessibility coverage. ADR-025 (20-scheme governance and parity), ADR-026 (admin diff/version/rollback), ADR-027 (human-gated change monitor), ADR-028 (deterministic BM25 Q&A), and ADR-029 (public API and mock messaging adapters) record the design decisions.
- **20-scheme catalogue:** existing seeds remain `pm-jay`, `pm-kisan`, `up-kanya-sumangala`, `up-post-matric-scholarship`, and `up-vriddhavastha-pension`. Added Central schemes `pm-fasal-bima`, `pmay-gramin`, `pm-ujjwala`, `pm-svanidhi`, `pm-mudra`, `e-shram-pmsym`, `nsap-indira-gandhi-widow`, and `pm-jan-dhan`; added Uttar Pradesh schemes `up-widow-pension`, `up-divyangjan-pension`, `up-pre-matric-scholarship`, `up-vishwakarma-shram-samman`, `up-kisan-uday`, `up-matritva-shishu-balika`, and `up-cm-abhyudaya`. All 20 are Draft 2020-12 schema-valid, carry English and Hindi title/summary copy, official `.gov.in`/`.nic.in` `source_url`, `https://` `official_url`, safety notes, `needs_verification: true`, fresh `last_verified` dates (`2026-12-28` to `2026-12-30`), and 147 embedded non-PII QA cases in total (35 pre-existing + 112 new; 6-10 per scheme). `npm run sync-data` regenerates `src/generated/schemes.json` with 20 schemes, 23 languages, and 7 help centers.
- **Parity and schema gates:** `apps/api/tests/test_phase6_platform.py` validates all 20 records against `scheme.schema.json`, checks every field/freshness/safety constraint, and evaluates all 147 cases with the Python engine. `packages/rules-engine-ts/tests/parity.test.ts` dumps all 147 cases in `en` and `hi` from Python (294 evaluations) and compares the full TypeScript result object against Python with zero mismatches. The TS evaluator test expectations were updated only to include the expanded fixture set; no eligibility semantics changed.
- **Admin rule portal:** Alembic revision `0002_admin_rules` adds `rule_submissions`, `rule_versions`, and `change_review_tasks`; no citizen PII columns are added. `/api/v1/admin/*` endpoints require `X-Admin-Token` compared with `secrets.compare_digest` against `ADMIN_API_TOKEN` (default `dev-admin-token` for local use only). `POST /admin/submissions` validates schema and every embedded QA case, stores a pending row with unified diff, and returns the case count; `POST /admin/preview` validates and diffs without writing; approve re-validates the stored YAML before snapshotting a new `rule_versions` row, updating the active in-memory catalogue, and writing YAML only when `ADMIN_RULES_DIR` is set; reject records a note without activating; rollback re-validates a prior version and appends a new version record; `GET /admin/schemes/{slug}/versions`, `GET /admin/schemes/{slug}/yaml`, `POST /admin/change-monitor/run`, `GET /admin/change-tasks`, and `POST /admin/change-tasks/{id}/resolve` complete the workflow. The `/admin` page keeps the token in React state only, offers keyboard-accessible Editor / Review / Versions / Monitor tabs, a deterministic form-to-YAML field patcher (`yamlBuilder.ts`), raw YAML editing, preview diff, submission review, version history/rollback, and change-task resolution.
- **Human-gated change monitor:** `services/change_monitor.py` hashes each official `source_url` with lowercase SHA-256 through `MockSourceFetcher` (default when `MOCK_MODE=true`) or a 10-second-timeout `HttpSourceFetcher`. Only hashes are stored: first runs create resolved `baseline` rows, changed hashes open deduplicated `open` tasks with `old_hash`/`new_hash`, and per-scheme fetch failures are reported without failing the run. The monitor never edits YAML, creates submissions, or creates versions; resolving or dismissing a task records a note and timestamp only. `app/tasks/celery_app.py` is import-safe without Celery/Redis, defines the hourly `change-monitor-hourly` beat entry, and exposes a placeholder task that reports local configuration; the local-first execution path is the admin endpoint.
- **Grounded Q&A:** `POST /api/v1/qa` accepts a 1-1000 character non-blank question, language, and optional scheme slug (404 if unknown). `services/rag_qa.py` chunks only documented scheme fields, tokenises Unicode word tokens, removes stopwords and one-character tokens, scores with deterministic BM25 (`k1=1.5`, `b=0.75`), requires at least half the unique query tokens to match, and returns the top two distinct extractive excerpts with citations (`scheme_id`, `slug`, `title`, `section`, `source_url`, `excerpt`) and a localised disclaimer. Ungrounded questions return the localised "I don't know" answer with `grounded: false` and no citations; no LLM, vector store, or external call is used. `/ask` calls the API only when online, sends only the question/language/optional slug, and silently falls back to `src/lib/localQa.ts` (mirrored BM25 over bundled schemes) when offline or on failure, showing online/offline and grounded/unknown badges plus source links.
- **Public API and bot adapters:** `/api/v1/public/schemes` supports `state`, `category`, `level`, `limit` (1-100), `offset`, and `lang`; `/api/v1/public/schemes/{slug}` returns one localised scheme; `/api/v1/public/stats` returns aggregate counts and freshness only. All send `Cache-Control: public, max-age=300, stale-while-revalidate=60` and write no database rows. `/api/v1/bot/webhook/{channel}` supports `whatsapp` and `sms` via stateless mock adapters that parse flat and nested WhatsApp or SMS payload shapes, reject blank/over-2000-character messages and 12-digit Aadhaar-like numbers with 422 before processing, hash sender identifiers to 24-character in-memory session keys, keep only matched public scheme slugs in process memory, and reply with up to three public scheme summaries plus disclaimer. Unsupported channels return 404; tests confirm no database table counts change.
- **Frontend, i18n, and accessibility:** `/ask` and `/admin` are routed in `App.tsx` and linked from the top bar/footer. New locale keys bring `en.json`, `hi.json`, and `ta.json` to 720 identical keys each (0 missing in `hi`/`ta`). `/ask` and `/admin` use semantic landmarks, labelled controls, 44px touch targets, logical CSS properties, focus states, and Read Aloud/font-scale/low-literacy/low-bandwidth support. `accessibility.test.tsx` now runs axe-core 4.14.1 on 12 surfaces including `/ask` and `/admin` with 0 critical and 0 serious violations.
- **Tests added in close-out:** `src/__tests__/ask-qa.test.tsx` (5 tests: online cited answer and request payload, ungrounded response, offline local fallback with no fetch, service-unreachable local fallback, direct local unknown-answer check); `src/__tests__/admin-portal.test.tsx` (3 tests: form edit to YAML preview and token-header submission, review approval and version rollback, change monitor run and task resolution). The existing Assisted Mode test now waits for the normal-mode boot persistence pass before installing write spies, removing a parallel-load race without changing product behavior.
- **Scope guard:** no Phase 7 work was started: no Docker/Compose files, CI workflows, Playwright suite, or release-hardening documents were added. `npm run dev`, `npm test`, and `npm run build` in `apps/web` still require zero environment variables; all scripts remain cross-platform Node/npm; no new runtime dependency was added; no citizen PII column, event table, or telemetry was introduced. `docs/openapi.json` documents all 28 API paths including every Phase 6 route.

### Verification results

| Command | Result |
| --- | --- |
| `python -m ruff check apps/api` (repository root) | `All checks passed!` |
| `python -m pytest -q` (repository root) | **80 passed**, 5 Starlette/FastAPI `HTTP_422_UNPROCESSABLE_ENTITY` deprecation warnings in Phase 6 endpoint tests |
| `npm test` in `packages/rules-engine-ts` | **2 test files passed, 159 tests passed**; parity covers 20 schemes, 147 cases x `en`/`hi` = 294 exact full-object matches |
| `npm run sync-data` in `apps/web` | `Synced 20 schemes, 23 languages, and 7 help centers to src/generated.` |
| `npx tsc --noEmit` in `apps/web` | Passed, exit code 0 |
| `npm test` in `apps/web` | **14 test files passed, 92 tests passed** (Vitest 5.1.2, jsdom 29.1.1); axe-core 4.14.1: **0 critical, 0 serious violations** across 12 surfaces |
| `npm run build` in `apps/web` | Passed; `tsc --noEmit && vite build`, 2383 modules transformed; PWA plugin generated `dist/sw.js` and `dist/workbox-9c191d2f.js` with **14 precache entries (1043.60 KiB)**; `dist/manifest.webmanifest` present; Vite emitted its standard >500 kB chunk-size warning for the 871.56 kB main JS chunk (recorded, not suppressed) |

### Frontend test breakdown

| File | Tests | Coverage |
| --- | ---: | --- |
| `src/__tests__/storage-and-sync.test.tsx` | 10 | Encrypted Dexie storage, legacy migration, sync, wipe, and five encrypted state rows |
| `src/__tests__/voice.test.tsx` | 18 | Voice adapters, commands, and Read Aloud coverage |
| `src/__tests__/checklist-and-share.test.tsx` | 5 | Document checklist, print, and share coverage |
| `src/__tests__/accessibility.test.tsx` | 12 | axe-core 4.14.1 on Onboarding, Intake, Results, Scheme Detail, Checklist, Voice, Family, Help, Reminders, Results with What-If open, **Ask**, and **Admin**; **0 critical, 0 serious violations** |
| `src/__tests__/onboarding.test.tsx` | 5 | Onboarding and consent coverage |
| `src/__tests__/intake-and-results.test.tsx` | 3 | Intake-to-results walkthrough coverage |
| `src/__tests__/scheme-detail.test.tsx` | 9 | Scheme detail and application helper coverage |
| `src/__tests__/lib.test.ts` | 9 | Library, PII, and privacy coverage |
| `src/__tests__/family-mode.test.tsx` | 3 | Household aggregation and encrypted member persistence |
| `src/__tests__/what-if.test.tsx` | 1 | Non-mutating What-If Simulator |
| `src/__tests__/help-and-safety.test.tsx` | 4 | Nearby Help online/offline fallback, filters, and safety guidance |
| `src/__tests__/reminders-and-assisted.test.tsx` | 5 | Reminders, `.ics`, notifications, and Assisted Mode zero persistence |
| `src/__tests__/ask-qa.test.tsx` | 5 | Online cited Q&A, grounded false, offline fallback, unreachable-service fallback, local unknown answer |
| `src/__tests__/admin-portal.test.tsx` | 3 | Editor preview/submit with token header, review approval and version rollback, change monitor run and task resolution |
| **Total** | **92** | **14 test files** |

### Production bundle sizes (`apps/web/dist`)

| Asset | Raw | Gzip |
| --- | ---: | ---: |
| `index.html` | 0.80 kB | 0.44 kB |
| `manifest.webmanifest` | 0.54 kB | not reported by Vite |
| `assets/index-B_FPr-V_.css` | 40.76 kB | 8.18 kB |
| `assets/index-DWv3oCRt.js` (app + React + router + i18next + English copy + 20-scheme snapshot + local Q&A + admin UI + Dexie + qrcode) | 871.56 kB | **233.22 kB** |
| `assets/workbox-window.prod.es5-XocebZZQ.js` | 5.64 kB | 2.20 kB |
| `assets/hi-B9QpBI8U.js` (lazy Hindi locale) | 62.75 kB | 13.76 kB |
| `assets/ta-DyshDzby.js` (lazy Tamil locale) | 79.73 kB | 14.29 kB |
| `sw.js` (Workbox service worker; 1,699 bytes) | 1.70 kB | not reported by Vite |
| `workbox-9c191d2f.js` (Workbox runtime; 15,112 bytes) | 15.11 kB | not reported by Vite |

Workbox precache manifest: 14 entries, 1043.60 KiB total. Main JS gzip grew by 30.31 kB over Phase 5 (202.91 kB to 233.22 kB) for the 15 new scheme records, `/ask` local retriever, `/admin` panels, and 155 new `en`/`hi`/`ta` keys; no chart, map, date-picker, PDF, or canvas library is present. The ~233 kB main chunk is recorded as a Phase 7 lazy-splitting target (route-split `/ask` and `/admin` and review non-critical code before adding further client weight).

### Files created or modified in Phase 6

```text
.env.example
apps/api/alembic/versions/0002_admin_rules_and_change_monitor.py
apps/api/app/adapters/messaging.py
apps/api/app/config.py
apps/api/app/context.py
apps/api/app/db/__init__.py
apps/api/app/db/models.py
apps/api/app/main.py
apps/api/app/routers/__init__.py
apps/api/app/routers/admin.py
apps/api/app/routers/bot.py
apps/api/app/routers/public.py
apps/api/app/routers/qa.py
apps/api/app/rules_engine/__init__.py
apps/api/app/rules_engine/loader.py
apps/api/app/schemas.py
apps/api/app/services/admin_rules.py
apps/api/app/services/change_monitor.py
apps/api/app/services/rag_qa.py
apps/api/app/tasks/__init__.py
apps/api/app/tasks/celery_app.py
apps/api/tests/test_api_core.py
apps/api/tests/test_api_persistence_and_security.py
apps/api/tests/test_phase6_platform.py
apps/api/tests/test_rules_engine.py
apps/web/scripts/sync-schemes.mjs
apps/web/src/App.tsx
apps/web/src/__tests__/accessibility.test.tsx
apps/web/src/__tests__/admin-portal.test.tsx
apps/web/src/__tests__/ask-qa.test.tsx
apps/web/src/__tests__/family-mode.test.tsx
apps/web/src/__tests__/intake-and-results.test.tsx
apps/web/src/__tests__/lib.test.ts
apps/web/src/__tests__/reminders-and-assisted.test.tsx
apps/web/src/__tests__/storage-and-sync.test.tsx
apps/web/src/__tests__/what-if.test.tsx
apps/web/src/components/Footer.tsx
apps/web/src/components/TopBar.tsx
apps/web/src/components/admin/AdminMonitorPanel.tsx
apps/web/src/components/admin/AdminReviewPanel.tsx
apps/web/src/components/admin/AdminRuleEditor.tsx
apps/web/src/components/admin/AdminVersionsPanel.tsx
apps/web/src/components/admin/feedback.ts
apps/web/src/generated/schemes.json
apps/web/src/i18n/locales/en.json
apps/web/src/i18n/locales/hi.json
apps/web/src/i18n/locales/ta.json
apps/web/src/lib/localQa.ts
apps/web/src/lib/yamlBuilder.ts
apps/web/src/pages/AdminPage.tsx
apps/web/src/pages/AskPage.tsx
apps/web/src/pages/SchemeDetailPage.tsx
apps/web/src/services/adminApi.ts
apps/web/src/services/api.ts
apps/web/src/styles/globals.css
apps/web/src/types/scheme.ts
docs/DECISIONS.md
docs/PROGRESS.md
docs/openapi.json
packages/rules-engine-ts/tests/evaluator.test.ts
schemes/central/e-shram-pmsym.yaml
schemes/central/nsap-indira-gandhi-widow.yaml
schemes/central/pm-fasal-bima.yaml
schemes/central/pm-jan-dhan.yaml
schemes/central/pm-mudra.yaml
schemes/central/pm-svanidhi.yaml
schemes/central/pm-ujjwala.yaml
schemes/central/pmay-gramin.yaml
schemes/up/up-cm-abhyudaya.yaml
schemes/up/up-divyangjan-pension.yaml
schemes/up/up-kisan-uday.yaml
schemes/up/up-matritva-shishu-balika.yaml
schemes/up/up-pre-matric-scholarship.yaml
schemes/up/up-vishwakarma-shram-samman.yaml
schemes/up/up-widow-pension.yaml
```

## Phase 7A completion evidence

- **Scope delivered:** Phase 7A only — Docker/Compose containerization, GitHub Actions CI, and the 180-day scheme freshness guard. Playwright, route-level code splitting, security/README hardening documents, and release sign-off (Phase 7B) were not started.
- **API image (`apps/api/Dockerfile`, `apps/api/docker-entrypoint.sh`):** multi-stage `python:3.12-slim`; builder installs the API plus the new optional `postgres` extra (`psycopg[binary]>=3.2,<4.0`) from `pyproject.toml`; runtime runs as fixed UID/GID `10001` with only `/data` writable. The entrypoint applies `alembic upgrade head`, then execs `uvicorn app.main:create_app --factory --host 0.0.0.0 --port 8000` (single worker; the factory form is required because `app.main` exposes `create_app()`). `HEALTHCHECK` calls `GET /api/v1/health` with the Python standard library. Defaults remain local-first: `MOCK_MODE=true`, `USE_SQLITE=true`, `DATABASE_URL=sqlite:////data/yojanasetu.db`.
- **Web image (`apps/web/Dockerfile`, `apps/web/nginx.conf`):** multi-stage `node:22-alpine` build (workspace `npm ci`, rules-engine build, `sync-schemes.mjs` via `prebuild`, typecheck, Vite build) to unprivileged `nginxinc/nginx-unprivileged:1.27-alpine` on port 8080. Built with `VITE_API_BASE_URL=/`, which normalises to an empty base in `apps/web/src/services/api.ts` so browser calls are same-origin and reach Nginx's `/api/` proxy to `api:8000`. Nginx provides SPA fallback (`try_files $uri /index.html`), `Cache-Control: no-cache` for `index.html`, `sw.js`, and the manifest, immutable one-year caching for hashed `/assets/`, cache revalidation for SPA routes, and every response carries CSP (no inline or external scripts; fonts are system-provided), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`. The manifest is served as `application/manifest+json`.
- **Compose and build context (`docker-compose.yml`, `.dockerignore`):** `api` and `web` run by default with SQLite in a named volume and no external services; `postgres` (`postgres:17-alpine`, internal-only, `pg_isready` healthcheck) is opt-in under `--profile postgres`. The API `depends_on` PostgreSQL with `condition: service_healthy` and `required: false`; PostgreSQL mode is selected with `USE_SQLITE=false` and a `postgresql+psycopg://` `DATABASE_URL`. Containers use `no-new-privileges`; no secrets are committed (only local default placeholders, overridable via environment or an untracked `.env`). `.dockerignore` keeps the repository-root build context free of `.git`, `.env*`, `node_modules`, caches, tests, docs, and build outputs.
- **Freshness guard (`scripts/check_scheme_freshness.py`):** scans `schemes/**/*.yaml` and `.yml`, reads top-level `last_verified` or `metadata.last_verified`, accepts YAML dates or `YYYY-MM-DD` strings, and prints a summary table. Exits `1` if any record is older than 180 days, missing, malformed, not a valid calendar date, or future-dated; records older than 150 days are reported as `DUE SOON` without failing. Supports `--root` and `--today` for deterministic audits. Five new tests in `apps/api/tests/test_scheme_freshness_script.py` cover fresh, 180-day boundary, stale, invalid/missing/future, unquoted YAML dates, and a missing `schemes/` directory.
- **CI (`.github/workflows/ci.yml`):** runs on push and pull request to `main`, every Monday at 03:15 UTC (`cron: "15 3 * * 1"`), and manual dispatch, with `contents: read` permissions and concurrency cancellation. Jobs: (1) `python-api` — `pip install -e "apps/api[dev]"`, `ruff check apps/api`, `python -m pytest -q`; (2) `rules-engine-ts` — Python parity dependencies (`PyYAML`, `jsonschema`), `npm ci`, `npm --prefix packages/rules-engine-ts test`; (3) `scheme-freshness` — `python scripts/check_scheme_freshness.py`; (4) `web` — `npm ci`, rules-engine build, `npx --prefix apps/web tsc --noEmit`, `npm --prefix apps/web test -- --run`, `npm --prefix apps/web run build`, and assertions that `apps/web/dist/sw.js`, `apps/web/dist/manifest.webmanifest`, and the hashed entry bundle exist; (5) `docker` — Compose config validation for the default stack and `postgres` profile, both image builds, and a Compose smoke test (health through the Nginx proxy with 20 schemes, SPA fallback, security headers, `sw.js` revalidation, immutable asset caching).
- **Docs:** `infra/README.md` documents files, quick start, PostgreSQL profile, ports, runtime settings, caching, and CI. The Uvicorn commands in `README.md` and `apps/api/README.md` were corrected to `app.main:create_app --factory` so they match the application factory.

### Verification results

| Command | Result |
| --- | --- |
| `python scripts/check_scheme_freshness.py` | **PASS** — 20 checked, 20 fresh, 0 due soon, 0 stale, 0 invalid (as of 2026-12-31; all dates `2026-12-28` or `2026-12-30`) |
| `python -m ruff check apps/api` | `All checks passed!` |
| `python -m ruff check scripts/check_scheme_freshness.py --line-length 100` | `All checks passed!` |
| `python -m pytest -q` (repository root) | **85 passed**, 5 pre-existing Starlette/FastAPI deprecation warnings (80 pre-existing + 5 freshness-guard tests) |
| `npm --prefix packages/rules-engine-ts test` | **2 test files passed, 159 tests passed** (including 294 exact Python/TS parity evaluations across 20 schemes) |
| `npx --prefix apps/web tsc --noEmit` | Passed, exit code 0 |
| `npm --prefix apps/web test -- --run` | **14 test files passed, 92 tests passed** |
| `npm --prefix packages/rules-engine-ts run build` then `npm --prefix apps/web run build` | Passed; `dist/sw.js` (14 precache entries) and `dist/manifest.webmanifest` present (Vite chunk-size warning retained as before) |
| `VITE_API_BASE_URL=/ npm --prefix apps/web run build` | Passed; same-origin build, hashed assets present, no hardcoded `127.0.0.1:8000` fallback in the entry bundle |
| Local API runtime smoke (temporary SQLite) | `alembic upgrade head` applied `0001_initial` and `0002_admin_rules`; `uvicorn app.main:create_app --factory` served `GET /api/v1/health` → `{"status":"ok","app_name":"YojanaSetu","mock_mode":true,"db_backend":"sqlite","schemes_loaded":20}` |
| Docker/Compose execution | **Skipped locally** — Docker CLI is not installed on this Windows machine. `docker-compose.yml` and `.github/workflows/ci.yml` were parsed as valid YAML; `pyproject.toml` parsed as valid TOML; Dockerfile/Nginx definitions were reviewed statically. The CI `docker` job performs `docker compose config`, both image builds, and the runtime smoke test on Linux |
| `git diff --check` | Clean; all new text files use LF |

## Phase 7B completion evidence

- **Scope delivered:** Phase 7B only — Vite 8 route-level code splitting, Playwright end-to-end suite with CI artifacts, and OWASP/zero-PII security hardening. Root `README.md`, `docs/ROADMAP.md`, and this tracker were intentionally left for Phase 7C.
- **Route code splitting (`apps/web/src/App.tsx`, `apps/web/src/components/Layout.tsx`):** `/` onboarding and `/intake` stay in the initial entry. `/results`, `/checklist`, `/family`, `/help`, `/reminders`, `/ask`, `/admin`, `/schemes/:slug`, and `/voice` load through `React.lazy()` with a `<Suspense>` fallback that exposes `app.routeLoading`, `role="status"`, `aria-live="polite"`, and `data-testid="route-loading"`. `lib/data.ts` was split into `lib/languages.ts` (`generated/languages.json`) and `lib/schemes.ts` (`generated/schemes.json`) with `lib/data.ts` kept as a compatibility re-export; pure family helpers moved to `lib/family.ts` while `lib/household.ts` owns `evaluateHousehold`, `memberBenefitTotal`, and summary types.
- **Bundle and PWA result:** Vite reports the entry `dist/assets/index-CmHVWylz.js` at **426.32 kB raw / 135.50 kB gzip** (baseline was ~851 kB raw / ~225 kB gzip), under the 150 kB gzip target and with no chunk-size warning. Major lazy chunks: `db` 32.16 kB gzip, `schemes` 29.11, `ta` 14.34, `hi` 13.80, `ShareSheet` 12.12, `AdminPage` 6.39, `SchemeDetailPage` 4.08, `AskPage` 3.87, `ResultsPage` 3.56, `HelpPage` 3.26, `FamilyPage` 2.77, `RemindersPage` 2.36, `VoiceFlowPage` 2.37, and `ChecklistPage` 2.04. `dist/sw.js` (41 precache entries, 1058.80 KiB) and `dist/manifest.webmanifest` are still emitted, so lazy routes are precached for offline use.
- **Playwright (`apps/web/playwright.config.ts`, root `playwright.config.ts`, `apps/web/e2e/`):** added `@playwright/test` (`^1.66.1`). Chromium-only, `serviceWorkers: "block"`, `baseURL: "http://127.0.0.1:4173"`, and a `webServer` running `npm run preview -- --host 127.0.0.1` from `apps/web`. The canonical config uses absolute paths; the root config mirrors the same settings so `npx --prefix apps/web playwright test` works from the repository root as well. Reports go to `apps/web/playwright-report/` and results to `apps/web/test-results/` (both gitignored); Vitest excludes `e2e/**`. Four specs: `eligibility-and-privacy.spec.ts` (home → intake → results as an UP farmer, PM-KISAN `ELIGIBLE`, 3 active schemes, zero PII in `localStorage`/`sessionStorage`), `language-and-accessibility.spec.ts` (`en → hi → ta` via the TopBar dialog, easy-read `data-low-literacy`, and font scale `data-font-scale`), `ask-qa.spec.ts` (mocked `/api/v1/qa` grounded citations, then offline fallback with `ask.offlineBadge`/`ask.offlineNotice`), and `admin-portal.spec.ts` (`/admin` renders, token stays out of storage, all four tabs navigate, token-required alert, zero console/page errors).
- **Security hardening (`docs/SECURITY.md`, `apps/api/tests/test_security_hardening.py`):** `docs/SECURITY.md` records trust boundaries, the zero-PII threat model, OWASP Top 10 mapping, backend configuration, security headers, residual risks, and verification steps. Backend: the default `dev-admin-token` is refused with HTTP 503 outside `development`/`local`/`test`; API responses send CSP `default-src 'none'; frame-ancestors 'none'; base-uri 'none'` and default to `Cache-Control: no-store` unless a public catalog route explicitly opts into caching; the change monitor validates public `http(s)` URLs and DNS/global IPs and manually revalidates up to 3 redirects; PII is rejected or redacted on QA, TTS, translate, intake, and LLM paths; base64 ASR payloads and `client_report_id` values are validated; 17 new regression tests cover these controls and confirm rejected values are not echoed. Frontend: `AskPage.tsx` blocks sensitive identifiers with the localized `ask.piiWarning` before lookup; `ShareSheet.tsx` no longer uses `dangerouslySetInnerHTML`; `components/share/QrSvg.tsx` parses SVG with `DOMParser` and rebuilds allowlisted React elements.
- **CI (`.github/workflows/ci.yml`):** added the `e2e` job (Node 22, `npm ci`, rules-engine build, web production build, `npx playwright install --with-deps chromium`, `npx playwright test` from `apps/web`) and `actions/upload-artifact@v5` uploading `apps/web/playwright-report/` with `if: ${{ !cancelled() }}`.
- **Commit:** `0e07185` — `feat(phase-7b): add route code-splitting, Playwright E2E suite, and OWASP security hardening`.

### Verification results

| Command | Result |
| --- | --- |
| `npx --prefix apps/web tsc --noEmit` | Passed, exit code 0 |
| `npm --prefix apps/web test -- --run` | 14 test files passed, **93 tests passed** |
| `npm --prefix apps/web run build` | Passed; entry `135.50 kB` gzip; `dist/sw.js` and `dist/manifest.webmanifest` emitted |
| `npx --prefix apps/web playwright test` | **4 passed** (Chromium) |
| `python -m ruff check apps/api` | `All checks passed!` |
| `python -m pytest -q` | **102 passed** (80 pre-existing + 5 freshness-guard + 17 security-hardening tests), 5 pre-existing Starlette/FastAPI deprecation warnings |
| `git diff --check` | Clean |

## Phase 7C completion evidence

- **Scope delivered:** documentation-only release finalization. No application code, tests, or CI workflows were changed.
- **Root `README.md`:** rewritten as the v1.0 project entry point: overview; architecture and component map (offline PWA, optional FastAPI backend, shared Python/TypeScript tri-state rules engine with 100% parity, 20 Central/UP YAML schemes, zero-PII AES-GCM local storage, en/hi/ta plus low-literacy/low-bandwidth accessibility, OpenDesignMD `DESIGN.md`); Windows PowerShell and Linux/macOS quickstart for the optional API, TS engine, and web dev server; Docker Compose usage for the default SQLite stack and the optional `--profile postgres` stack; full verification command table; and a contribution guide for adding or updating YAML schemes (schema and folder rules, non-PII profile constraints, at least 5 QA cases, 180-day `last_verified` policy, `npm run sync-data`, and verification commands).
- **`docs/ROADMAP.md`:** added a concise post-v1.0 roadmap covering state expansion beyond Uttar Pradesh, live BHASHINI credentials, a production WhatsApp Business Cloud / SMS webhook gateway, DigiLocker/UMANG deep links, and automated scheduled scheme-monitor alerts, each with guardrails and cross-cutting requirements.
- **`docs/DECISIONS.md`:** added Phase 7 ADRs: ADR-030 multi-stage Docker images with Nginx CSP and cache headers; ADR-031 180-day scheme freshness gate in CI; ADR-032 Vite 8 route-level code splitting with `React.lazy()`; ADR-033 Playwright end-to-end suite and CI report artifacts; ADR-034 OWASP and zero-PII security baseline.
- **`docs/PROGRESS.md`:** marked Phases 0–7 complete and recorded Phase 7B/7C evidence and the final v1.0 verification numbers below.
- **Commit message:** `docs(phase-7c): finalize README, ROADMAP, ADRs, and v1.0 release documentation`.

### Final v1.0 verification gate

Single batched run on 2026-12-31 from the repository root: `python -m ruff check apps/api scripts/check_scheme_freshness.py; python scripts/check_scheme_freshness.py; python -m pytest -q; npm --prefix packages/rules-engine-ts test; npx --prefix apps/web tsc --noEmit; npm --prefix apps/web test -- --run; npm --prefix apps/web run build; npx --prefix apps/web playwright test`.

| Command | Result |
| --- | --- |
| `python -m ruff check apps/api scripts/check_scheme_freshness.py` | `All checks passed!` |
| `python scripts/check_scheme_freshness.py` | **PASS** — 20 checked, 20 fresh, 0 due soon, 0 stale, 0 invalid (as of 2026-12-31) |
| `python -m pytest -q` | **102 passed**, 5 pre-existing deprecation warnings (86.02s) |
| `npm --prefix packages/rules-engine-ts test` | **2 files, 159 tests passed** (includes 294 Python/TS parity evaluations across 20 schemes) |
| `npx --prefix apps/web tsc --noEmit` | Passed, exit code 0 |
| `npm --prefix apps/web test -- --run` | **14 files, 93 tests passed** (Vitest, Testing Library, `vitest-axe`) |
| `npm --prefix apps/web run build` | Passed in 3.10s; entry `dist/assets/index-CmHVWylz.js` **426.32 kB raw / 135.50 kB gzip**; CSS `44.22 kB / 8.64 kB gzip`; PWA 41 precache entries (1058.80 KiB); `dist/sw.js` and `dist/manifest.webmanifest` emitted |
| `npx --prefix apps/web playwright test` | **4 passed** (Chromium, 16.0s) |

### v1.0 release scorecard

| Area | v1.0 result |
| --- | --- |
| Phase status | Phases 0–7 complete |
| Scheme catalogue | 20/20 fresh — 10 Central + 10 Uttar Pradesh, 10 categories, 147 embedded QA cases |
| Backend tests | 102 passed (`pytest`) |
| Rules parity | 159 TypeScript tests passed; 294 Python/TypeScript parity evaluations at 100% agreement |
| Web unit and accessibility | 93 passed across 14 files with `vitest-axe` |
| Browser end-to-end | 4 Playwright Chromium specs passed |
| Production entry bundle | `135.50 kB` gzip (`426.32 kB` raw), under the 150 kB gzip target |
| PWA artifacts | `dist/sw.js` (41 precache entries, 1058.80 KiB) and `dist/manifest.webmanifest` |
| Release commit | `docs(phase-7c): finalize README, ROADMAP, ADRs, and v1.0 release documentation` |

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

## Phase 6 entry criteria (satisfied; retained for history)

Phase 6 (admin portal, change monitor, optional RAG Q&A, and extra scheme seeds) did not begin until every item below was true and recorded in the review thread or issue tracker.

1. **Phase 5 sign-off.** A maintainer has reviewed `/family`, `/help`, `/reminders`, the What-If Simulator on `/results`, the Assisted Mode toggle/banner and one-tap reset, the updated encrypted Dexie schema and wipe behavior, the 82 frontend tests (including zero critical/serious axe violations on ten surfaces), the bundle sizes and PWA artifacts above, and ADR-020 through ADR-024, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 5 commit exists, and from a fresh checkout after installing Python dependencies and running `npm install` at the root: `npm run sync-data` in `apps/web` reproduces `src/generated` without diff and reports 5 schemes, 23 languages, and 7 help centers; `npx tsc --noEmit` and `npm run build` in `apps/web` pass and emit `dist/manifest.webmanifest` and `dist/sw.js`; `npm test` reports 82 passed across 12 files; `python -m pytest` reports 69 passed; and `npm test` in `packages/rules-engine-ts` reports 47 passed.
3. **Phase 6 scope frozen in writing.** The agreed scope is limited to the admin portal, change monitor/Celery jobs, optional retrieval-augmented Q&A, and additional validated scheme YAML seeds. It must not regress the local-first deterministic path: new schemes must pass schema validation, parity, and freshness checks, and any RAG/LLM path is optional and degrades silently to deterministic explanations. Docker/Compose, CI workflows, and Playwright end-to-end tests remain reserved for Phase 7 unless explicitly re-scoped.
4. **Privacy and storage safety.** Any admin or change-monitor surface must remain separate from citizen data, use no citizen PII, and keep the backend zero-PII tables unchanged without a new ADR. New scheme seeds must stay non-PII, carry official citations, safety notes, `needs_verification` flags, and QA cases, and re-run Python/TypeScript parity.
5. **Local-first and contract stability.** `npm run dev`, `npm run build`, and `npm test` in `apps/web` still require zero environment variables; no mandatory cloud account, paid API, telemetry, or non-open provider is introduced. Existing optional API calls remain governed by `docs/openapi.json` (updated only for new endpoints with regenerated OpenAPI) and the 4-second timeout/silent fallback rules.
6. **i18n and accessibility plan.** Any new UI strings are added to `en.json`, `hi.json`, and `ta.json` in parity, axe coverage extends to new surfaces, and Read Aloud plus font-scale/low-literacy/low-bandwidth modes continue to work. Family Mode, What-If Simulator, Nearby Help, reminders, and Assisted Mode behaviors are treated as regression surfaces.
7. **Phase 6 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 6 in progress with its agreed scope. No Phase 6 task may be merged during Phase 5 close-out, and no Phase 7 task may be merged during Phase 6.

## Phase 7 entry criteria (satisfied; retained for history)

Phase 7 (containers, CI, Playwright end-to-end tests, and release hardening) does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 6 sign-off.** A maintainer has reviewed `/ask` and `/admin`, the 20-scheme catalogue and 147 QA cases, the 294-evaluation Python/TypeScript parity result, the admin diff/version/rollback flow, the human-gated change monitor and Celery stub, the grounded Q&A and offline fallback, the cacheable public API, the mock WhatsApp/SMS webhooks, the 80 backend / 159 TS / 92 frontend tests (including zero critical/serious axe violations on 12 surfaces), the bundle sizes and PWA artifacts above, and ADR-025 through ADR-029, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 6 commit exists, and from a fresh checkout after installing Python dependencies and running `npm install` at the root: `npm run sync-data` in `apps/web` reproduces `src/generated` without diff and reports 20 schemes, 23 languages, and 7 help centers; `npx tsc --noEmit` and `npm run build` in `apps/web` pass and emit `dist/manifest.webmanifest` and `dist/sw.js`; `npm test` reports 92 passed across 14 files; `python -m pytest` reports 80 passed; `python -m ruff check apps/api` passes; and `npm test` in `packages/rules-engine-ts` reports 159 passed.
3. **Phase 7 scope frozen in writing.** The agreed scope is limited to Docker/Compose local stack, CI workflows, Playwright end-to-end tests, and release hardening. No new scheme scope, product feature, or paid service may be added unless explicitly approved; `npm run dev`, `npm test`, and `npm run build` in `apps/web` must still work with zero environment variables outside the optional Docker/CI paths.
4. **Container and CI plan.** Compose services are optional and local-first (API, web, PostgreSQL/Redis only where exercised), use no committed secrets, keep SQLite/mock defaults working without Docker, run cross-platform Node/npm scripts, and CI runs the same Python lint/test, TS engine, and web sync/typecheck/test/build gates used in this phase on Windows and Linux.
5. **Playwright and a11y plan.** End-to-end coverage names the critical citizen journeys (onboarding, intake, results, scheme detail, ask, admin guarded workflow) with deterministic local fixtures, no external network dependency in tests, and axe checks on new surfaces; existing Vitest/RTL coverage remains the fast unit/component layer.
6. **Release hardening and bundle plan.** Address the ~233 kB main JS chunk by route-splitting `/ask` and `/admin` and reviewing precache growth; document admin token/deployment requirements (`ADMIN_API_TOKEN`, `ADMIN_RULES_DIR`), verify security headers/CORS/rate limits, review dependency and secret hygiene, and confirm zero-PII guarantees before sign-off.
7. **Phase 7 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 7 in progress with its agreed scope. No Phase 7 task may be merged during Phase 6 close-out, and Phase 6 is closed for new feature work.

## Working agreement

- One phase or sub-phase per session, followed by the verification gate and review.
- A phase is complete only when its exit gate above is met and recorded here with a verification result.
- Do not start Phase 7 as part of Phase 6 close-out.
- Post-v1.0 work follows `docs/ROADMAP.md` and requires a newly planned phase with its own entry criteria.
