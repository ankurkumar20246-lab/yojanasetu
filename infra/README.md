# Infrastructure (placeholder)

This directory will hold Docker and Compose definitions for optional self-hosted deployments. **No container files exist in Phase 0.**

## Development stays container-free

The default developer path needs no Docker, PostgreSQL, or Redis:

- `USE_SQLITE=true` with a local SQLite file.
- `MOCK_MODE=true` so no external provider is required.
- In-memory cache instead of Redis.
- Deterministic rules evaluation with bundled scheme snapshots.

## Planned Compose topology

| Service | Purpose | Default in local dev |
| --- | --- | --- |
| `web` | Build and serve the static offline PWA | Not needed; dev server runs on the host |
| `api` | FastAPI service, Python rules engine, validated scheme imports | Not needed; SQLite and mock mode on the host |
| `worker` | Celery worker for change monitoring and optional assistive extraction | Disabled |
| `postgres` | Persistent catalog, review state, and optional account data | Replaced by SQLite |
| `redis` | Cache and Celery broker | Replaced by in-memory cache |

## Deployment rules to preserve

- Compose is opt-in. A missing `.env` file must never prevent the local SQLite and offline PWA paths from working.
- Only the public web origin and API port are exposed. PostgreSQL, Redis, and worker metrics stay on the internal network.
- Containers run as non-root users with read-only root filesystems where practical, pinned image versions, and health checks.
- Secrets come from environment variables or Docker secrets, never baked into images. `.env` stays ignored by Git.
- Logs must not contain profile payloads, voice transcripts, uploaded documents, or provider credentials.
- Database volumes hold no citizen PII by default. Any future optional account data needs a retention and deletion design approved under `docs/PRIVACY.md`.
- Windows contributors use PowerShell-safe commands; no Unix-only shell syntax in root scripts.

Container definitions, migrations, and health checks are added in the phase that introduces the API and worker, not in Phase 0.
