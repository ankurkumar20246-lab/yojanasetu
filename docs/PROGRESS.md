# Progress tracker

**Current phase:** Phase 2 complete
**Next phase:** Phase 3, not started
**Last updated:** 2026-12-28

Only Phases 0, 1, and 2 are approved by this document. Scopes for Phases 3-7 are planning outlines; each phase must be confirmed at its boundary, and sessions stop at the end of the current phase for review.

## Phase tracker

| Phase | Scope | Status | Exit gate |
| --- | --- | --- | --- |
| **0** | Foundation and canonical contracts | **Complete** | Monorepo scaffold; Draft 2020-12 schemas; language registry; fixtures; 5/5 contract tests passing; architecture, ADR, privacy, risk, and progress docs; single Phase 0 commit |
| **1** | Deterministic rules core | **Complete** | Tri-state zero-coercion spec pinned in ADR-007; Python and TypeScript evaluators agree on every seeded `(scheme, test_case)` pair in `en` and `hi`; five validated Central/UP YAML seeds with 35 QA cases; Python, TypeScript, parity, and build gates green |
| **2** | Backend API, persistence, and adapters | **Complete** | FastAPI `/api/v1` catalog, evaluation, intake, explain, voice, feedback, help-center, and analytics endpoints; SQLAlchemy 2.0 SQLite/PostgreSQL models with Alembic `0001_initial`; idempotent UP help-center seed; mock-first BHASHINI/LLM adapters with clean deterministic fallbacks; zero-PII persistence, security headers, and rate limiter; integration tests, OpenAPI export, and lint gates green |
| **3** | React frontend and offline PWA foundation | Not started | Installable offline PWA shell; encrypted Dexie storage; non-PII guided intake; bundled scheme snapshot; en/hi/ta interface; optional API client that degrades to the local rules engine; one-tap deletion with automated tests |
| **4** | Discovery, explainability, and action plan | Not started | Ranked matches; passed/failed reasons; missing-field prompts; document checklists and application steps; benefit stacking and conflict display; print-safe views |
| **5** | Voice and multilingual access | Not started | Voice intake and read-aloud with browser fallback; opt-in BHASHINI adapter; lazy loading for non-core languages; verified right-to-left layouts for `ks`, `sd`, `ur` |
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

## Phase 3 entry criteria

Phase 3 (React frontend and offline PWA foundation) does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 2 sign-off.** A maintainer has reviewed the Phase 2 endpoints, the zero-PII schema and seed data, the adapter contracts and fallbacks, the OpenAPI export, and the 53 new integration tests, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 2 commit exists, and `python -m pytest`, `ruff check apps/api`, and `python apps/api/scripts/export_openapi.py` pass from a fresh checkout after installing the Python dependencies in `apps/api/pyproject.toml` and running `npm install` at the root.
3. **Phase 3 scope frozen in writing.** The agreed scope is limited to the React frontend and offline PWA under `apps/web`: installable app shell, encrypted Dexie storage, non-PII intake, bundled scheme snapshot, core en/hi/ta interface, local deterministic evaluation, and one-tap deletion. Docker/Compose files, CI workflows, change-monitor jobs, and scheme data edits remain out of scope.
4. **API contract stability.** `docs/openapi.json` and the FastAPI schemas are the contract for any optional API client. Changes to endpoint shapes or the profile, scheme, or evaluation-result schemas require an ADR, a version bump where applicable, regenerated OpenAPI, and updated Python/TypeScript parity tests.
5. **Local-first behavior.** The PWA must evaluate eligibility offline with `@yojanasetu/rules-engine` and the bundled scheme snapshot without calling the API. Any API call for intake extraction, explanations, voice, feedback, or analytics is optional and must degrade to the deterministic local path on failure or when unconfigured.
6. **Privacy and accessibility plan.** The Phase 3 implementation plan names the storage-encryption approach, one-tap deletion tests, CSP/no-third-party-script policy, 44px touch targets, logical CSS properties for RTL, and WCAG 2.2 AA focus and contrast checks.
7. **Phase 3 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 3 in progress with its agreed scope. No Phase 4 task may be merged during Phase 3.

## Working agreement

- One phase or sub-phase per session, followed by the verification gate and review.
- A phase is complete only when its exit gate above is met and recorded here with a verification result.
- Do not start Phase 3 as part of Phase 2 close-out.
