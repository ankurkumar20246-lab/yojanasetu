# @yojanasetu/web

Phase 0 placeholder for the YojanaSetu citizen web application.

## Planned scope

- React and TypeScript progressive web app, installable and usable offline after first load.
- Dexie-backed, locally encrypted IndexedDB storage for non-PII profiles and scheme snapshots.
- `@yojanasetu/rules-engine` for deterministic eligibility evaluation in a Web Worker.
- Voice-first intake using browser speech APIs, with an optional BHASHINI adapter when configured.
- Core UI in English, Hindi, and Tamil; other Scheduled Languages loaded lazily from `languages.json`.
- Print-friendly scheme summaries, document checklists, and application steps that point only to official sources.

## Hard constraints

- No field may collect Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords.
- Citizen data stays on the device by default. Any network call that could carry personal data must be opt-in and consent-gated.
- Eligibility status is rendered only from deterministic rules-engine output.
- The interface must not describe YojanaSetu as a government portal or use government emblems.

## Status

No application code, dependencies, or scripts exist in Phase 0. The package name `@yojanasetu/web` is reserved for the workspace created in a later phase.
