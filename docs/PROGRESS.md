# Progress tracker

**Current phase:** Phase 1 complete
**Next phase:** Phase 2, not started
**Last updated:** 2026-12-28

Only Phases 0 and 1 are approved by this document. Scopes for Phases 2-7 are planning outlines; each phase must be confirmed at its boundary, and sessions stop at the end of the current phase for review.

## Phase tracker

| Phase | Scope | Status | Exit gate |
| --- | --- | --- | --- |
| **0** | Foundation and canonical contracts | **Complete** | Monorepo scaffold; Draft 2020-12 schemas; language registry; fixtures; 5/5 contract tests passing; architecture, ADR, privacy, risk, and progress docs; single Phase 0 commit |
| **1** | Deterministic rules core | **Complete** | Tri-state zero-coercion spec pinned in ADR-007; Python and TypeScript evaluators agree on every seeded `(scheme, test_case)` pair in `en` and `hi`; five validated Central/UP YAML seeds with 35 QA cases; Python, TypeScript, parity, and build gates green |
| **2** | Scheme data pipeline and initial seed | Not started | YAML loader plus CI gates for schema, QA, citation fields, and 180-day freshness; reviewed seed records for Central and Uttar Pradesh with owners and verification dates |
| **3** | Offline PWA foundation and intake | Not started | Installable offline PWA shell; encrypted Dexie storage; non-PII guided intake; bundled scheme snapshot; en/hi/ta interface; one-tap deletion with automated tests |
| **4** | Discovery, explainability, and action plan | Not started | Ranked matches; passed/failed reasons; missing-field prompts; document checklists and application steps; benefit stacking and conflict display; print-safe views |
| **5** | Voice and multilingual access | Not started | Voice intake and read-aloud with browser fallback; opt-in BHASHINI adapter; lazy loading for non-core languages; verified right-to-left layouts for `ks`, `sd`, `ur` |
| **6** | Optional backend, assistive extraction, and change monitor | Not started | FastAPI catalog/evaluation endpoints; PostgreSQL, Redis, and Celery Compose stack; consent-gated candidate extraction with confirmation; change-monitor review queue; no PII in logs |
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

## Phase 2 entry criteria

Phase 2 (scheme data pipeline and initial seed) does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 1 sign-off.** A maintainer has reviewed ADR-007, the Python and TypeScript engines, the five draft YAML records, and the 35-case accuracy/parity results, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 1 commit exists, and the Phase 1 verification table above passes from a fresh checkout after installing Python packages (`PyYAML`, `jsonschema`, `pytest`) and workspace dev dependencies (`npm install` at the root).
3. **Phase 2 scope frozen in writing.** The agreed scope is limited to the scheme data pipeline, CI gates, and reviewed seed records for Central and Uttar Pradesh. FastAPI endpoints, PWA UI, provider adapters, and change-monitor jobs remain out of scope.
4. **Contract change control.** Any change to the profile, scheme, or evaluation-result schema shape requires an ADR and schema version bump. Editorial clarifications follow the existing versioning policy in `packages/rules-schema/README.md`.
5. **Toolchain decision recorded.** Python 3.11+ with `PyYAML`, `jsonschema`, and `pytest`; Node.js 22+ with TypeScript, Vitest, and `yaml`; Windows PowerShell-compatible commands; no paid service required.
6. **Seed review owners named.** Each seeded scheme has a named human data steward responsible for opening the official source, quoting the relevant order or guideline, correcting draft proxies (income ceilings, category-specific rules, exclusions, benefit amounts, helplines, deadlines), and deciding whether `needs_verification` can become `false`. The current `owner` value is a placeholder and is not sufficient for Phase 2 exit.
7. **Equivalence and gate plan written.** Phase 2 will define and enforce clause-to-`eligibility_rules` logical equivalence, schema validation for YAML, embedded QA profile validation, citation checks, 180-day freshness in CI, and both-engine QA parity. Add or update a failing-then-passing vector for every rule change.
8. **Phase 2 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 2 in progress with its agreed scope. No Phase 3 task may be merged during Phase 2.

## Working agreement

- One phase or sub-phase per session, followed by the verification gate and review.
- A phase is complete only when its exit gate above is met and recorded here with a verification result.
- Do not start Phase 2 as part of Phase 1 close-out.
