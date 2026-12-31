# YojanaSetu

YojanaSetu is an open-source, offline-first, voice-first web application that helps people in India discover government welfare schemes they may qualify for, understand why, prepare the documents they need, and apply through official channels.

**Status:** v1.0 — Phases 0–7 complete (foundation, deterministic rules core, FastAPI backend, React PWA, voice/PWA storage, Family Mode and What-If Simulator, 20-scheme catalogue with admin/Q&A/monitoring, Docker/CI, Playwright E2E, and security/release documentation).

> YojanaSetu is an independent civic-tech project. It is not a government portal and is not affiliated with any government department. Always confirm scheme details on the official source linked in each scheme record.

## Overview

- **Offline-first citizen PWA** in `apps/web`: React 19 + TypeScript + Vite 8, installable Workbox PWA, route-level code splitting, browser-evaluated eligibility, guided intake, voice controls, document checklist, Family Mode, What-If Simulator, Nearby Help and reminders.
- **Shared deterministic rules engine**: the Python engine in `apps/api/app/rules_engine` and the TypeScript package in `packages/rules-engine-ts` implement the same tri-state, zero-coercion JSON Logic model with 100% parity across every seeded scheme QA case. Language models never decide eligibility.
- **Optional FastAPI backend** in `apps/api`: scheme catalogue, evaluation, intake extraction, explanations, voice adapter contracts, zero-PII feedback, help centers, privacy-preserving aggregate counters, a token-guarded admin rule portal, human-gated change monitor, deterministic cited Q&A, public read-only API, and mock messaging webhooks. It is never required for offline use.
- **Rules-as-Code catalogue**: 20 schema-validated YAML schemes — 10 Central and 10 Uttar Pradesh — across 10 categories, with 147 embedded QA cases, English/Hindi copy, official citations, safety notes, and a 180-day verification policy.
- **Zero-PII by default**: profiles contain no Aadhaar, PAN, bank account, phone, or other identifiers. Citizen data lives only in the browser in encrypted Dexie/IndexedDB storage (Web Crypto AES-GCM 256 with non-extractable device keys); the optional backend stores no citizen profiles.
- **Multilingual and accessible**: core UI and scheme copy in `en`, `hi`, and `ta` with a 23-language registry (English plus all 22 Scheduled Languages), English fallback notices, right-to-left readiness, easy-read/low-literacy mode, low-bandwidth mode, font scaling, 44px+ touch targets, and axe-core accessibility tests.
- **Editorial design system**: the OpenDesignMD-derived [DESIGN.md](DESIGN.md) defines the warm-paper palette, typography, contrast, and flat stationery visual rules implemented in `apps/web`.

## Architecture

```text
Citizen device (primary, offline)              Optional backend (self-hosted or local)
┌─────────────────────────────────────┐       ┌────────────────────────────────────┐
│ apps/web — React 19 + Vite PWA      │       │ apps/api — FastAPI /api/v1         │
│  - lazy-loaded routes + Suspense    │       │  - Python rules engine (parity)    │
│  - i18next en/hi/ta + 23 languages  │       │  - SQLAlchemy 2.0 + Alembic        │
│  - Dexie/IndexedDB + Web Crypto     │       │  - SQLite default / PostgreSQL     │
│  - Workbox service worker + manifest│       │  - mock-first BHASHINI/LLM adapters│
│  - @yojanasetu/rules-engine (TS)    │       │  - admin portal, change monitor,   │
│  - bundled scheme snapshot (JSON)   │       │    cited Q&A, public API, bots     │
└──────────────────┬──────────────────┘       └─────────────────┬──────────────────┘
                   │                                            │
                   └──────────── shared contracts ──────────────┘
       packages/rules-schema (JSON Schema 2020-12, languages.json)
       schemes/{central,up}/*.yaml (Rules-as-Code source of truth)
       scripts/check_scheme_freshness.py + .github/workflows/ci.yml
```

### Components

