# yojanasetu-api

Optional YojanaSetu backend package, built with Python 3.11+. Phase 1 delivered the deterministic rules engine; Phase 2 adds the FastAPI service, SQLite/PostgreSQL persistence with Alembic, mock-first BHASHINI and language-model adapters, privacy-preserving metrics, and integration tests. The backend is optional: the offline PWA never requires it.

## Modules

| Path | Purpose |
| --- | --- |
| `app/rules_engine/loader.py` | Loads all `schemes/**/*.yaml` / `.yml`, validates every record against `scheme.schema.json` and every embedded test profile against `profile.schema.json`, rejects duplicate IDs/slugs, and classifies 150/180-day freshness |
| `app/rules_engine/json_logic.py` | Tri-state zero-coercion JSON Logic expression evaluator and atomic clause state resolution |
| `app/rules_engine/evaluator.py` | Status precedence, confidence, reasons, missing fields, `evaluate_scheme`, and conflict-aware `evaluate_all` |
| `app/rules_engine/metrics.py` | Per-status precision/recall and exact-match accuracy over embedded QA cases |
| `app/rules_engine/cli.py` | `--validate`, `--accuracy-report`, and test-only `--parity-dump` commands |
| `app/config.py` | `Settings` loaded from environment or repo-root `.env`; local-first defaults |
| `app/main.py` | `create_app` factory, middleware wiring, sanitized 422 handler, optional Sentry hook, router registration |
| `app/schemas.py` | Strict Pydantic v2 request/response models mirroring `packages/rules-schema/` |
| `app/middleware.py` | Security headers and in-memory sliding-window per-host rate limiter (Redis-ready interface) |
| `app/db/` | Synchronous SQLAlchemy 2.0 engine/session helpers, zero-PII models, and idempotent UP help-center seed |
| `alembic/` | Alembic environment and `0001_initial` migration creating `feedback_reports`, `help_centers`, and `aggregate_metrics` |
| `app/adapters/bhashini.py` | Abstract `BhashiniAdapter`, deterministic `MockBhashiniAdapter`, optional `HttpBhashiniAdapter` |
| `app/adapters/llm*.py` | Abstract `LLMAdapter`, strict profile sanitizer, deterministic EN/HI `MockLLMAdapter`, retrying `OpenAICompatibleLLMAdapter` |
| `app/services/` | Catalog localization/filtering, intake question planning, analytics counters, PII pattern checks, language registry |
| `app/routers/` | `/api/v1` catalog, eligibility, voice, and community endpoints |
| `scripts/export_openapi.py` | Writes the OpenAPI contract to `docs/openapi.json` |
| `tests/test_api_*.py` | Phase 2 integration tests (53 tests) over isolated temporary SQLite databases |

## Deterministic engine

Eligibility is evaluated only from reviewed JSON Logic clauses. Language models, translation services, and RAG never decide eligibility. The exact tri-state model, status precedence, confidence rounding, conflict flags, and benefit total rules are pinned in `docs/DECISIONS.md` (ADR-007) and mirrored by `@yojanasetu/rules-engine`.

- Clauses evaluate to `PASS`, `FAIL`, or `MISSING`; absent, `null`, `"unknown"`, and `"UNKNOWN"` values are `MISSING`.
- Missing values are never coerced to zero or false. Comparisons with missing operands return `MISSING`.
- `and`/`or` use strong Kleene three-valued logic; equality is type-strict; ordered comparisons require numbers.
- Any `FAIL` gives `NOT_ELIGIBLE`; otherwise all `PASS` gives `ELIGIBLE` (`confidence = 1.0`); otherwise readiness-only gaps with at least 70% passed give `LIKELY`, else `NEED_MORE_INFO`.
- `needs_verification` is copied metadata and never changes deterministic status.

