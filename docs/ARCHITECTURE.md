# Architecture

**Status:** Design baseline updated through Phase 2. Contracts, both rules engines, and the optional FastAPI backend (SQLite/PostgreSQL models, Alembic migration, mock-first adapters, zero-PII feedback/help-center/aggregate storage) exist. The React PWA, voice UI, and container stack described below are implemented in later phases.

YojanaSetu has one product promise that shapes every technical choice: a citizen with a low-end phone and no reliable network must be able to find schemes, understand why they qualify, and know what to do next without any server deciding on their behalf. The system therefore has two execution paths that share one rules format:

1. **Offline PWA (primary):** React, Dexie over encrypted IndexedDB, and the TypeScript rules engine. Complete eligibility discovery works with no network.
2. **Optional FastAPI backend:** Python rules engine with exact parity, scheme ingestion, adapters, and stores. It is required for nothing in the offline path.

A Git repository of reviewed YAML records is the source of truth for scheme facts and rules. A change monitor watches official sources and opens review work; it never edits published rules automatically.

## System diagram

```mermaid
flowchart LR
  subgraph Client["Offline PWA — React + Dexie + TS Rules Engine"]
    UI["React UI<br/>touch + voice intake"]
    IDB[("Dexie / encrypted IndexedDB<br/>non-PII profiles + scheme bundle")]
    TSE["@yojanasetu/rules-engine<br/>TypeScript JSON Logic evaluator"]
    UI --> IDB
    IDB --> TSE
    TSE --> UI
  end

  subgraph Backend["FastAPI backend — optional, local by default"]
    API["FastAPI API"]
    PYE["Python rules engine<br/>parity with TypeScript"]
    ADP["BHASHINI adapter<br/>optional LLM adapter"]
    DB[("SQLite (dev) / PostgreSQL (prod)<br/>schemes + review state; no citizen PII by default")]
    CACHE[("In-memory cache (dev) / Redis (prod)")]
    RAG["RAG index<br/>assistive context only"]
    API --> PYE
    API --> DB
    API --> CACHE
    API --> ADP
    ADP --> RAG
    RAG --> DB
  end

  subgraph Rules["Rules-as-Code Git repository"]
    SCHEMA["packages/rules-schema<br/>Draft 2020-12 contracts"]
    DATA["schemes/central + schemes/up<br/>YAML, clauses, QA cases, citations"]
    CI["CI gates<br/>schema, QA parity, 180-day freshness"]
    SCHEMA --> CI
    DATA --> CI
  end

  CM["Change Monitor<br/>official-source checks"] -->|"change alerts + review tasks"| CI
  CM -->|"flags records for re-verification"| DATA
  CI -->|"release snapshot bundled with PWA"| IDB
  DATA <-->|"validated import / review metadata (no citizen PII)"| API
  UI <-->|"optional HTTPS; consent-gated; no PII by default"| API
```

## Component responsibilities

| Component | Responsibility | Explicit non-responsibility |
| --- | --- | --- |
| Offline PWA (`apps/web`) | Guided intake in core languages, local profile storage, scheme browsing, result explanations, document checklists, print/offline access | Deciding eligibility in UI code; collecting identifiers or payments |
| TypeScript rules engine (`packages/rules-engine-ts`) | Pure JSON Logic evaluation, missing-field detection, reason assembly, result shaping | Network, storage, DOM, clock, randomness, language-model calls |
| Canonical contracts (`packages/rules-schema`) | Profile, scheme, evaluation-result schemas; language registry; fixtures; schema tests | Scheme facts; runtime policy |
| FastAPI service (`apps/api`) | Optional `/api/v1` evaluation, scheme catalog, intake extraction, grounded explanations, voice adapters, zero-PII feedback, seeded help centers, and aggregate-only analytics | Being required for offline eligibility; logging profile payloads; storing citizen profiles or identifiers |
| BHASHINI adapter | Optional speech-to-text, text-to-speech, and translation for voice-first flows | Eligibility decisions; persisting voice data by default |
| Optional LLM adapter | Assistive extraction of candidate profile fields from user-supplied text or documents for confirmation | Eligibility decisions, rule authoring, official copy generation without review |
| RAG index | Retrieval of reviewed explanatory passages for assistive help | Adding facts, changing status, overriding reasons or citations |
| Rules-as-Code repository (`schemes/central`, `schemes/up`) | Reviewed scheme facts, deterministic rules, explanations, QA cases, citations, ownership, freshness | Storing citizen data |
| Change Monitor | Detects official-source changes and staleness, then queues human review | Auto-merging rule changes or claiming a scheme remains current |

## Data flows

### 1. Offline eligibility evaluation

1. The PWA loads a release snapshot of schema-validated schemes and `languages.json` from the local app bundle or IndexedDB.
2. The citizen answers intake questions. Only non-PII profile fields are written to encrypted IndexedDB. No profile is sent to a server by default.
3. `@yojanasetu/rules-engine` runs in a Web Worker. For each scheme it checks clause fields for presence/null, evaluates the pure JSON Logic, and assembles an `evaluation-result` object.
4. The UI shows status, passed and failed reasons in the chosen locale, missing fields, documents, steps, official link, `last_verified`, and any stale or `needs_verification` warning.
5. Deleting data from the UI removes the profile and derived caches in one action (see `docs/PRIVACY.md`).