| Path | Responsibility |
| --- | --- |
| `apps/web` | Citizen PWA. Routes: `/` onboarding, `/intake`, `/voice`, `/results`, `/checklist`, `/family`, `/help`, `/reminders`, `/ask`, `/admin`, `/schemes/:slug`. Encrypted Dexie storage, Workbox offline precache, print/export, zero-PII sharing. |
| `apps/api` | Optional FastAPI service, Python rules engine and CLI, SQLAlchemy models and Alembic migrations, mock-first adapters, admin/change-monitor/Q&A/public/messaging routers, tests. |
| `packages/rules-engine-ts` | Isomorphic TypeScript JSON Logic evaluator (`evaluateScheme`, `evaluateAll`) used by the PWA and parity tests. |
| `packages/rules-schema` | Canonical Draft 2020-12 schemas (`profile`, `scheme`, `evaluation-result`), `languages.json` (23 entries), fixtures, and schema contract tests. |
| `schemes/central`, `schemes/up` | 20 YAML scheme records (10 Central with `state: ALL`, 10 Uttar Pradesh with `state: UP`), plus contribution rules in each folder's `README.md`. |
| `scripts/check_scheme_freshness.py` | 180-day freshness guard (current 0–150 days, due soon 151–180, stale beyond 180). |
| `docs/` | Architecture, ADRs, privacy, risk register, security model, post-v1.0 roadmap, progress tracker, OpenAPI contract. |
| `Dockerfile`s, `docker-compose.yml`, `infra/` | Optional multi-stage non-root API/web images, Nginx SPA/cache/security headers, SQLite default and PostgreSQL profile. |

### Deterministic rules and parity

