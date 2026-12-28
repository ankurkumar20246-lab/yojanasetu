# Risk register

Qualitative planning register for Phase 0. Ratings are working judgements, not measured probabilities. Owners are assigned before the relevant phase exit; no risk is accepted without a named owner by Phase 2.

| ID | Risk | Likelihood | Impact | Primary mitigation |
| --- | --- | --- | --- | --- |
| R-01 | Stale or incorrect scheme rules | High | High | 180-day freshness gate, citations, change monitor, provisional labelling, versioned rollback |
| R-02 | BHASHINI downtime or API change | Medium | Medium | Adapter boundary, timeouts and circuit breaker, browser and text fallbacks, no eligibility dependency |
| R-03 | Low-end Android performance | High | High | Strict bundle budgets, lazy loading, Web Workers, indexed local data, device-based testing |
| R-04 | Scam impersonation and brand misuse | High | High | Independent branding, never request money or identifiers, URL allowlists, takedown process |
| R-05 | LLM extraction errors or prompt injection | High if enabled | High | Off by default, candidate-only extraction, strict validation, citizen confirmation, no tools |
| R-06 | Rule drift between Python and TypeScript | Medium | High | One operator subset, shared golden vectors in CI, identical result contract |
| R-07 | Translation errors in scheme copy | Medium | Medium | Reviewed core languages, official terms preserved, visible source link, fallback copy |
| R-08 | PII leak through logs, backups, or client storage | Low | High | Schema ban, encrypted storage, log scrubbing, no trackers, one-tap deletion, security review |
| R-09 | False confidence from incomplete scheme coverage | Medium | Medium | Scope and verification dates shown, "not listed does not mean ineligible" copy, feedback loop |

## R-01: Stale or incorrect scheme rules

**Why it matters.** Eligibility thresholds, benefit amounts, deadlines, and application URLs change through orders and budget cycles. A confident but outdated answer can cost a citizen a benefit or send them to the wrong office.

**Technical mitigations.**

- Enforce the 180-day policy in CI and loaders: `last_verified` older than 180 days marks a record stale, excludes it from verified counts, and forces a visible stale notice. At 151-180 days the record enters the re-verification queue.
- Require `source_url`, `official_url`, `owner`, `version`, `safety_note`, and at least five embedded QA cases for every record; schema validation rejects incomplete records.
- Run the Change Monitor against approved official sources with content hashing and diff summaries. Alerts create review tasks and never auto-merge or auto-bump `last_verified`.
- Keep `needs_verification: true` until a second reviewer reads the official source. The flag is copied onto every result and must drive a visible provisional-data warning and verification prompt; it does not replace the deterministic rule status. No route may bypass the engine to show an "eligible" label, and seeded drafts must not be published as verified facts.
- Show `last_verified`, the official link, and the scheme version wherever a result is shown. Release snapshots are versioned in Git, so a faulty update can be reverted.
- Add regression QA cases with every rule change; changing a rule without a failing-then-passing vector blocks merge.

**Early warning and residual risk.** A growing "due soon" queue or monitor fetch failures signal review capacity problems. Official sources behind login, interactive PDFs, or silent wording edits may evade automated diffs; user reports and scheduled human checks remain necessary. Residual risk is accepted only with the stale banner and provisional status visible.

## R-02: BHASHINI downtime, latency, or API change

**Why it matters.** Voice and translation raise access for citizens who cannot comfortably read English or type, but an external service can fail, throttle, change contracts, or be unreachable on mobile networks.

**Technical mitigations.**

