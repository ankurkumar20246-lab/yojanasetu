# Uttar Pradesh scheme records (`schemes/up`)

This directory holds Rules-as-Code YAML records for **Uttar Pradesh state schemes** and state-funded top-ups. Phase 0 contains this policy only; no scheme YAML has been seeded yet. The normative record contract is [`packages/rules-schema/scheme.schema.json`](../../packages/rules-schema/scheme.schema.json).

## Scope

- `level: state`, `state: UP`.
- Use this folder for schemes funded and administered by Uttar Pradesh government departments, boards, corporations, or authorities, including UP-specific add-ons to Central schemes.
- A purely Central scheme stays in `schemes/central/` with `state: ALL`. If UP adds its own top-up, create a separate UP record with its own official source, ID, rules, and version.
- Do not add district-specific variants as separate records unless the official guidelines create a distinct scheme; express district or area restrictions through profile fields and rules instead.

## YAML contribution rules

1. **One scheme per file.** Name the file `<id>.yaml` with lowercase ASCII kebab-case matching the record's `id`. File example: `schemes/up/<id>.yaml`.
2. **Plain, portable YAML.** UTF-8, LF line endings, two-space indentation, YAML 1.2, no custom tags. Anchors and aliases are discouraged so Python and JavaScript loaders read identical data.
3. **Exact contract keys.** Use only keys and enum values from `scheme.schema.json`. Unknown keys are rejected. Keep IDs stable after publication and never reuse an ID.
4. **Draft first.** New or uncertain records set `needs_verification: true`. A reviewer other than the author flips it to `false` only after checking the official source, rules, translations, and QA cases.
5. **Version every change.** Start at `1.0.0`; bump the semantic version on any fact, rule, document, URL, amount, or citation change.
6. **Hindi and English source copy.** Take scheme names, benefit amounts, and eligibility wording from the official source. Where the source is Hindi-only, preserve the official Hindi name and provide a careful English rendering; note the translation in the pull request. Before `needs_verification` becomes `false`, include `hi` and `ta` for `title`, `summary`, `benefit_summary`, and `who_is_it_for`. Rule-clause reasons require English and Hindi by schema.
7. **UP-specific conditions.** Add state, district, area-type, land, income, category, or student conditions only when the official guidelines state them. Never assume a UP residency or domicile requirement that is not written in the source. Profile fields must stay non-PII.
8. **Amounts and stacking.** `estimated_annual_benefit_inr` must be an annual value stated or directly calculable from the official source, or `null`. Never invent an estimate. `mutually_exclusive_with` may reference Central or UP scheme IDs that exist in this repository (or are added in the same pull request); use `[]` when no official conflict is known.
9. **Documents and steps.** List only documents the official source requires. Never ask for Aadhaar, PAN, bank account, or phone numbers in `note`. Application steps must work offline, name the official channel, and avoid unverified office addresses.
10. **Safety note.** Include the baseline warning against paying money, sharing OTPs, or sharing Aadhaar or bank details, plus any scheme-specific caution. Do not use government emblems or imply that YojanaSetu is an official UP portal.

## Deterministic rules and embedded QA

- `eligibility_rules` is the only source of eligibility truth: a pure JSON Logic object over profile fields. Language models, translation services, and RAG output never decide eligibility.
- `rule_clauses` explain outcomes atomically. Each clause tests one profile `field`; its condition must reference that field, and evaluators check for a missing or null value before evaluating. The conjunction of clauses must be logically equivalent to `eligibility_rules`.
- Use only the JSON Logic operator subset implemented identically in the Python and TypeScript engines.
- Include at least five `test_cases`: all-rules-pass (`ELIGIBLE`), an exact boundary value, a non-secondary missing-field case (`NEED_MORE_INFO` with `expected_missing_fields`), a readiness-only gap (`LIKELY` where applicable), and at least two ineligible variations (`NOT_ELIGIBLE`). Keep `needs_verification: true` until review; it is copied as a provisional-data warning and does not change the status. Profiles must pass `profile.schema.json`.
- Add or update a test case whenever a rule changes.

## Citation rules

- `source_url` must be the most specific **official** Uttar Pradesh source for the scheme: a Government Order, Gazette notification, scheme guidelines, or department/authority page on a domain controlled by the Uttar Pradesh Government (for example `up.gov.in` or its subdomains) or the responsible state body. It must be reachable from an official UP portal.
- `official_url` must be the official application page or, for offline-only schemes, the official page describing where and how to apply.
- Never cite news portals, coaching sites, job aggregators, blogs, Wikipedia, social media, or YojanaSetu itself. Never cite a URL that has not been opened and read.
- Quote the order or notification number, date, scheme name, benefit, and eligibility wording from the source in the pull-request description. Where the official source is Hindi, quote the Hindi text as well.
- `helpline` and `deadlines` must come from the official source. If none is published, write `"Not published on the official source"`; never invent a number, date, or "always open" claim.
- `last_verified` is the date a reviewer actually opened and confirmed the source, not the date the pull request was opened.
- Uncertain facts, unverified translations, or unreachable sources keep `needs_verification: true` and are explained in the pull request.

## 180-day freshness policy

- `last_verified` is valid for 180 calendar days. Records are **current** at 0-150 days, **due soon** at 151-180 days, and **stale** after 180 days.
- Stale UP records must not be presented as verified or current. The PWA and API show a stale notice with `last_verified` and treat outcomes as provisional; verified counts exclude stale records.
- The `owner` named on the record must re-open the official source before day 180. If facts changed, update the YAML, rules, QA cases, and version together, then set `last_verified` to the actual review date. Never extend freshness without reading the source.
- If the source cannot be re-verified, set `needs_verification: true` and flag the record rather than silently deleting or extending it.
- Change-monitor alerts only trigger human review; they do not establish freshness.

## Review checklist for contributors

- [ ] File is in `schemes/up/`, named `<id>.yaml`, valid against `scheme.schema.json`
- [ ] `level` is `state` and `state` is `UP`; Central scheme duplicates are not added here
- [ ] Official UP `source_url` and `official_url` opened, quoted, and checked in Hindi/English as applicable
- [ ] `last_verified` is the real review date and is within 150 days on merge
- [ ] Rules and clauses are equivalent, deterministic JSON Logic
- [ ] At least five QA cases cover eligible, boundary, missing, and ineligible outcomes
- [ ] Core-language copy is complete or `needs_verification` remains `true`
- [ ] No PII fields, invented facts, invented URLs, or invented amounts
- [ ] Safety note is present and specific enough for the scheme
