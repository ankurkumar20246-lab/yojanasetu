# YojanaSetu (योजना सेतु)

YojanaSetu is an open-source, offline-first, voice-first web application that helps people in India discover government welfare schemes they may qualify for, understand why, prepare the documents they need, and apply through official channels.

**Status:** Phase 0 (foundation and contracts) is complete. Phase 1 has not started. There is no citizen-facing application code yet.

> YojanaSetu is an independent civic-tech project. It is not a government portal and is not affiliated with any government department. Always confirm scheme details on the official source linked in each scheme record.

The initial data scope is **Central Government schemes** and **Uttar Pradesh state schemes**.

## Principles

- **Offline first.** Eligibility discovery, explanations, document checklists, and saved profiles work without a network connection.
- **Deterministic eligibility.** Rules are JSON Logic, evaluated identically in Python and TypeScript. Language models never decide eligibility.
- **Zero-PII by default.** Profiles never contain Aadhaar numbers, bank account numbers, PAN, or phone numbers. Unknown keys are rejected by schema.
- **Voice first and multilingual.** English, Hindi, and Tamil are the core languages. The full registry covers English and all 22 Scheduled Languages, with the rest loaded lazily.
- **Evidence over assertion.** Every published scheme needs an official citation, a verification date, a safety note, and embedded QA cases.
- **Freshness is enforced.** Scheme records older than 180 days are treated as stale, not silently current.

## Repository layout

```text
yojanasetu/
├── apps/
│   ├── api/                  # yojanasetu-api: FastAPI backend placeholder
│   └── web/                  # @yojanasetu/web: offline PWA placeholder
├── packages/
│   ├── rules-engine-ts/      # @yojanasetu/rules-engine: browser evaluator placeholder
│   └── rules-schema/         # JSON Schemas, language registry, fixtures, contract tests
├── schemes/
│   ├── central/              # Central scheme YAML contribution rules
│   └── up/                   # Uttar Pradesh scheme YAML contribution rules
├── docs/                     # Architecture, ADRs, privacy, risks, phase tracker
├── infra/                    # Docker/Compose placeholder
├── .editorconfig
├── .env.example
├── .gitignore
└── package.json              # Root workspace manifest for @yojanasetu/* packages
```

## Phase 0 deliverables

| Area | What exists now |
| --- | --- |
| Contracts | Draft 2020-12 schemas for citizen profiles, scheme records, and evaluation results |
| Languages | `languages.json` with English plus all 22 Scheduled Languages; core tier is `en`, `hi`, `ta` |
| Fixtures | A non-PII sample profile and a synthetic sample scheme marked `needs_verification: true` with five QA cases |
| Verification | Five contract tests covering schema validity, PII rejection, fixtures, and the language registry |
| Documentation | Architecture diagram, six ADRs, privacy notes, risk register, and the Phase 0-7 tracker |
| Scaffolding | Placeholder manifests for the web app, API, and TypeScript rules engine; no application logic |

There is no scheme data in `schemes/central` or `schemes/up` yet, only contribution rules. Scheme seeding begins after the Phase 1 rules core is in place.

## Verify Phase 0 locally

Requirements: Python 3.11+ and Git. Node.js 22+ is needed only for later phases.

```powershell
python -m pip install "jsonschema>=4.22" "pytest>=8"
pytest packages/rules-schema/tests/test_schemas.py
```

If `pytest` is not on your `PATH` on Windows, use `python -m pytest packages/rules-schema/tests/test_schemas.py`.

Expected result: **5 passed**.

No Node dependencies are installed and no database, Redis, Docker, or external API is required in Phase 0.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Architectural decisions](docs/DECISIONS.md)
- [Privacy and DPDP alignment notes](docs/PRIVACY.md)
- [Risk register](docs/RISKS.md)
- [Phase 0-7 progress tracker](docs/PROGRESS.md)
- [Schema package notes](packages/rules-schema/README.md)

## Privacy and safety

- Do not enter Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords anywhere in YojanaSetu. The profile schema has no field for them and rejects unknown keys.
- Never pay an agent or share an OTP to apply for a government scheme. YojanaSetu only points to official sources and never collects application fees.
- The default deployment uses SQLite or browser storage and no external services. Optional adapters are disabled unless explicitly configured.

## License

An open-source license has not been selected yet. Do not redistribute this repository until a license is added.
