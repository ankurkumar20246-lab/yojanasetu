# YojanaSetu (योजना सेतु)

YojanaSetu is an open-source, offline-first, voice-first web application that helps people in India discover government welfare schemes they may qualify for, understand why, prepare the documents they need, and apply through official channels.

**Status:** Phase 0 (foundation and contracts), Phase 1 (deterministic rules core), Phase 2 (FastAPI backend, SQLite/PostgreSQL persistence, mock-first adapters, integration tests), Phase 3 (React frontend, 23-language i18n, conversational intake, offline results, scheme detail, and accessibility tests), and Phase 4 (voice-first mode, Workbox offline PWA, encrypted Dexie storage with sync, document checklist, print/text exports, and zero-PII share) are complete. Phase 5 has not started.

> YojanaSetu is an independent civic-tech project. It is not a government portal and is not affiliated with any government department. Always confirm scheme details on the official source linked in each scheme record.

The initial data scope is **Central Government schemes** and **Uttar Pradesh state schemes**.

## Principles

- **Offline first.** Eligibility discovery, explanations, document checklists, voice controls, and saved profiles work without a network connection after the app shell is cached.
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
│   └── web/                  # @yojanasetu/web: React + TypeScript installable PWA (Vite, Workbox, Dexie, voice, 23-language i18n)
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
| Citizen web app | `apps/web/`: mobile-first React 19 + TypeScript + Vite + Tailwind installable PWA with onboarding (`/`), conversational intake (`/intake`), guided voice flow (`/voice`), deterministic browser results (`/results`), personalised document checklist (`/checklist`), and scheme detail with application helper and feedback (`/schemes/:slug`); in-browser rules evaluation; 23 selectable languages (native script) with lazy `en`/`hi`/`ta` bundles and RTL direction for Urdu/Sindhi/Kashmiri; Workbox offline precache and installable manifest; encrypted Dexie storage (AES-GCM 256) with one-way legacy migration, offline feedback sync, checklist persistence, and one-tap deletion; browser-first text-to-speech and speech recognition with English/Hindi commands and optional BHASHINI adapter; print CSS, `.txt` export, zero-PII WhatsApp/SMS/copy/inline-SVG-QR sharing; zero environment variables required |
| Seed records | 5 draft YAML schemes (2 Central, 3 Uttar Pradesh), each with English/Hindi copy, rules, clauses, documents, online/offline steps, safety note, and 7 QA cases (35 total); compiled into the web bundle at build time by `apps/web/scripts/sync-schemes.mjs` |
| Verification | 69 pytest tests (including 53 backend integration tests), ruff lint, 47 TypeScript rules-engine tests with cross-language parity, and 65 frontend Vitest tests across 8 files (storage/sync, voice, checklist/share, onboarding, farmer walkthrough, scheme detail, PII guardrails, and axe-core accessibility on six pages with zero critical/serious violations); production build emits manifest and Workbox service worker |
| Documentation | Architecture, nineteen ADRs (ADR-001 through ADR-019), privacy notes, risk register, OpenAPI contract, and Phase 0-7 tracker with Phase 4 completion evidence and Phase 5 entry criteria |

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

Run the API locally (optional; the offline PWA does not require it):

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

Run the citizen web app checks from `apps/web` (no environment variables needed):

```powershell
Set-Location apps/web
npm run dev        # http://localhost:5173, syncs schemes first
npm run sync-data
npx tsc --noEmit
npm test
npm run build
npm run preview    # http://localhost:4173
Set-Location ../..
```

Expected: `sync-data` reports 5 schemes and 23 languages, typecheck exits cleanly, Vitest reports **65 passed** across 8 files (including zero critical/serious axe violations on Onboarding, Intake, Results, Scheme Detail, Checklist, and Voice), and the production build emits the app bundle, lazy `hi` and `ta` locale chunks, `dist/manifest.webmanifest`, and the Workbox service worker `dist/sw.js` (14 precache entries, 734.60 KiB). `VITE_API_BASE_URL` is optional; without it the app runs fully offline and only calls an API if the user submits free text or feedback while a backend is reachable. `VITE_VOICE_BACKEND=bhashini` is also optional and falls back to browser speech. Use `npm run preview` (not `npm run dev`) to exercise the service worker and offline navigation fallback. See [apps/web/README.md](apps/web/README.md) for routes, encrypted Dexie storage, voice controls, print/share behavior, and the Phase 5 boundary.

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
- [Citizen web app notes](apps/web/README.md)

## Privacy and safety

- Do not enter Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords anywhere in YojanaSetu. The profile schema has no field for them and rejects unknown keys.
- Never pay an agent or share an OTP to apply for a government scheme. YojanaSetu only points to official sources and never collects application fees.
- The web app stores non-PII answers and preferences encrypted in this browser's IndexedDB (Dexie + Web Crypto AES-GCM 256 with a non-extractable device key; older browsers without Web Crypto are flagged as unencrypted), migrates and removes the Phase 3 `localStorage` keys on first boot, checks free-text and feedback inputs for Aadhaar-like 12-digit numbers, PAN, and mobile numbers before any request, and deletes all Dexie tables (including the device key), `localStorage`, and `sessionStorage` in one tap. Shared summaries, QR codes, and chat links exclude all profile answers; the Workbox cache holds only public app-shell assets. The optional backend stores no citizen profiles, identifiers, or IP addresses; it keeps only aggregate counters, seeded help centers, and zero-PII feedback. Optional adapters remain disabled unless explicitly configured.
- Draft scheme facts must be checked on the linked official source before relying on them.

## License

An open-source license has not been selected yet. Do not redistribute this repository until a license is added.
