# @yojanasetu/rules-engine

Phase 0 placeholder for the TypeScript eligibility evaluator used by the offline PWA.

## Planned scope

- Pure, dependency-light ESM package that runs in browsers, Web Workers, and Node.js tests.
- Evaluates the documented JSON Logic operator subset with the same semantics as the Python engine in `apps/api`.
- Checks rule-clause field presence before evaluation so missing profile fields are reported deterministically instead of being coerced to zero or false.
- Builds the shared `evaluation-result` contract: status, deterministic confidence, passed and failed reasons in the requested locale, missing fields, benefit estimate, conflict IDs, and source metadata.
- Consumes schemas from `packages/rules-schema` and passes the same golden vectors as the Python evaluator.

## Hard constraints

- No network calls, DOM access, storage access, wall-clock time, or randomness inside rule evaluation.
- No arbitrary JavaScript evaluation; scheme rules are data, not code.
- No language-model calls or model-generated explanations. Reasons come from reviewed `rule_clauses`.
- No scheme fact is inferred at runtime; output copies citation and freshness metadata from the scheme record.

## Status

No source code, tests, or dependencies exist in Phase 0. Public API and exports will be defined in Phase 1 alongside the Python parity implementation.
