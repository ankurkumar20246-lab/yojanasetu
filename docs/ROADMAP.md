# YojanaSetu post-v1.0 roadmap

This roadmap lists planned directions after the v1.0 release. It is a planning document, not a schedule or commitment. Every item must preserve the project's core invariants: deterministic eligibility, zero-PII defaults, offline-first behaviour with zero mandatory cloud services, cross-language parity, and schema/freshness checks.

| Direction | Intent | Guardrails and prerequisites |
| --- | --- | --- |
| **State expansion beyond Uttar Pradesh** | Add state and Union Territory scheme folders, state profiles, and local-language copy beyond Central and UP. | New states need named data stewards, re-verification capacity for the 180-day freshness policy, and an ADR or documented scope decision (see ADR-006). Keep Central records separate from state top-ups; add schema/registry support and tests before bulk seed imports. |
| **Live BHASHINI credentials** | Move voice, speech-to-text, text-to-speech, and translation from mock adapters to live BHASHINI credentials for operators who opt in. | Credentials stay in server environment variables and are never shipped to clients. Keep browser speech and deterministic text fallback as the default path, show explicit consent before sending voice/text to a provider, document retention in the privacy notes, and keep eligibility independent of provider output. |
| **Production WhatsApp Business Cloud / SMS webhook gateway** | Replace the mock `/api/v1/bot/webhook/{channel}` adapters with production transports for WhatsApp Business Cloud and SMS. | Add signature verification, replay protection, provider-specific rate limiting, template compliance, and operator-configured credentials. Keep the local mock adapters and zero-PII in-memory session model as the default for local development; do not persist message bodies or citizen identifiers. |
| **DigiLocker / UMANG deep links** | Link citizens from scheme details, checklists, and application steps to official DigiLocker/UMANG journeys where documents or applications are handled. | Deep links only: never download, store, or request Aadhaar XML or identity documents. Validate official domains, label external links, keep all offline guidance functional without the link, and do not imply government affiliation. |
| **Automated scheduled scheme-monitor alerts** | Turn the human-gated change monitor into scheduled checks with operator notifications (for example via Celery beat or a hosted scheduler). | Keep the monitor human-gated: hash-only storage, SSRF-safe URL fetching (ADR-034), no automatic rule edits, and review tasks that link to the official source. Notifications must avoid citizen data and respect operator-configured endpoints. Add regression tests and document deployment requirements. |

## Cross-cutting requirements for every roadmap item

- Maintain Python/TypeScript parity for any eligibility-rule change and add shared test vectors.
- Keep `npm run dev`, `npm test`, and `npm run build` working with zero environment variables; optional providers must fail closed to the deterministic offline path.
- Update `docs/SECURITY.md`, `docs/PRIVACY.md`, and `docs/DECISIONS.md` before enabling any new external data flow.
- Extend Vitest + axe coverage for new UI surfaces and Playwright E2E coverage for new critical journeys.
- Keep scheme records schema-valid, cited to official sources, and within the 180-day freshness window.