## API surface (`/api/v1`)

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Status, app name, mock mode, DB backend, schemes loaded |
| `GET /languages` | Language registry from `packages/rules-schema/languages.json` |
| `GET /schemes` | Scheme summaries; filters `state`, `category`, `level`, `q`, `lang` |
| `GET /schemes/{slug}` | Localized scheme detail (clauses, documents, steps, helpline, deadlines); 404 when unknown |
| `POST /evaluate` | Runs `evaluate_all`, records aggregate-only counters, returns sorted results and conflict-aware benefit total |
| `POST /intake/extract` | Optional extraction via configured adapter, strict merge, deterministic next question and progress |
| `POST /explain` | Grounded explanation of an already-decided result; falls back to raw deterministic reasons |
| `POST /voice/asr`, `/voice/tts`, `/voice/translate` | BHASHINI adapter operations; degrade to `fallback_mode: "browser_web_speech"` on failure |
| `POST /feedback` | Creates a feedback report (201); replays with the same `client_report_id` return the original row (200) |
| `GET /help-centers` | Seeded UP help centers; filters `state`, `district`, `center_type` |
| `GET /analytics/summary` | Aggregate-only top matched schemes and top blocking fields |

The generated OpenAPI contract lives at `docs/openapi.json`; regenerate it with `python apps/api/scripts/export_openapi.py` from the repository root.

## Local run

Defaults require no environment variables: `MOCK_MODE=true`, `USE_SQLITE=true`, `DATABASE_URL=sqlite:///./yojanasetu.db`, `LLM_PROVIDER=mock`, and `RATE_LIMIT_PER_MINUTE=60`. Copy `.env.example` to `.env` only for overrides.

```powershell
# From the repository root:
python -m pip install -e "apps/api[dev]"
python apps/api/scripts/export_openapi.py

Set-Location apps/api
python -m app.rules_engine.cli --validate
python -m app.rules_engine.cli --accuracy-report
python -m alembic upgrade head
python -m uvicorn app.main:create_app --factory --reload
Set-Location ../..
```

OpenAPI docs are served at `http://127.0.0.1:8000/docs` while uvicorn runs. `initialize_database` creates missing tables on startup for local convenience; Alembic remains the schema source of truth for deployed environments. PostgreSQL is opt-in with `USE_SQLITE=false` and a `postgresql+psycopg://` `DATABASE_URL`; run `alembic upgrade head` against it.

## Adapters and privacy boundaries

- `MOCK_MODE=true` or missing credentials keep BHASHINI and language-model calls on deterministic local mocks. Mock voice output is clearly tagged and TTS returns a valid silent WAV.
- `LLM_PROVIDER=openai_compatible` with `LLM_BASE_URL`, `LLM_MODEL`, and optional `LLM_API_KEY` enables assistive extraction and explanations through an OpenAI-compatible endpoint. Output is schema-validated; unknown or PII fields are dropped or rejected. Invalid output is retried once, then degrades with `degraded=true` and a follow-up question.
- System prompts forbid eligibility decisions. `/evaluate` always uses `app/rules_engine/`.
- No citizen profiles, Aadhaar, PAN, bank account numbers, phone numbers, or IP addresses are stored in the database. Unknown/PII profile keys fail with HTTP 422, and validation errors never echo rejected values.
- Feedback free text rejects Aadhaar, PAN, bank-account, and Indian mobile-number patterns.
- Help-center seeds publish only the official CM Helpline 1076. District welfare offices are flagged `needs_verification: true` with no invented phone numbers or addresses; only standard Google Maps search URLs are provided.
- `SENTRY_DSN` is optional and requires the `sentry` extra; when enabled it runs with `send_default_pii=False` and `traces_sample_rate=0.0`.
- No secrets belong in source code or client bundles.

## Verification

From the repository root:

```powershell
python -m pytest
ruff check apps/api
python apps/api/scripts/export_openapi.py
```

Expected: `69 passed` (53 Phase 2 + 11 Phase 1 rules-engine + 5 schema contract tests), `All checks passed!`, and `docs/openapi.json` rewritten. `--validate` reports all 5 schemes and 35 embedded profiles valid within 180 days; `--accuracy-report` reports 35/35 exact matches. The Vitest parity suite runs `--parity-dump` to compare full results with TypeScript for every seeded case in `en` and `hi`.