Eligibility is pure JSON Logic over strict, non-PII profile fields. Both engines follow the model pinned in [ADR-007](docs/DECISIONS.md#adr-007-tri-state-zero-coercion-evaluation-model):

- Atomic clauses return `PASS`, `FAIL`, or `MISSING`; absent, `null`, `"unknown"`, and `"UNKNOWN"` values are `MISSING` and are never coerced to zero or false.
- Any `FAIL` gives `NOT_ELIGIBLE`; all `PASS` gives `ELIGIBLE` with `confidence = 1.0`; otherwise readiness-only gaps with at least 70% passed give `LIKELY`; everything else is `NEED_MORE_INFO`.
- Batch totals are conflict-aware: mutually exclusive eligible/likely schemes are not double-counted.
- Every embedded QA case is evaluated by Python and TypeScript in `en` and `hi` and compared as complete result objects (294 parity evaluations across 20 schemes).

### Privacy, security, and accessibility

- **Profile schema**: 20 optional non-PII fields; `additionalProperties: false` rejects unknown keys such as Aadhaar or bank account numbers.
- **Local storage**: profile, household, checklist, feedback queue, and reminder data stay on-device in Dexie/IndexedDB; state is encrypted with AES-GCM 256 using non-extractable Web Crypto keys and a fresh IV per record. `localStorage`/`sessionStorage` are never used for profile answers.
- **Guards**: `containsSensitiveIdentifier` blocks Aadhaar-like 12-digit numbers, PAN, and Indian mobile numbers in free text, and the API rejects/redacts the same patterns. `ShareSheet` renders QR SVG through an allowlist instead of HTML injection.
- **Optional backend**: zero-PII tables only; `Cache-Control: no-store` by default; security headers and CSP; default dev admin token is refused outside local/test environments; SSRF validation and redirect checks protect the change monitor. See [docs/SECURITY.md](docs/SECURITY.md).
- **Accessibility**: semantic landmarks, labelled controls, visible focus, 44px minimum touch targets, WCAG 2.2 AA contrast, reduced-motion support, logical CSS properties for RTL, and Vitest + `vitest-axe` coverage with zero critical/serious violations.
- **i18n**: all user-facing strings live in `apps/web/src/i18n/locales/{en,hi,ta}.json`; other Scheduled Languages show English with a visible notice.

## Repository layout

```text
yojanasetu/
├── apps/
│   ├── api/                  # FastAPI service, Python rules engine, Alembic, adapters, tests
│   └── web/                  # React + TypeScript PWA (Vite, Workbox, Dexie, i18n, e2e)
├── packages/
│   ├── rules-engine-ts/      # TypeScript JSON Logic evaluator + parity tests
│   └── rules-schema/         # JSON Schemas, languages.json, fixtures, contract tests
├── schemes/
│   ├── central/              # 10 Central Government scheme YAML records + contribution rules
│   └── up/                   # 10 Uttar Pradesh scheme YAML records + contribution rules
├── scripts/
│   └── check_scheme_freshness.py
├── docs/                     # ARCHITECTURE, DECISIONS (ADR-001..034), PRIVACY, RISKS, SECURITY, ROADMAP, PROGRESS, openapi.json
├── infra/                    # Docker/CI notes
├── .github/workflows/ci.yml  # Python, TS engine, freshness, web, Playwright E2E, Docker jobs
├── DESIGN.md                 # OpenDesignMD-derived visual source of truth
├── docker-compose.yml        # Optional local stack (SQLite default, PostgreSQL profile)
├── playwright.config.ts      # Root entrypoint for `npx --prefix apps/web playwright test`
├── package.json              # npm workspaces for apps/web and packages/rules-engine-ts
└── package-lock.json
```

## Local quickstart

Requirements: **Python 3.11+**, **Node.js 22+**, npm, and Git. No database server, Redis, Docker, account, or environment variables are required for the default local path.

### Windows PowerShell

```powershell
# From the repository root: install dependencies and build the TS rules engine
python -m pip install -e "apps/api[dev]"
npm install
npm --prefix packages/rules-engine-ts run build

# Optional FastAPI backend (run in its own terminal; SQLite + mock adapters)
Set-Location apps/api
python -m alembic upgrade head
python -m uvicorn app.main:create_app --factory --reload --port 8000

# TS rules engine checks (from the repository root, in another terminal)
npm --prefix packages/rules-engine-ts run typecheck
npm --prefix packages/rules-engine-ts test

# Citizen web app dev server (from the repository root; http://localhost:5173)
npm --prefix apps/web run dev
```

### Linux / macOS

```bash
# From the repository root: install dependencies and build the TS rules engine
python3 -m pip install -e "apps/api[dev]"
npm install
npm --prefix packages/rules-engine-ts run build

# Optional FastAPI backend (run in its own terminal; SQLite + mock adapters)
cd apps/api
python3 -m alembic upgrade head
python3 -m uvicorn app.main:create_app --factory --reload --port 8000

# TS rules engine checks (from the repository root, in another terminal)
npm --prefix packages/rules-engine-ts run typecheck
npm --prefix packages/rules-engine-ts test

# Citizen web app dev server (from the repository root; http://localhost:5173)
npm --prefix apps/web run dev
```

Notes:

- The API serves OpenAPI docs at `http://127.0.0.1:8000/docs` and stores only zero-PII feedback, seeded help centers, aggregate counters, and rule-governance records in SQLite (`apps/api/yojanasetu.db`). The web app works fully offline against its bundled snapshot without the API.
- `npm --prefix apps/web run dev` runs `sync-data` first and starts Vite on port 5173. For the production build and service worker, run `npm --prefix apps/web run build` then `npm --prefix apps/web run preview` (`http://localhost:4173`).
- Optional environment variables: `VITE_API_BASE_URL` (defaults to `http://127.0.0.1:8000`), `VITE_VOICE_BACKEND=bhashini`, and the server-side settings documented in `infra/README.md` / `docs/SECURITY.md`. Never commit secrets.
- Regenerate the bundled browser snapshot at any time with `npm --prefix apps/web run sync-data` (from `apps/web`: `npm run sync-data`).

## Docker Compose (optional)

The default stack runs the API and web containers with **SQLite and mock adapters**, with no external services:

```bash
docker compose up --build
```

- Web PWA: `http://localhost:8080`
- API and OpenAPI docs: `http://localhost:8000/docs` (or through Nginx at `http://localhost:8080/api/v1/health`)
- Stop and keep volumes: `docker compose down`; delete volumes too: `docker compose down -v`

### Optional PostgreSQL profile

PostgreSQL stays on the internal network behind the `postgres` profile. Set the database URL explicitly so the API turns off SQLite, then start the profile:

**Windows PowerShell**

```powershell
$env:USE_SQLITE = "false"
$env:DATABASE_URL = "postgresql+psycopg://yojanasetu:yojanasetu@postgres:5432/yojanasetu"
docker compose --profile postgres up --build
```

**Linux / macOS**

```bash
USE_SQLITE=false \
DATABASE_URL=postgresql+psycopg://yojanasetu:yojanasetu@postgres:5432/yojanasetu \
  docker compose --profile postgres up --build
```

The API entrypoint runs `alembic upgrade head` before Uvicorn starts. Override `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and `ADMIN_API_TOKEN` through an untracked `.env` or environment variables for anything beyond local use. Both images are multi-stage and run as non-root users; Nginx adds SPA fallback, strict CSP/security headers, revalidation for the shell/service worker, and immutable caching for hashed assets. See [infra/README.md](infra/README.md) for ports, build arguments, and service details.

## Verification commands

Run these from the repository root after installing the Python and Node dependencies. The same gates run in CI (`python-api`, `rules-engine-ts`, `scheme-freshness`, `web`, `e2e`, and `docker` jobs in `.github/workflows/ci.yml`).

| Check | Command | Expected on v1.0 |
| --- | --- | --- |
| Python lint | `python -m ruff check apps/api scripts/check_scheme_freshness.py` | All checks passed |
| Scheme freshness | `python scripts/check_scheme_freshness.py` | 20 checked, 20 fresh, 0 due soon, 0 stale, 0 invalid |
| Python tests | `python -m pytest -q` | 102 passed |
| TS rules engine + Python parity | `npm --prefix packages/rules-engine-ts test` | 2 files, 159 passed (294 parity evaluations) |
| Web typecheck | `npx --prefix apps/web tsc --noEmit` | Pass, exit code 0 |
| Web unit + accessibility | `npm --prefix apps/web test -- --run` | 14 files, 93 passed (Vitest, Testing Library, `vitest-axe`) |
| Web production build | `npm --prefix apps/web run build` | Pass; entry chunk `135.50 kB` gzip; emits `dist/sw.js` and `dist/manifest.webmanifest` |
| Playwright E2E | `npx --prefix apps/web playwright test` | 4 passed (Chromium) |

Before the first E2E run, install the browser once with `npx --prefix apps/web playwright install chromium` (on CI: `npx playwright install --with-deps chromium`). E2E starts the built preview server automatically; run the web build first. To refresh the OpenAPI contract after API changes, run `python apps/api/scripts/export_openapi.py`.

## Contributing a scheme

Scheme data is **Rules-as-Code**. The full contract lives in `packages/rules-schema/scheme.schema.json`, `packages/rules-schema/profile.schema.json`, and the folder policies in [`schemes/central/README.md](schemes/central/README.md) and [`schemes/up/README.md`](schemes/up/README.md).

