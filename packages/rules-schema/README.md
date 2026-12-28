# `@yojanasetu/rules-schema` contracts

Canonical data contracts, language registry, fixtures, and validation tests for YojanaSetu. All schemas use **JSON Schema Draft 2020-12**.

## Files

| File | Purpose |
| --- | --- |
| `profile.schema.json` | Non-PII citizen profile; all 20 fields optional and nullable; `additionalProperties: false` |
| `scheme.schema.json` | Complete scheme record: metadata, localized copy, JSON Logic rules, clauses, documents, steps, citations, freshness, safety note, and 5+ QA cases |
| `evaluation-result.schema.json` | Shared result contract for the Python and TypeScript evaluators |
| `languages.json` | English plus all 22 Scheduled Languages with scripts, BHASHINI codes, speech hints, direction, and tier |
| `fixtures/sample-profile.json` | Valid non-PII profile |
| `fixtures/sample-scheme.json` | Synthetic scheme marked `needs_verification: true`; not a real scheme |
| `tests/test_schemas.py` | Phase 0 contract tests |

## Profile contract

- Never add Aadhaar, PAN, bank account, phone, OTP, or password fields. The schema rejects unknown properties on purpose.
- Bank and DBT readiness are represented only by `has_bank_account` and `is_dbt_enabled` booleans.
- Partial intake is valid: an empty object and an all-null object both pass. Empty strings are not used as missing values; omit the key or use `null`.

## Scheme contract

- Eligibility truth is `eligibility_rules`, a pure JSON Logic object. Language models, RAG, and translation output never feed eligibility.
- `rule_clauses` explain the result. Each clause tests exactly one profile `field` with a JSON Logic `condition`; evaluators check that the field is present and non-null before evaluating. Reasons are reviewed text (`pass_reason_en`, `fail_reason_en`, `pass_reason_hi`, `fail_reason_hi`).
- Clause conditions must be logically equivalent to `eligibility_rules`. Both Phase 1 engines evaluate the clauses, and every embedded QA case is checked by Python, TypeScript, and the cross-language parity test.
- `test_cases.profile` embeds the same strict, non-PII profile shape as `profile.schema.json` so each scheme file validates on its own. A contract test keeps the field sets in sync.
- Every fact, URL, amount, helpline, and deadline must come from the official source cited in `source_url`. Anything uncertain stays `needs_verification: true`.

### Deterministic status semantics

| Status | Meaning |
| --- | --- |
| `NOT_ELIGIBLE` | At least one required clause conclusively fails; this takes precedence even when other clauses are `MISSING` |
| `ELIGIBLE` | Every clause passes; `confidence` is `1.0` |
| `LIKELY` | No clause failed, at least one clause is `MISSING`, at least 70% of clauses passed, and every missing field is a secondary/readiness field (`has_bank_account`, `is_dbt_enabled`, or `district`); `confidence` is passed/total rounded half-up to two decimals |
| `NEED_MORE_INFO` | No clause failed, at least one clause is `MISSING`, and the `LIKELY` conditions are not met; `confidence` is passed/total rounded half-up to two decimals |

`needs_verification` is copied onto every result as a provisional-data warning and never changes the deterministic status. `confidence` is a deterministic completeness and coverage score from the rules engine, not a model probability. The zero-coercion tri-state semantics are pinned in ADR-007 and implemented identically in Python and TypeScript; shared vectors cover every seeded QA case in `en` and `hi`.

## Language registry

`languages.json` is the single source of truth for locale metadata:

- 23 entries: `en` plus the 22 languages listed in the Eighth Schedule of the Constitution of India.
- `tier: "core"` for `en`, `hi`, and `ta`; `tier: "lazy"` for the other 20 entries.
- `rtl: true` for the registry's Perso-Arabic entries: Kashmiri (`ks`), Sindhi (`sd`), and Urdu (`ur`).
- `bhashini_code` follows BHASHINI's published language codes. `web_speech_code` is a BCP 47 hint; browsers do not support speech recognition for every tag, so callers must feature-detect and always offer text input.
- New locales or script changes are registry edits, not route changes.

## Freshness

A scheme is current only while `last_verified` is within 180 days. The data policy is defined in `schemes/central/README.md` and `schemes/up/README.md`. Schema validation checks the date format; CI and loaders enforce age.

## Verify

From the repository root:

```powershell
pytest packages/rules-schema/tests/test_schemas.py
```

Expected: `5 passed`. On Windows, use `python -m pytest ...` if `pytest` is not on `PATH`.

## Versioning

Schema `$id` values are URNs pinned to schema version `1.0.0` (`urn:yojanasetu:schema:<name>:1.0.0`). Breaking contract changes require a new version and an ADR in `docs/DECISIONS.md`. Editorial clarifications that do not change accepted data may keep the version.
