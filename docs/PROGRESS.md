# Progress tracker

**Current phase:** Phase 3 complete
**Next phase:** Phase 4, not started
**Last updated:** 2026-12-28

Only Phases 0, 1, 2, and 3 are approved by this document. Scopes for Phases 4-7 are planning outlines; each phase must be confirmed at its boundary, and sessions stop at the end of the current phase for review.

## Phase tracker

| Phase | Scope | Status | Exit gate |
| --- | --- | --- | --- |
| **0** | Foundation and canonical contracts | **Complete** | Monorepo scaffold; Draft 2020-12 schemas; language registry; fixtures; 5/5 contract tests passing; architecture, ADR, privacy, risk, and progress docs; single Phase 0 commit |
| **1** | Deterministic rules core | **Complete** | Tri-state zero-coercion spec pinned in ADR-007; Python and TypeScript evaluators agree on every seeded `(scheme, test_case)` pair in `en` and `hi`; five validated Central/UP YAML seeds with 35 QA cases; Python, TypeScript, parity, and build gates green |
| **2** | Backend API, persistence, and adapters | **Complete** | FastAPI `/api/v1` catalog, evaluation, intake, explain, voice, feedback, help-center, and analytics endpoints; SQLAlchemy 2.0 SQLite/PostgreSQL models with Alembic `0001_initial`; idempotent UP help-center seed; mock-first BHASHINI/LLM adapters with clean deterministic fallbacks; zero-PII persistence, security headers, and rate limiter; integration tests, OpenAPI export, and lint gates green |
| **3** | React frontend, 23-language i18n, conversational intake, offline results, scheme detail, and accessibility tests | **Complete** | Mobile-first React + TypeScript app with build-time scheme snapshot; 23 selectable languages with lazy `en`/`hi`/`ta` bundles, English fallback, and RTL direction; one-question-at-a-time non-PII intake; deterministic browser evaluation (`evaluateAll`) with grouped results, reasons, missing-field chips, conflict and safety notices; scheme detail with application helper and offline-queued feedback; one-tap deletion; Vitest + axe tests green (30 tests, zero critical/serious violations) |
| **4** | Voice, offline PWA persistence, and action plan | Not started | Workbox service worker and installable manifest; encrypted Dexie IndexedDB storage; voice intake and read-aloud with browser fallback and opt-in BHASHINI adapter; document checklists; print-safe/PDF action plan; verified RTL layouts |
| **5** | Multilingual access and language quality | Not started | Locale files and review workflow for the remaining Scheduled Languages; localized scheme copy beyond `en`/`hi`; lazy loading for non-core languages; verified right-to-left layouts for `ks`, `sd`, `ur` |
| **6** | Containers, CI, and change monitor | Not started | PostgreSQL, Redis, and Celery Compose stack under `infra/`; CI gates for schema, parity, API tests, and 180-day freshness; change-monitor review queue |
| **7** | Hardening, accessibility, security, and release | Not started | WCAG 2.2 AA audit; low-end Android performance budgets met; privacy and legal review; threat model and incident runbook; end-to-end tests; license selected; release checklist signed off |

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

## Working agreement

- One phase or sub-phase per session, followed by the verification gate and review.
- A phase is complete only when its exit gate above is met and recorded here with a verification result.
- Do not start Phase 4 as part of Phase 3 close-out.
