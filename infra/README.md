# Infrastructure: Docker and CI

Container and CI definitions are optional self-hosting and verification aids. Local
development still needs no Docker, PostgreSQL, Redis, or environment variables:

- `USE_SQLITE=true` with a local SQLite file.
- `MOCK_MODE=true` so no external provider is required.
- In-memory rate limiting and mock-first adapters.
- Deterministic rules evaluation with the bundled scheme snapshot.

## Files

| Path | Purpose |
| --- | --- |
| `apps/api/Dockerfile` | Multi-stage `python:3.12-slim` image; installs runtime dependencies plus `psycopg[binary]`, runs as UID 10001, runs `alembic upgrade head` then Uvicorn on port 8000, healthchecks `GET /api/v1/health` |
| `apps/web/Dockerfile` | Multi-stage `node:22-alpine` build to unprivileged `nginxinc/nginx-unprivileged:1.27-alpine`; serves the production PWA on port 8080 |
| `apps/web/nginx.conf` | SPA fallback, cache policy, strict CSP and hardening headers, `/api/` reverse proxy to `api:8000` |
| `docker-compose.yml` | `api` + `web` by default (SQLite volume), plus optional `postgres` service behind the `postgres` profile |
| `.dockerignore` | Keeps the repository-root build context free of secrets, dependencies, caches, and build outputs |
| `scripts/check_scheme_freshness.py` | 180-day scheme freshness guard used locally and in CI |
| `.github/workflows/ci.yml` | Python lint/tests, TS rules-engine tests, freshness guard, web checks/build, Docker build validation |

Both images use the repository root as their build context because the API reads
`schemes/` and `packages/rules-schema/`, and the web build compiles them plus the
TypeScript rules-engine workspace.

## Quick start

From the repository root:

```powershell
# Default: SQLite + mock adapters, all data stays local
docker compose up --build

# Web PWA (nginx): http://localhost:8080
# API + OpenAPI docs: http://localhost:8000/docs
# Health through the web proxy: http://localhost:8080/api/v1/health
```

Stop with `docker compose down`; add `-v` to delete the SQLite/PostgreSQL volumes.

### Optional PostgreSQL profile

The default stack is zero-dependency SQLite. PostgreSQL is opt-in and stays off
the published ports:

```powershell
$env:USE_SQLITE = "false"
$env:DATABASE_URL = "postgresql+psycopg://yojanasetu:yojanasetu@postgres:5432/yojanasetu"
docker compose --profile postgres up --build
```

```bash
# Bash equivalent
USE_SQLITE=false \
DATABASE_URL=postgresql+psycopg://yojanasetu:yojanasetu@postgres:5432/yojanasetu \
  docker compose --profile postgres up --build
```

The API waits for a healthy `postgres` service, then its entrypoint runs
`alembic upgrade head` before starting Uvicorn. `DATABASE_URL` must use the
`postgresql+psycopg://` driver; the image already includes `psycopg[binary]`.
Override `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` (or the whole
`DATABASE_URL`) for anything beyond local use. Values can live in an untracked
`.env` file, which Compose loads automatically for `${VAR:-default}` interpolation.

## Services and ports

| Service | Image/build | Published port | Notes |
| --- | --- | --- | --- |
| `api` | `apps/api/Dockerfile` | `${API_PORT:-8000}` -> 8000 | Non-root UID 10001; writable `/data` volume for SQLite; mock mode and SQLite by default |
| `web` | `apps/web/Dockerfile` | `${WEB_PORT:-8080}` -> 8080 | Nginx alpine, non-root; static PWA + `/api/` proxy to `api:8000`; built with `VITE_API_BASE_URL=/` so API calls are same-origin |
| `postgres` | `postgres:17-alpine` | none (internal only) | Profile `postgres`; named `postgres_data` volume; `pg_isready` healthcheck |

Container image build arguments for `web` (defaults shown):

| Argument | Default | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/` | `/` normalises to an empty base in `apps/web/src/services/api.ts`, so API calls go to the same origin and hit nginx's `/api/` proxy |
| `VITE_VOICE_BACKEND` | empty | Set to `bhashini` to try the optional voice backend before browser speech |

## Runtime settings

The API container reads the same variables as local runs (`apps/api/app/config.py`).
Defaults baked into the image and Compose: `MOCK_MODE=true`, `USE_SQLITE=true`,
`DATABASE_URL=sqlite:////data/yojanasetu.db`, `RATE_LIMIT_PER_MINUTE=60`, and
`ADMIN_API_TOKEN=dev-admin-token`. The admin token default is for local use only;
set a strong value before exposing the API. Never commit real credentials or
secrets.

## Web serving and caching

- `/assets/*` (hashed Vite chunks, including lazy locale bundles): `Cache-Control: public, max-age=31536000, immutable`.
- `/sw.js` and `/index.html`: `Cache-Control: no-cache`, so the service worker and app shell update promptly.
- Unknown paths fall back to `/index.html` for client-side routes (`/results`, `/schemes/:slug`, ...).
- `/api/` is proxied to `http://api:8000` with the `/api/` prefix preserved.
- Every response carries `Content-Security-Policy`, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  and a restrictive `Permissions-Policy`. The CSP allows `'self'` scripts, inline
  styles (for the checklist progress bar width), same-origin connections, and the
  local API origins for non-proxied builds.

## CI, freshness, and local checks

`.github/workflows/ci.yml` runs on pushes and pull requests to `main`, on a weekly
Monday 03:15 UTC schedule (so the freshness guard fires even without a push), and
on manual dispatch:

1. `python-api`: `ruff check apps/api` and `python -m pytest -q`.
2. `rules-engine-ts`: Python parity dependencies, `npm ci`, and `npm --prefix packages/rules-engine-ts test`.
3. `scheme-freshness`: `python scripts/check_scheme_freshness.py`.
4. `web`: TypeScript check, Vitest + axe tests, production build, and checks that `dist/sw.js` and `dist/manifest.webmanifest` exist.
5. `docker`: Compose config validation for the default and postgres profile, both image builds, and a smoke test of the Compose stack (health via nginx proxy, SPA fallback, headers, cache policy).

The freshness guard scans `schemes/**/*.yaml` and reads `last_verified` (or
`metadata.last_verified`). It exits with code 1 when any record is older than 180
days, lacks a valid `YYYY-MM-DD` date, or is dated in the future:

```powershell
python scripts/check_scheme_freshness.py
python scripts/check_scheme_freshness.py --root . --today 2026-12-31
```

## Deployment rules to preserve

- Compose is opt-in. A missing `.env` file must never prevent the local SQLite
  and offline PWA paths from working.
- `npm run dev`, `npm test`, and `npm run build` in `apps/web` still need zero
  environment variables outside these optional container/CI paths.
- Only the web origin and API port are published; PostgreSQL stays on the
  internal network. Secrets come from environment variables or untracked `.env`,
  never baked into images.
- Containers run as non-root users with `no-new-privileges` and health checks.
- Logs must not contain profile payloads, voice transcripts, uploaded documents,
  or provider credentials.
- Database volumes hold no citizen PII by default; the browser remains the only
  place profile answers are stored.
- Scripts stay cross-platform: Windows contributors use PowerShell-safe commands
  and the repository has no Unix-only npm scripts.
