# yojanasetu-api

Optional YojanaSetu backend package, built with Python 3.11+. Phase 1 implements the deterministic rules engine, scheme loader, accuracy metrics, and CLI. FastAPI endpoints and database models are deferred to later phases.

## Phase 1 modules

| Path | Purpose |
| --- | --- |
| `app/rules_engine/loader.py` | Loads all `schemes/**/*.yaml` / `.yml`, validates every record against `scheme.schema.json` and every embedded test profile against `profile.schema.json`, rejects duplicate IDs/slugs, and classifies 150/180-day freshness |
| `app/rules_engine/json_logic.py` | Tri-state zero-coercion JSON Logic expression evaluator and atomic clause state resolution |
| `app/rules_engine/evaluator.py` | Status precedence, confidence, reasons, missing fields, `evaluate_scheme`, and conflict-aware `evaluate_all` |
| `app/rules_engine/metrics.py` | Per-status precision/recall and exact-match accuracy over embedded QA cases |
| `app/rules_engine/cli.py` | `--validate`, `--accuracy-report`, and test-only `--parity-dump` commands |
| `tests/test_rules_engine.py` | Phase 1 unit, schema, freshness, conflict, accuracy, and edge-case tests |

## Deterministic engine

Eligibility is evaluated only from reviewed JSON Logic clauses. Language models, translation services, and RAG never decide eligibility. The exact tri-state model, status precedence, confidence rounding, conflict flags, and benefit total rules are pinned in `docs/DECISIONS.md` (ADR-007) and mirrored by `@yojanasetu/rules-engine`.

- Clauses evaluate to `PASS`, `FAIL`, or `MISSING`; absent, `null`, `"unknown"`, and `"UNKNOWN"` values are `MISSING`.
- Missing values are never coerced to zero or false. Comparisons with missing operands return `MISSING`.
- `and`/`or` use strong Kleene three-valued logic; equality is type-strict; ordered comparisons require numbers.
- Any `FAIL` gives `NOT_ELIGIBLE`; otherwise all `PASS` gives `ELIGIBLE` (`confidence = 1.0`); otherwise readiness-only gaps with at least 70% passed give `LIKELY`, else `NEED_MORE_INFO`.
- `needs_verification` is copied metadata and never changes deterministic status.

## Local checks (Windows PowerShell compatible)

Only `PyYAML`, `jsonschema`, and `pytest` are needed for Phase 1. The full `pyproject.toml` dependencies are reserved for later API phases.

```powershell
python -m pip install "PyYAML>=6.0,<7.0" "jsonschema>=4.22" "pytest>=8"

# From the repository root:
pytest apps/api/tests/test_rules_engine.py

# CLI from apps/api:
Set-Location apps/api
python -m app.rules_engine.cli --validate
python -m app.rules_engine.cli --accuracy-report
Set-Location ../..

# Or from the repository root:
$env:PYTHONPATH = "apps/api"
python -m app.rules_engine.cli --validate
python -m app.rules_engine.cli --accuracy-report
```

Expected `--validate` output: all 5 schemes and 35 embedded profiles validate and are within 180 days. Expected `--accuracy-report`: 100% precision and recall for each status and 35/35 exact matches. The Vitest parity suite runs `--parity-dump` to compare full results with TypeScript for every seeded case in `en` and `hi`.

A virtual environment is optional but recommended for later phases:

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
```

## Boundaries

- Phase 1 adds no FastAPI routes, Pydantic request/response models, SQLAlchemy models, or Alembic migrations.
- Eligibility is never delegated to a language model, RAG index, or translation service.
- The default configuration stores no citizen profiles server-side. When a later evaluation endpoint processes a profile payload, it must never write it to logs, analytics, or error reports.
- No adapter is mandatory for offline use. Missing credentials leave adapters disabled and the deterministic local path intact.
- No secrets belong in source code or client bundles.
