# Privacy and DPDP alignment

**Status:** Phase 0 design policy. No citizen-facing application code exists yet. This document explains how YojanaSetu intends to minimise data and align with the **Digital Personal Data Protection Act, 2023** (DPDP Act) and the rules made under it. It is not legal advice; qualified Indian counsel must review the open questions below before any public release that processes citizen data.

## 1. Data minimisation

YojanaSetu needs coarse eligibility facts, not identity documents. The profile schema has 20 optional fields and rejects every unknown key.

| Data | Why it is needed | Default storage | Default retention |
| --- | --- | --- | --- |
| Profile attributes such as age, gender, income, occupation, land holding, category, education, and disability self-declaration | Match deterministic scheme rules and explain outcomes | Encrypted IndexedDB on the citizen's device | Until the citizen deletes it, with a visible one-tap delete action |
| Bank and DBT readiness | Check schemes that pay through direct benefit transfer | Two booleans only: `has_bank_account`, `is_dbt_enabled` | Same as profile |
| Saved schemes and application checklists | Let the citizen resume planning offline | Encrypted IndexedDB | Same as profile |
| Voice audio and transcripts (later phases) | Convert speech to intake answers or read results aloud | On-device by default; optional provider only after explicit opt-in | Ephemeral by default; user-saved text follows profile retention |
| Uploaded documents (later phases) | Optional extraction of eligibility facts by the citizen's choice | Parsed in the browser by default; not persisted unless the citizen saves a value | Ephemeral by default |
| Server technical logs (optional backend) | Security, abuse prevention, and reliability | Server logs without request bodies | Short documented window; never profile, voice, or document content |
| Consent records | Show what was agreed, when, and for which optional feature | On-device; server-side only for optional cloud features | As long as needed to demonstrate consent, then deleted or anonymised |

**Never collected or stored in a YojanaSetu profile:** Aadhaar number or Aadhaar XML, bank account number or IFSC, PAN, phone number, email address, OTP, password, government ID scan, caste or income certificate number, precise location, contacts, or biometric identifiers. The only exception to identity-document handling is purely local, ephemeral reading on the citizen's device when they explicitly use a future upload helper, and even then the document number is not written to a profile.

**Enforcement in Phase 0:**

- `packages/rules-schema/profile.schema.json` has `additionalProperties: false` and no PII fields.
- `fixtures/sample-profile.json` contains non-PII values only.
- A contract test asserts that `aadhaar_number`, `bank_account_number`, `pan_number`, and `phone_number` are rejected.
- Scheme `test_cases` embed the same strict profile shape.

## 2. Consent and notice design

Where consent is the basis for processing, it must be free, specific, informed, unconditional, unambiguous, and expressed by a clear affirmative action. The interface follows these rules:

- **Layered notice.** A short plain-language card explains what is collected, why, where it is stored, who can access it, how long it is kept, and how to delete it. Details expand on demand. Copy is reviewed in English, Hindi, and Tamil, and can be read aloud.
- **Local-first is the default path.** "Continue offline" is at least as prominent as any optional online feature. Local-only discovery is never blocked behind a consent wall.
- **Separate optional consent.** BHASHINI speech or translation, language-model extraction, cloud sync, and error reporting are each off by default and require their own affirmative toggle. No pre-ticked boxes, bundled consents, or repeated nagging.
- **No dark patterns.** Refusing an optional feature is as easy as accepting it. Consent withdrawal is available wherever the feature is used and takes no more steps than granting it.
- **Just-in-time permissions.** Microphone access is requested only when the citizen taps the voice control, with a clear explanation before the browser prompt. The recording indicator stays visible while listening.
- **Provider disclosure.** Before any optional network processing, the notice names the provider or hosting operator, what leaves the device, and whether the data is retained by that provider. A browser-BYOK option must state that the provider's own terms apply.
- **Versioned consent.** Consent records store the notice version, timestamp, locale, and the optional purpose accepted. Changing the purpose requires fresh consent.
- **No tracking cookies.** YojanaSetu uses no advertising, analytics, fingerprinting, or cross-site tracking. Security essentials do not depend on tracking identifiers.