- Put BHASHINI behind an adapter interface. Rule evaluation, scheme browsing, and stored results never import or call the adapter.
- Use bounded timeouts, limited retries with backoff, and a circuit breaker per capability (speech-to-text, text-to-speech, translation). Return a typed "unavailable" result instead of blocking the UI.
- Keep text input and on-device browser speech APIs as first-class fallbacks. Detect Web Speech support at runtime; never assume a `web_speech_code` is supported.
- Bundle reviewed static UI and scheme copy for the core languages `en`, `hi`, and `ta`, so translation failure cannot hide navigation, safety notes, or official links.
- Cache only public, non-personal translated content with versioned keys. Never cache raw audio or voice transcripts in shared caches.
- Queue optional bulk work through Celery; interactive requests must not wait on background jobs.
- Require credentials via environment or secrets; if missing, disable the adapter silently and keep the deterministic path.

**Early warning and residual risk.** Track adapter error rates and latency without storing content. A provider contract change is caught by contract tests before release; no external provider is a launch blocker.

## R-03: Low-end Android performance

**Why it matters.** The citizens who need welfare discovery most often use budget phones, limited storage, intermittent 4G, and older browsers. A heavy bundle or long main-thread task makes the app unusable or gets it uninstalled.

**Technical mitigations.**

- Set budgets before building the PWA shell: core offline route JavaScript target at or below 200 KB gzipped, no route eagerly loading OCR or speech libraries, and a main-thread interaction budget on a named low-end reference device. Enforce budgets in CI and review them every phase.
- Load scheme browsing, profile, routing, voice, and upload code via route and feature splits. Dynamically import heavy libraries such as OCR only inside the upload screen, never in the shared layout or service worker precache.
- Move rule evaluation and document parsing to Web Workers. Evaluate missing-field checks and JSON Logic over pre-indexed scheme lists, yielding between batches.
- Store profiles in IndexedDB with explicit indexes and small per-record payloads. Do not load all saved plans or language packs at startup.
- Keep core UI copy and critical scheme reasons bundled for `en`, `hi`, and `ta`; lazy-load fonts, translations, and language metadata for the other 20 languages. Subset and preload only the fonts used above the fold.
- Prefer static, flat UI, CSS transforms only where needed, no blocking animation, and server-rendered or static assets with long-lived caching. Compress scheme snapshots and avoid duplicate copies between bundle and IndexedDB.
- Test on a physical low-end Android device or throttled emulation in every phase exit. Use Lighthouse CI performance budgets and synthetic interaction traces; do not rely only on desktop speeds.

**Early warning and residual risk.** Rising bundle size, long tasks, or storage quota errors in browser telemetry (opt-in and aggregate only) trigger a performance review. Browser support for older Android WebViews may require a documented minimum browser version.

## R-04: Scam impersonation and brand misuse

**Why it matters.** Welfare schemes attract fraudsters who charge "application fees", collect OTPs, or ask for Aadhaar and bank details. A lookalike site, cloned app, or misleading message using the YojanaSetu name could harm citizens and destroy trust.

**Technical mitigations.**

- Keep YojanaSetu visibly independent: a clear non-affiliation notice on landing, result, and print views; no government emblems, seals, or imitation of official portals; no "official" wording in titles or metadata.
- Never ask for money, UPI payments, OTPs, Aadhaar, PAN, bank account numbers, or phone numbers. The profile schema cannot store them, and the UI never offers an application form or payment page.
- Store official application links only in reviewed scheme records. Render them from an allowlisted `official_url` field, validate `https:` and an official-domain policy at build time, avoid open redirects, and never build links from user input.
- Before handing off to an official portal, show a short "You are leaving YojanaSetu" notice with the destination domain and a reminder that no fee or OTP is requested by YojanaSetu.
- Render the reviewed `safety_note` on every scheme detail and print view in the selected core language.
- Apply HTTPS, HSTS, strict CSP, frame-ancestors restrictions, and dependency review in production. Reserve project-owned domains and enable registrar lock and multi-factor authentication for maintainers; monitor for lookalike domains and cloned apps.
- Publish a reporting route for suspected impersonation and maintain a takedown runbook for hosting providers, app stores, and domain registrars.

**Early warning and residual risk.** Reports of messages asking for money or OTPs, lookalike domains, or unexpected app-store listings trigger the runbook. No technical control can prevent all offline impersonation, so plain-language warnings and community reporting remain essential.

