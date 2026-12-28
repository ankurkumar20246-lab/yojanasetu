# yojanasetu-api

Phase 0 placeholder for the optional YojanaSetu backend, built with Python 3.11+ and FastAPI.

## Planned scope

- Deterministic Python JSON Logic evaluator that mirrors `@yojanasetu/rules-engine` and returns the shared `evaluation-result` contract.
- Validated scheme catalog loaded from the Rules-as-Code repository under `schemes/`.
- Optional adapters for BHASHINI speech and translation, assistive language-model extraction, and official-source change monitoring.
- SQLite with an in-memory cache for local development; PostgreSQL, Redis, and Celery workers in Docker or production.
- Alembic migrations and Pydantic v2 request/response models.

## Boundaries

- Eligibility is never delegated to a language model, RAG index, or translation service.
- The default configuration stores no citizen profiles server-side. When a client explicitly calls the evaluation API, profile payloads are processed transiently and must never be written to logs, analytics, or error reports.
- No adapter is mandatory for offline use. Missing credentials leave adapters disabled and the deterministic local path intact.
- No secrets belong in source code or client bundles.

## Local setup (from Phase 1 onward)

Dependencies are declared in `pyproject.toml`, but Phase 0 intentionally contains no application code or tests and does not require installing them.

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
```

Planned checks once code exists:

```powershell
ruff check .
pytest
```