## 3. Local storage and encryption

- **Store:** Dexie over IndexedDB is the only durable store for profiles, saved schemes, and checklists. No profile data goes in `localStorage`, `sessionStorage`, URLs, query strings, or service-worker caches.
- **Encryption:** Profile and saved-plan records are encrypted at the application layer with Web Crypto (AES-GCM) using a device-bound, non-extractable key where the browser supports it. Unsupported environments must degrade with a clearly documented protection level, never silently to plaintext.
- **Application hardening:** Strict Content Security Policy, no third-party scripts or pixels, Subresource Integrity for any unavoidable static asset, minimal dependencies, and dependency review. Encryption does not replace protection against script injection.
- **No data in backups by default:** Backups and exports are explicit citizen actions. If a future encrypted export exists, the UI states that the file is sensitive and must be stored safely.
- **Service worker:** Caches static assets and public scheme snapshots only. A cache-version bump and sign-out/delete routine prevent stale profile data from surviving in Cache Storage.

## 4. One-tap data deletion

A prominent **Delete all my data** control appears in Settings and beside the local profile. Deletion is designed to be as simple as possible without accidental taps:

1. The citizen taps the control and sees a single plain-language confirmation stating exactly what will be removed and what will remain.
2. Deletion clears all local profiles and family members, saved schemes, checklists, voice transcripts, uploaded-document buffers, derived indexes, cached scheme matches, local consent records, in-memory stores, `localStorage`/`sessionStorage` keys, Cache Storage, and IndexedDB databases owned by YojanaSetu.
3. A service-worker message puts the app in a clean state so a background sync cannot repopulate deleted data. The UI confirms completion with no further retention step.
4. If an optional cloud sync or user account exists, the same action submits an authenticated deletion request. When offline, the request is queued, shown as pending, and must cascade to primary storage, search/RAG indexes, and backups within the schedule stated in the notice. Consent to sync is revoked at the same time.
5. Deletion does not erase data the citizen already downloaded or printed, or data an external provider retained under its own terms. The confirmation notice says so plainly.

Phase 3 must add automated tests that seed every local store, trigger deletion, and verify that no profile-derived key or value survives.

## 5. Alignment with the DPDP Act, 2023

This mapping reflects design intent, not a certification of compliance.

| DPDP concept | YojanaSetu design choice | Phase 0 evidence or later check |
| --- | --- | --- |
| Notice | Layered, plain-language notice before processing; names purposes, retention, rights, and grievance route | Privacy copy and consent UI to be built in Phase 3; legal review now |
| Consent | Free, specific, informed, unambiguous affirmative action; separate optional purposes; withdrawal as easy as consent | Toggle and consent-record tests in Phase 3/5 |
| Purpose limitation and minimisation | Eligibility needs only non-PII attributes; no identifiers; no secondary marketing use | `profile.schema.json` plus PII rejection test |
| Accuracy and citizen rights | Citizens can view, correct, and clear their data; no hidden profile copy on servers by default | Local edit/delete flows; optional-account rights flow before Phase 6 |
| Storage limitation and erasure | Local data stays until deletion; one-tap erase; server retention schedules only for optional features | Deletion tests in Phase 3; server retention design before Phase 6 |
| Children's data | Minors' data entered only when needed for a scheme; verifiable guardian consent; no behavioural tracking or targeted advertising to children | Family Mode design review before Phase 3/4; open question below |
| Security safeguards | Encryption at rest, CSP, no third-party scripts, least privilege, log scrubbing, secret isolation | Security review and threat model in Phase 7; encryption tests in Phase 3 |
| Accountability and grievance redressal | Named scheme owners, privacy owner, published grievance contact, breach response plan before launch | Assign owners before Phase 2; publish policy before beta |
| Cross-border processing | None by default; optional providers disclosed before use | Provider review before enabling any adapter in Phase 5/6 |
| Breach handling | Ability to identify affected optional server data, notify per applicable law, and disable adapters quickly | Incident runbook and tabletop review in Phase 7 |