## R-05: LLM extraction errors and prompt injection

**Why it matters.** A language model may misread a document, hallucinate an income or category, follow instructions embedded in uploaded text, or return a value in the wrong format. Any of these could silently change an eligibility outcome or leak data to a provider.

**Technical mitigations.**

- Keep extraction adapters off by default. With no configured provider, the app uses manual intake and browser-only parsing, and every feature still works.
- Treat model output as untrusted candidate values. Validate it against a strict JSON schema with enum and range checks, reject unknown keys, and map low-confidence or missing values to `null` rather than guessing.
- Require explicit citizen confirmation for every extracted value before it is saved or evaluated. Never write model output directly to the profile or to scheme YAML.
- Never let a language model evaluate eligibility. The deterministic Python/TypeScript engine is the only path from profile to `evaluation-result`.
- Give the model no tools, network access, or write access. Treat uploaded text as untrusted data: delimit it, ignore instructions inside it, cap input length, and do not automatically retry against a different provider on failure.
- Redact identifier patterns before optional transmission and remind the citizen not to upload documents that contain Aadhaar, PAN, or account numbers. If provider configuration or consent is missing, extraction is disabled rather than falling back to a hidden service.
- Test extraction with malformed outputs, wrong enum values, prompt-injection samples, and conflicting document text. Log only validation outcomes, never raw content.

**Early warning and residual risk.** A spike in rejected candidate outputs or user corrections flags a provider or prompt regression. Residual extraction errors remain possible, which is why confirmation is mandatory and feasibility never depends on the adapter.

## R-06: Rule drift between Python and TypeScript

**Why it matters.** If the offline browser and backend disagree about a rule, a citizen sees different answers depending on connectivity, undermining explainability and trust.

**Technical mitigations.** Restrict scheme rules to one documented operator subset; share golden vectors across both test suites; run both evaluators in CI on every scheme fixture; reject custom operators unless implemented and tested in both languages; keep time, randomness, and I/O out of evaluation; version the result contract; and add property or fuzz tests over null, boundary, and type-coercion cases in Phase 1. Any parity mismatch fails the build.

## R-07: Translation errors in scheme copy

**Why it matters.** A mistranslated threshold, document name, or deadline can cause a citizen to prepare the wrong document or miss a benefit. Low-resource languages magnify the risk.

**Technical mitigations.** Review `en`, `hi`, and `ta` copy before verification; preserve official names, amounts, and order numbers exactly and link the source; load other languages lazily with visible translation status; fall back to English or Hindi when reviewed copy is absent; never present unreviewed machine translation as official wording; include language-specific QA in the review checklist.

## R-08: PII leak through logs, backups, or client storage

**Why it matters.** A single profile, transcript, or uploaded document in logs, error reports, URLs, or an unencrypted backup can expose a citizen's circumstances or identity.

**Technical mitigations.** Enforce the PII-free profile schema; encrypt local profile records; scrub request bodies, query strings, and error payloads before logging or reporting; keep Sentry and provider adapters disabled unless configured and reviewed; never put personal data in URLs; omit third-party scripts and trackers; keep PII out of server backups by not storing it by default; test one-tap deletion in automated browser tests; and review storage, cache, and service-worker code in Phase 7.

## R-09: False confidence from incomplete scheme coverage

**Why it matters.** A citizen may assume that "no matching schemes" means no scheme exists, when the catalog only covers Central and Uttar Pradesh schemes (and, during seed phases, only part of them).

**Technical mitigations.** Show catalog scope and last-updated dates on results and empty states; use copy stating that YojanaSetu does not yet list every scheme; display official directories as a fallback; keep `needs_verification` and stale notices visible; and log only aggregate, non-personal feedback counts to prioritise coverage.

## Review cadence

Revisit this register at every phase exit and before enabling a new adapter, storage location, or deployment mode. Update likelihood, impact, owner, and status in the same pull request as the related design change.