### Adding or updating a YAML scheme

1. **Pick the right folder**: `schemes/central/<id>.yaml` for Central schemes (`level: central`, `state: ALL`), or `schemes/up/<id>.yaml` for Uttar Pradesh schemes (`level: state`, `state: UP`). Never merge a state top-up into a Central record or duplicate a purely Central scheme in `up/`.
2. **Use the exact schema**: one UTF-8, LF, two-space-indented YAML file per scheme; filename matches the record `id` (lowercase ASCII kebab-case). Unknown keys and enum values outside `scheme.schema.json` are rejected. Keep IDs stable after publication and bump the semantic version on any fact, rule, document, URL, amount, or citation change.
3. **Follow the data rules**:
   - `eligibility_rules` is pure JSON Logic using only the cross-language operator subset (`and`, `or`, `!`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `in`, `var`). `rule_clauses` must each test one profile field and be logically equivalent to `eligibility_rules`.
   - Profiles contain only the non-PII fields in `profile.schema.json`; never add or request Aadhaar, PAN, bank account, phone, OTP, or password fields.
   - Include `en` and `hi` localized copy (with `ta` for verified `title`, `summary`, `benefit_summary`, and `who_is_it_for`), a specific `safety_note`, official `source_url`, official `official_url`, documents/steps drawn only from the official source, and an annual benefit value only when stated or directly calculable (otherwise `null`).
   - Start new or uncertain records with `needs_verification: true`. Only a reviewer other than the author may set it to `false`, after checking citations, rules, translations, and QA cases. Never cite news, blogs, aggregators, or unread URLs.
