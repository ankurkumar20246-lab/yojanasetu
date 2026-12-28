# Progress tracker

**Current phase:** Phase 0 complete
**Next phase:** Phase 1, not started
**Last updated:** 2026-12-28

Only Phase 0 is approved by this document. Scopes for Phases 1-7 are planning outlines; each phase must be confirmed at its boundary, and sessions stop at the end of the current phase for review.

## Phase tracker

| Phase | Scope | Status | Exit gate |
| --- | --- | --- | --- |
| **0** | Foundation and canonical contracts | **Complete** | Monorepo scaffold; Draft 2020-12 schemas; language registry; fixtures; 5/5 contract tests passing; architecture, ADR, privacy, risk, and progress docs; single Phase 0 commit |
| **1** | Deterministic rules core | Not started | Python and TypeScript evaluators agree on every golden vector; missing-field and compound-rule semantics pinned; clause/overall-rule equivalence validator and status precedence frozen; shared result contract conformance |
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
- **Scope guard:** no application code, scheme data, database, container, Node dependency, or external service was introduced in Phase 0.
- **Commit:** the staged Phase 0 tree is committed immediately after verification as `chore(phase-0): scaffold YojanaSetu monorepo, schemas, language registry, and docs`. The hash is available with `git log -1 --format=%H`.

## Files created in Phase 0

All paths are relative to the repository root.

```text
.editorconfig
.env.example
.gitignore
README.md
apps/api/README.md
apps/api/pyproject.toml
apps/web/README.md
apps/web/package.json
docs/ARCHITECTURE.md
docs/DECISIONS.md
docs/PRIVACY.md
docs/PROGRESS.md
docs/RISKS.md
infra/README.md
package.json
packages/rules-engine-ts/README.md
packages/rules-engine-ts/package.json
packages/rules-schema/README.md
packages/rules-schema/evaluation-result.schema.json
packages/rules-schema/fixtures/sample-profile.json
packages/rules-schema/fixtures/sample-scheme.json
packages/rules-schema/languages.json
packages/rules-schema/profile.schema.json
packages/rules-schema/scheme.schema.json
packages/rules-schema/tests/test_schemas.py
schemes/central/README.md
schemes/up/README.md
```

## Phase 1 entry criteria

Phase 1 does not begin until every item below is true and recorded in the review thread or issue tracker.

1. **Phase 0 sign-off.** A maintainer has reviewed this repository, the three schemas at version `1.0.0`, the `LIKELY` semantics for unverified records, and the 180-day freshness policy, with no unresolved blocking comment.
2. **Clean verified baseline.** The working tree is clean on `main`, the Phase 0 commit exists, and `pytest packages/rules-schema/tests/test_schemas.py` passes 5/5 from a fresh checkout (after installing `jsonschema` and `pytest`).
3. **Phase 1 scope frozen in writing.** The agreed scope is: Python and TypeScript JSON Logic evaluators, the approved operator subset, missing/null and compound `and`/`or` semantics, deterministic confidence formula, status precedence, clause-to-overall-rule equivalence validation, and a shared golden-vector runner. UI work, real scheme seeding, and provider adapters are out of scope.
4. **Contract change control.** Either `evaluation-result.schema.json` is consumed unchanged, or any required change has its own ADR and schema version bump before coding starts. Profile and scheme contracts remain at `1.0.0` unless explicitly revised by ADR.
5. **Toolchain decision recorded.** Python 3.11+ environment and Node.js 22+ toolchain are available; the package manager and TypeScript test runner for `@yojanasetu/rules-engine` are chosen and written into the Phase 1 plan. No paid service may be required.
6. **Initial golden-vector corpus exists as a written plan.** Vectors cover the five `sample-scheme.json` cases plus exact boundaries, null versus missing, every approved operator, compound `and`/`or` with missing fields, and clause text assembly. Each vector names the scheme, profile, expected status, reasons, missing fields, and expected confidence behavior.
7. **Named reviewers.** A rules reviewer and a code reviewer are named for Phase 1. Privacy or legal questions from `docs/PRIVACY.md` may remain open, but none may be triggered by Phase 1, which processes no real citizen data and calls no provider.
8. **Phase 1 started explicitly.** `docs/PROGRESS.md` is updated to show Phase 1 in progress with its agreed scope link. No Phase 2 task may be merged during Phase 1.

## Working agreement

- One phase or sub-phase per session, followed by the verification gate and review.
- A phase is complete only when its exit gate above is met and recorded here with a verification result.
- Do not start Phase 1 as part of Phase 0 close-out.
