# Central scheme records (`schemes/central`)

This directory holds Rules-as-Code YAML records for **Central Government schemes**. Phase 0 contains this policy only; no scheme YAML has been seeded yet. The normative record contract is [`packages/rules-schema/scheme.schema.json`](../../packages/rules-schema/scheme.schema.json).

## Scope

- `level: central`, `state: ALL`.
- Use this folder for schemes run by Central ministries, departments, statutory bodies, or Central schemes delivered through state machinery.
- A state-funded top-up to a Central scheme belongs in that state's folder as a separate record with its own source and ID. Do not merge state-specific facts into a Central record.

## YAML contribution rules

1. **One scheme per file.** Name the file `<id>.yaml`, using lowercase ASCII kebab-case that matches the record's `id`. File example: `schemes/central/<id>.yaml`.
2. **Plain, portable YAML.** UTF-8, LF line endings, two-space indentation, YAML 1.2, no custom tags. Anchors and aliases are discouraged because records are consumed as plain data by Python and JavaScript tooling.
3. **Exact contract keys.** Use only the keys and enum values in `scheme.schema.json`. Unknown keys are rejected. Keep IDs stable after publication; never reuse an old ID for a different scheme.
4. **Draft first.** New or uncertain records must set `needs_verification: true`. Only a reviewer other than the author may flip it to `false`, and only after citations, rules, translations, and QA cases are checked.
5. **Version every change.** Start at `1.0.0` and bump the semantic version whenever a fact, rule, document, URL, amount, or citation changes.
6. **Localized copy.** Every localized map requires `en`. Before `needs_verification` becomes `false`, include `hi` and `ta` for `title`, `summary`, `benefit_summary`, and `who_is_it_for`. Rule-clause reasons require English and Hindi by schema; add Tamil reasons when available. Other Scheduled Languages use their `languages.json` codes.
7. **Amounts and stacking.** `estimated_annual_benefit_inr` must be an annual value stated or directly calculable from the official source, or `null`. Never sum unrelated components or invent an estimate. `mutually_exclusive_with` lists scheme IDs that exist in this repository (or are added in the same pull request); use `[]` when there are no known conflicts.
8. **Documents and steps.** List only documents named by the official source. `note` may explain where to get a document, but must never ask users to upload or enter Aadhaar, PAN, bank account, or phone numbers. Application steps must be concrete, offline-readable, and point to official channels only.
9. **Safety note.** Every record needs a non-empty `safety_note`. Include the baseline warning that no one should pay money, share an OTP, or share Aadhaar or bank details to apply, plus any scheme-specific caution.

## Deterministic rules and embedded QA

- `eligibility_rules` is the only source of eligibility truth and must be a pure JSON Logic object over profile fields. No prose rules, no runtime code, no time or randomness, no external data, no language-model judgment.
- `rule_clauses` are atomic explanations over one profile field each. Each clause's `field` must appear in its `condition`; the evaluator checks for missing/null fields before evaluating it. The conjunction of clause conditions must be logically equivalent to `eligibility_rules`.
- Only use the cross-language JSON Logic operator subset approved for both evaluators. If an operator is not implemented identically in Python and TypeScript, it cannot be used.
- Provide at least five `test_cases` covering: a fully eligible profile (`ELIGIBLE`), an exact boundary value, missing information (`NEED_MORE_INFO` with `expected_missing_fields`), a readiness-only gap (`LIKELY` where applicable), and at least two ineligible variations (`NOT_ELIGIBLE`). Keep `needs_verification: true` until review; it is copied as a provisional-data warning and does not change the status. Profiles must contain only the non-PII fields in `profile.schema.json`.
- A contributor changing a rule must add or update a test case that fails on the old rule.

## Citation rules

- `source_url` must be the most specific **official** source for the scheme's eligibility, benefit, documents, and deadlines: a ministry or department page, scheme guidelines, a Gazette notification, or an official order on a Government of India domain (for example a `gov.in` or `nic.in` host) or a domain controlled by the responsible Central body.
- `official_url` must be the official application page. If applications are offline only, link the official scheme page that describes the process.
- Never cite news articles, blogs, coaching sites, aggregators, Wikipedia, social media posts, or another copy of YojanaSetu. Do not cite a URL that has not been opened and read.
- Quote the exact scheme name, benefit amount, eligibility text, order number, and order date from the source in the pull-request description so a reviewer can check them.
- `helpline` and `deadlines` must match the source. If the source publishes neither, write `"Not published on the official source"` (with the verified date in mind); never invent a number or assert that a scheme is "always open" unless the source says so.
- `last_verified` is the date a reviewer actually opened and confirmed the source, not the date the pull request was opened.
- If any fact is uncertain, unreachable, translated without a source check, or awaiting a reviewer, keep `needs_verification: true` and explain why in the pull request.

## 180-day freshness policy

- A record is **current** while `last_verified` is 0-150 days old, **due soon** at 151-180 days, and **stale** once more than 180 calendar days have passed.
- Stale records must not be labelled verified or current. The PWA and API must show a stale notice with `last_verified` and treat outcomes as provisional; loaders must exclude stale records from verified counts and default "eligible" messaging.
- The data steward named in `owner` is responsible for re-opening the official source before day 180. Re-verification means reading the source, updating any changed facts, rules, and test cases, and setting `last_verified` to the actual review date. Never bump `last_verified` without reading the source.
- If re-verification fails, set `needs_verification: true`, record the concern in the pull request, and keep the record visible as provisional rather than deleting it silently.
- Change-monitor alerts are a prompt for human review, never proof that a scheme is current.

## Review checklist for contributors

- [ ] File is in `schemes/central/`, named `<id>.yaml`, valid against `scheme.schema.json`
- [ ] Official `source_url` and `official_url` opened and quoted in the pull request
- [ ] `last_verified` is the real review date and is within 150 days on merge
- [ ] Rules and clauses are pure JSON Logic and logically equivalent
- [ ] At least five QA cases cover eligible, boundary, missing, and ineligible outcomes
- [ ] Core-language copy is complete or `needs_verification` remains `true`
- [ ] No PII fields, invented facts, invented URLs, or invented amounts
- [ ] Safety note is present and specific enough for the scheme