## 6. Family Mode, minors, and voice

- **Family Mode** stores a relationship label (`self`, `spouse`, `parent`, `child`, `other`) and coarse attributes for household members; it does not require names. A citizen must not enter another adult's data without their knowledge; the UI shows a short reminder.
- **Minors:** Some schemes validly target children through a parent or guardian. YojanaSetu collects only the attributes needed to check those schemes, avoids retaining minors' data longer than needed, and does not track or advertise to minors. Verifiable parental consent and age assurance without extra identity collection remain open legal questions.
- **Voice:** Audio is processed on-device when browser speech APIs are available. With opt-in BHASHINI use, the notice names the provider and purpose before the first recording. Transcripts are treated as profile data, never written to logs, and removable with the same one-tap action.
- **Uploaded documents:** The browser-side default means a document is never uploaded just to check eligibility. If assistive extraction is enabled, only the minimum text needed is sent, after explicit consent, and document numbers are redacted before transmission.

## 7. Open Legal Questions for Review

These questions require qualified Indian privacy counsel before public launch. None should be answered by assumption in code or copy.

1. **Scope of local-only processing.** Does an installed PWA that processes non-PII or personal data entirely on a citizen's device fall within the DPDP Act's obligations, and what notice, security, or consent practices should apply regardless?
2. **Role mapping.** In each deployment mode (static PWA, self-hosted API, hosted API with optional accounts), who is the Data Fiduciary, who is a Data Processor, and when, if ever, is a Consent Manager needed? How are community operators of self-hosted instances treated?
3. **Minors and Family Mode.** What constitutes verifiable parental consent for users under 18 without collecting additional identity documents or encouraging age fraud? Who may enter a child's or another adult's data in a household profile? What tracking prohibition applies to Family Mode?
4. **Voice data.** When does audio count as personal data if processed only transiently by a browser or BHASHINI? What notice and consent wording is required for optional speech-to-text and text-to-speech, and what retention terms must be confirmed with the provider?
5. **Optional LLM and BYOK flows.** When a citizen supplies their own provider key or opts into a hosted model, who is accountable for the provider's processing, retention, and cross-border transfers? Should requests ever pass through YojanaSetu servers, or only directly from the browser?
6. **Cross-border and hosting.** If an optional backend or cloud provider stores data outside India, what transfer restrictions and disclosures apply? Is India-only hosting required or merely preferred for public deployments?
7. **Accountability for small and federated deployments.** How do Data Protection Officer, grievance redressal, audit, and Significant Data Fiduciary duties apply to a small open-source project and to independent community operators? What must the upstream project publish versus each operator?
8. **Erasure, backups, and derived indexes.** What deletion latency and backup-expiry schedule is defensible for optional cloud sync, and what evidence should be retained to prove deletion?
9. **Logs and technical identifiers.** Are short-lived IP addresses, hashed device tokens, or security logs personal data under the DPDP Act? What retention and redaction standard should apply?
10. **Oral and multilingual consent.** Can voice-based affirmative action or a recorded voice confirmation satisfy consent requirements in English, Hindi, and other Scheduled Languages, and what accessibility accommodations are needed?
11. **Children's scheme matching.** May YojanaSetu show scheme results for minors to a guardian without creating a child profile, and what extra safeguards apply if child attributes are stored locally?
12. **Privacy notice and policy content.** Which entity should be named as contact and grievance officer in the published privacy policy before any legal entity or foundation exists, and what minimum policy text is required for an open-source beta?

## 8. Review triggers

Revisit this document and the questions above before:

- any optional backend stores citizen data beyond transient request processing;
- any voice, translation, or extraction provider is enabled by default or configured upstream;
- Family Mode or document upload ships;
- a hosted service or account system is offered;
- applicable DPDP rules, guidance, or sectoral requirements change.

See [RISKS.md](RISKS.md) for privacy and security risk mitigations and [PROGRESS.md](PROGRESS.md) for phase gates.
