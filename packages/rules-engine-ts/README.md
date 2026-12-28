# @yojanasetu/rules-engine

Isomorphic, dependency-light ESM evaluator used by the YojanaSetu offline PWA and by Node.js parity tests. It implements the same tri-state zero-coercion model as the Python engine in `apps/api` (ADR-007).

## Public API

```ts
import { evaluateAll, evaluateScheme } from "@yojanasetu/rules-engine";
import type { EvaluationScheme, Profile } from "@yojanasetu/rules-engine";

const profile: Profile = { age: 35, occupation: "farmer", has_bank_account: true };
const one = evaluateScheme(profile, scheme, "en");
const summary = evaluateAll(profile, schemes, "hi");
```

- `evaluateScheme(profile, scheme, lang = "en")` returns the shared `evaluation-result` shape with status, deterministic confidence, passed/failed reasons, sorted unique missing fields, benefit estimate, conflict IDs, citation metadata, and `needs_verification`.
- `evaluateAll(profile, schemes, lang = "en")` returns `{ results, total_estimated_annual_benefit_inr }`. Results sort by `ELIGIBLE`, `LIKELY`, `NEED_MORE_INFO`, `NOT_ELIGIBLE`, then `scheme_id`. Active (`ELIGIBLE`/`LIKELY`) schemes linked through `mutually_exclusive_with` are flagged symmetrically, and each connected conflict group contributes only its largest non-null annual benefit.
- `evaluateClause`, `evaluateJsonLogic`, `isJsonNumber`, `isMissingValue`, `SECONDARY_FIELDS`, and `RuleExpressionError` are exported for tests and higher layers.
- Source is split into `src/json_logic.ts` (tri-state expression and clause semantics), `src/evaluator.ts` (status, reasons, conflicts, and benefit totals), and `src/types.ts` (shared contracts).

## Semantics

- Operators: `and`, `or`, `!`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `in`, `var`.
- A clause is `MISSING` when its `field` is absent, `null`, `"unknown"`, or `"UNKNOWN"`; its condition is not evaluated.
- Comparisons with missing/null operands return `MISSING`, never coerced `true`/`false`. `null < 2` is `MISSING`.
- `and`/`or` use strong Kleene three-valued logic; `!` preserves `MISSING`. Equality is type-strict and ordered comparisons require numbers.
- Any `FAIL` gives `NOT_ELIGIBLE`; otherwise all `PASS` gives `ELIGIBLE` (`confidence = 1.0`); otherwise at least 70% passed with only `has_bank_account`, `is_dbt_enabled`, or `district` missing gives `LIKELY`; otherwise `NEED_MORE_INFO`. Confidence is passed/total rounded half-up to two decimals.
- `lang = "hi"` emits Hindi clause reasons; every other language falls back to English.
- `needs_verification` is copied metadata and never changes status.

## Scripts

Run from `packages/rules-engine-ts`:

```powershell
npm install
npm run typecheck
npm test
npm run build
```

- `typecheck`: strict TypeScript checks for source and tests.
- `test`: Vitest evaluation, edge-case, seed QA, and Python/TypeScript parity suites. Expected: 47 passed across 2 files.
- `build`: emits `dist/` (ignored by Git) with declarations and source maps.

The parity test loads all five YAML files from `schemes/`, runs every embedded case in `en` and `hi` through TypeScript, invokes the Python CLI parity dump (`python` on Windows, `python3` elsewhere, or `PYTHON` if set), and asserts exact equality of status, confidence, missing fields, reasons, and the full result object.

## Hard constraints

- No network calls, DOM access, storage access, wall-clock time, or randomness inside rule evaluation.
- No arbitrary JavaScript evaluation; scheme rules are data, not code.
- No language-model calls or model-generated explanations. Reasons come from reviewed `rule_clauses`.
- No scheme fact is inferred at runtime; output copies citation and freshness metadata from the scheme record.
- `yaml` is a test/dev dependency only; the built evaluator has no runtime dependencies.