4. **Include at least 5 test cases**: cover a fully eligible profile (`ELIGIBLE`), an exact boundary value, missing information (`NEED_MORE_INFO` with `expected_missing_fields`), a readiness-only gap (`LIKELY` where applicable), and at least two ineligible variations (`NOT_ELIGIBLE`). Add or update a test case whenever a rule changes so the old rule would fail.
5. **Respect the 180-day freshness policy**: `last_verified` is the date a reviewer actually opened and verified the official source. Records are current at 0–150 days, due soon at 151–180 days, and stale after 180 days; stale records must not be presented as verified. CI runs `scripts/check_scheme_freshness.py` on every push/PR plus the weekly Monday schedule. Never bump `last_verified` without reading the source.
6. **Sync and verify**:

```bash
npm --prefix apps/web run sync-data
python scripts/check_scheme_freshness.py
python -m pytest -q
npm --prefix packages/rules-engine-ts test
npm --prefix apps/web test -- --run
npm --prefix apps/web run build
```

`sync-data` (or `cd apps/web && npm run sync-data`) compiles every YAML record, `packages/rules-schema/languages.json`, and the seeded help centers into `apps/web/src/generated/`. The Python tests validate schema and embedded QA cases; the TS Vitest suite runs full Python/TS parity for every QA case in `en` and `hi`; the web tests verify the bundled snapshot; the freshness script blocks stale `last_verified` dates. Include the exact official wording/order numbers you checked in the pull request description.

### Code and documentation contributions

- Keep `npm run dev`, `npm test`, and `npm run build` in `apps/web` working with zero environment variables; optional providers must degrade silently to the deterministic path.
- Add new UI strings to `en.json`, `hi.json`, and `ta.json` in parity, and extend Vitest + axe coverage for new surfaces or dialogs.
- Keep TypeScript strict (no `any` or disabled strict flags) and split large modules rather than growing monolithic files.
- Do not send profile answers, uploaded files, or voice data to a server unless the user explicitly configures and consents to an optional provider. No tracking cookies or telemetry.
- Record architectural changes as ADRs in [docs/DECISIONS.md](docs/DECISIONS.md) and keep [docs/SECURITY.md](docs/SECURITY.md) current.
- Use cross-platform Node/npm and Python commands; avoid Unix-only shell syntax in scripts.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Architectural decisions (ADR-001 through ADR-034)](docs/DECISIONS.md)
- [Design system (OpenDesignMD)](DESIGN.md)
- [Security model and OWASP review](docs/SECURITY.md)
- [Privacy and DPDP alignment](docs/PRIVACY.md)
- [Risk register](docs/RISKS.md)
- [Post-v1.0 roadmap](docs/ROADMAP.md)
- [Progress tracker](docs/PROGRESS.md)
- [OpenAPI contract](docs/openapi.json)
- [Infrastructure and Docker notes](infra/README.md)
- Component notes: [API](apps/api/README.md), [web app](apps/web/README.md), [rules schema](packages/rules-schema/README.md), [TypeScript rules engine](packages/rules-engine-ts/README.md)
- Scheme policies: [Central](schemes/central/README.md), [Uttar Pradesh](schemes/up/README.md)

## Privacy and safety

- Never enter Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords anywhere in YojanaSetu. The profile schema has no field for them, and free-text guards reject common identifier patterns.
- Never pay an agent or share an OTP to apply for a government scheme. YojanaSetu only points to official sources and never collects application fees.
- Answers, household members, checklist progress, reminders, and queued feedback stay in this browser (Dexie/IndexedDB encrypted with AES-GCM where Web Crypto is available). One-tap **Delete my data** clears them; Assisted CSC Mode keeps citizen data in memory only and clears it on **Next Citizen (Reset)**.
- The optional backend stores no citizen profiles, identifiers, or IP addresses. Optional BHASHINI, LLM, and messaging providers are disabled by default and degrade to local behaviour.
- Draft scheme facts must be checked on the official source linked in each record before relying on them.

## License

An open-source license has not been selected yet. Do not redistribute this repository until a license is added.