### 2. Rules-as-Code release

1. A contributor adds or edits one YAML scheme file with an official citation, verification date, rules, clauses, and at least five QA cases.
2. CI parses YAML, validates `scheme.schema.json`, checks clause/rule equivalence, runs the embedded QA cases through **both** engines, and enforces the 180-day freshness policy.
3. A second reviewer checks the official source and rules. Only then may `needs_verification` become `false`.
4. A release build bundles the approved scheme snapshot into the PWA. The optional API imports the same records with no schema translation.
5. The change monitor flags changed or stale sources. Flags create review work; they do not mutate published data.

### 3. Optional voice, translation, and extraction

- **Voice and translation:** Browser speech APIs are the default when available. If BHASHINI is configured and the citizen opts in, audio or text may be sent through the FastAPI adapter. If BHASHINI is unavailable, the UI falls back to browser speech, pre-translated static copy, or text input. Eligibility never depends on the adapter.
- **Assistive extraction:** If a language-model provider is explicitly configured, it may only propose candidate profile values. Its output is schema-validated, shown to the citizen, and saved only after explicit confirmation. The deterministic engine then evaluates the confirmed profile. Raw model output never enters evaluation.
- **RAG:** Retrieval supplies reviewed explanatory text for an assistive help surface. It cannot change status, reasons, benefit amounts, or citations.

## Determinism and parity

- **One rule format.** `eligibility_rules` and clause `condition` values are pure JSON Logic objects. No arbitrary JavaScript, Python, time-dependent logic, randomness, or I/O is allowed.
- **One operator subset.** Python and TypeScript implement the same documented operators with the same coercion rules. An operator unavailable in both engines cannot be used in scheme data.
- **Missing data is explicit.** Before evaluating a clause, the engine treats an absent, `null`, `"unknown"`, or `"UNKNOWN"` field as `MISSING`. Missing fields are reported in `missing_fields`; they are never silently treated as zero or false. Comparisons with missing operands return `MISSING`, and `and`/`or` use strong Kleene three-valued logic.
- **One result contract.** Both engines emit `evaluation-result.schema.json`. `confidence` is a deterministic completeness/coverage score, never a model probability. `needs_verification` is copied metadata and does not change status.
- **One status table.** `NOT_ELIGIBLE` (any clause fails) takes precedence; otherwise all `PASS` is `ELIGIBLE` with confidence `1.0`; otherwise at least 70% passed with only secondary/readiness fields missing is `LIKELY`, else `NEED_MORE_INFO`. Confidence is passed/total rounded half-up to two decimals. See ADR-007.
- **One shared corpus.** The Phase 1 engines evaluate every embedded scheme QA case in Python and TypeScript. A Vitest parity test compares every `(scheme, test_case)` pair in `en` and `hi`; any difference fails the build.

The tri-state precedence, zero-coercion rules, and keyword-level operator semantics are pinned by ADR-007 and shared Python/TypeScript tests.

## Trust boundaries and privacy

| Boundary | Default | Control |
| --- | --- | --- |
| Browser to network | Closed for profile, voice, and uploaded content | Features work offline; network use for personal data requires explicit opt-in and configuration |
| PWA to FastAPI | Optional | No telemetry or tracking cookies; HTTPS only outside localhost; no profile in URLs |
| FastAPI to model providers | Disabled | Adapter must be configured by the operator; no credentials in client code; fail closed to deterministic path |
| FastAPI logs and error reports | Metadata only | Scrub profile payloads, transcripts, documents, and secrets before logging or reporting |
| Scheme data to UI | Reviewed snapshot | Schema validation, official citation, `last_verified`, stale warnings, `safety_note` |
| Change Monitor to published data | Read-only alerts | Human review and pull request; no automatic rule edits |

YojanaSetu is not a government portal. The UI must identify it as an independent project, avoid government emblems, and link citizens to official sources for applications.

## Deployment topology

| Mode | Web | API and storage | External adapters |
| --- | --- | --- | --- |
| Local development (default) | Host dev server or static build with bundled scheme snapshot | Optional local FastAPI with SQLite, in-memory cache, `MOCK_MODE=true` | Off |
| Docker / self-hosted (optional) | Static PWA served from a container or CDN | FastAPI + PostgreSQL + Redis + Celery worker from `infra/` | Opt-in by environment |
| Offline citizen use | Installed PWA with cached scheme snapshot | Not contacted | Not needed |

The local path must work with zero environment variables. The API in `apps/api` already runs on SQLite with mock adapters and an in-memory rate limiter; the exported OpenAPI contract is `docs/openapi.json`. `infra/README.md` records the planned Compose topology; container definitions are not part of Phase 2.

## Related documents

- [Architectural decisions](DECISIONS.md)
- [Privacy and DPDP alignment](PRIVACY.md)
- [Risk register](RISKS.md)
- [Phase tracker](PROGRESS.md)
- [Scheme schema contract](../packages/rules-schema/README.md)
