# YojanaSetu (योजना सेतु)

YojanaSetu is an open-source, offline-first, voice-first web application that helps people in India discover government welfare schemes they may qualify for, understand why, prepare the documents they need, and apply through official channels.

**Status:** Phase 0 (foundation and contracts), Phase 1 (deterministic rules core), and Phase 2 (FastAPI backend, SQLite/PostgreSQL persistence, mock-first adapters, integration tests) are complete. Phase 3 (React frontend and offline PWA) has not started, so there is no citizen-facing application yet.

> YojanaSetu is an independent civic-tech project. It is not a government portal and is not affiliated with any government department. Always confirm scheme details on the official source linked in each scheme record.

The initial data scope is **Central Government schemes** and **Uttar Pradesh state schemes**.

## Principles

- **Offline first.** Eligibility discovery, explanations, document checklists, and saved profiles will work without a network connection.
- **Deterministic eligibility.** Rules are JSON Logic, evaluated identically in Python and TypeScript with the tri-state zero-coercion semantics pinned in ADR-007. Language models never decide eligibility.
- **Zero-PII by default.** Profiles never contain Aadhaar numbers, bank account numbers, PAN, or phone numbers. Unknown keys are rejected by schema.
- **Voice first and multilingual.** English, Hindi, and Tamil are the core languages. The full registry covers English and all 22 Scheduled Languages, with the rest loaded lazily.
- **Evidence over assertion.** Every scheme needs an official citation, a verification date, a safety note, and embedded QA cases. Draft records stay `needs_verification: true` until a human reviews the source.
- **Freshness is enforced.** Scheme records older than 180 days are treated as stale, not silently current.

## Repository layout

```text
yojanasetu/
├── apps/
│   ├── api/                  # yojanasetu-api: FastAPI service, rules engine, SQLAlchemy/Alembic DB, adapters, CLI, tests
│   └── web/                  # @yojanasetu/web: offline PWA placeholder (Phase 3)
├── packages/
│   ├── rules-engine-ts/      # @yojanasetu/rules-engine: isomorphic TypeScript evaluator
│   └── rules-schema/         # JSON Schemas, language registry, fixtures, contract tests
├── schemes/
│   ├── central/              # Central scheme YAML records and contribution rules
│   └── up/                   # Uttar Pradesh scheme YAML records and contribution rules
├── docs/                     # Architecture, ADRs, privacy, risks, phase tracker
├── infra/                    # Docker/Compose placeholder
├── .editorconfig
├── .env.example
├── .gitignore
├── pytest.ini                # Root pytest paths and third-party warning filters
├── package.json              # Root workspace manifest for @yojanasetu/* packages
└── package-lock.json         # Workspace dependency lock (dev tooling only)
```

## What exists now

| Area | What exists |
| --- | --- |
| Contracts | Draft 2020-12 schemas for citizen profiles, scheme records, and evaluation results; language registry with 23 languages |
| Python engine | `apps/api/app/rules_engine/`: YAML loader and schema/freshness checks, tri-state evaluator, batch summary, accuracy metrics, CLI |
| Backend API | `apps/api/app/`: FastAPI `/api/v1` endpoints for catalog, evaluation, intake extraction, explanations, voice, feedback, help centers, and aggregate analytics; OpenAPI export at `docs/openapi.json` |
| Persistence and adapters | Synchronous SQLAlchemy 2.0 models with Alembic `0001_initial` (SQLite default, PostgreSQL opt-in); mock-first BHASHINI and language-model adapters with deterministic fallbacks; zero-PII feedback, help centers, and aggregate counters |
| TypeScript engine | `packages/rules-engine-ts/src/`: matching `evaluateScheme` and `evaluateAll`, strict types, build output |
| Seed records | 5 draft YAML schemes (2 Central, 3 Uttar Pradesh), each with English/Hindi copy, rules, clauses, documents, online/offline steps, safety note, and 7 QA cases (35 total) |
| Verification | 69 pytest tests (including 53 backend integration tests), ruff lint, Vitest tests, and a cross-language parity test over every seeded QA case in `en` and `hi` |
| Documentation | Architecture, eleven ADRs, privacy notes, risk register, OpenAPI contract, and Phase 0-7 tracker with Phase 2 completion evidence and Phase 3 entry criteria |

### Seeded draft schemes

All five records have `needs_verification: true` and need a named human review before production use. Several use conservative non-PII proxies where the official rule depends on area, category, or an official beneficiary list; those caveats are stated in each record.

| File | Level | Official URL |
| --- | --- | --- |
| `schemes/central/pm-kisan.yaml` | Central | https://pmkisan.gov.in/ |
| `schemes/central/pm-jay.yaml` | Central | https://pmjay.gov.in/ |
| `schemes/up/up-vriddhavastha-pension.yaml` | Uttar Pradesh | https://sspy-up.gov.in/ |
| `schemes/up/up-kanya-sumangala.yaml` | Uttar Pradesh | https://mksy.up.gov.in/ |
| `schemes/up/up-post-matric-scholarship.yaml` | Uttar Pradesh | https://scholarship.up.gov.in/ |

## Verify locally

Requirements: Python 3.11+, Node.js 22+, and Git. No database server, Redis, Docker, account, or external provider is required.

From the repository root on Windows PowerShell:

```powershell
python -m pip install "fastapi>=0.115,<1.0" "uvicorn>=0.30,<1.0" "pydantic>=2.7,<3.0" "pydantic-settings>=2.4,<3.0" "SQLAlchemy>=2.0,<3.0" "alembic>=1.13,<2.0" "httpx>=0.27,<1.0" "PyYAML>=6.0,<7.0" "jsonschema>=4.22,<5.0" "pytest>=8.0,<10.0" "ruff>=0.6,<1.0"
npm install
python -m pytest
ruff check apps/api
python apps/api/scripts/export_openapi.py
```

Expected: **69 passed** (53 Phase 2 backend + 11 Phase 1 rules engine + 5 Phase 0 contract tests), `All checks passed!`, and `docs/openapi.json` regenerated. The backend uses temporary SQLite databases in tests and mock adapters by default; no environment variables are needed.

Run the API locally (optional; the offline PWA will not require it):

```powershell
Set-Location apps/api
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
Set-Location ../..
```

The API serves OpenAPI docs at `http://127.0.0.1:8000/docs` and stores only zero-PII feedback, seeded help centers, and aggregate counters in `yojanasetu.db`.

Run the TypeScript checks from `packages/rules-engine-ts`:

```powershell
Set-Location packages/rules-engine-ts
npm run typecheck
npm test
npm run build
Set-Location ../..
```

Expected: typecheck and build pass, and Vitest reports **47 passed** across 2 files, including parity for all 70 `(scheme, test_case, language)` outputs.

Run the Python CLI from `apps/api`, or from the root with `PYTHONPATH` set:

```powershell
Set-Location apps/api
python -m app.rules_engine.cli --validate
python -m app.rules_engine.cli --accuracy-report
Set-Location ../..
```

The parity test discovers Python as `python` on Windows, `python3` elsewhere, or via the `PYTHON` environment variable.

## Deterministic evaluation in brief

- Each atomic clause returns `PASS`, `FAIL`, or `MISSING`. Absent, `null`, `"unknown"`, and `"UNKNOWN"` field values are `MISSING`.
- `null`/missing values are never coerced to zero or false. `null < 2` is `MISSING`.
- Any `FAIL` gives `NOT_ELIGIBLE`; otherwise all `PASS` gives `ELIGIBLE` (`confidence = 1.0`); otherwise `LIKELY` when at least 70% passed and only `has_bank_account`, `is_dbt_enabled`, or `district` are missing; otherwise `NEED_MORE_INFO`.
- `needs_verification` is copied metadata and drives a provisional-data warning; it does not change the deterministic status.
- Batch totals do not double-count mutually exclusive `ELIGIBLE`/`LIKELY` schemes; each connected conflict group contributes its largest non-null estimate once.

Full semantics are in [ADR-007](docs/DECISIONS.md#adr-007-tri-state-zero-coercion-evaluation-model).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Architectural decisions](docs/DECISIONS.md)
- [Privacy and DPDP alignment notes](docs/PRIVACY.md)
- [Risk register](docs/RISKS.md)
- [OpenAPI contract](docs/openapi.json)
- [Phase 0-7 progress tracker](docs/PROGRESS.md)
- [Schema package notes](packages/rules-schema/README.md)
- [TypeScript rules engine notes](packages/rules-engine-ts/README.md)
- [Python API and rules engine notes](apps/api/README.md)

## Privacy and safety

- Do not enter Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords anywhere in YojanaSetu. The profile schema has no field for them and rejects unknown keys.
- Never pay an agent or share an OTP to apply for a government scheme. YojanaSetu only points to official sources and never collects application fees.
- The offline PWA path uses browser storage and no external services. The optional backend stores no citizen profiles, identifiers, or IP addresses; it keeps only aggregate counters, seeded help centers, and zero-PII feedback. Optional adapters remain disabled unless explicitly configured.
- Draft scheme facts must be checked on the linked official source before relying on them.

## License

An open-source license has not been selected yet. Do not redistribute this repository until a license is added.
