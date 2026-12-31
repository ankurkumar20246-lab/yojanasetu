# Security model and OWASP review

**Status:** Phase 7B release hardening (2026-12-31). This document records the threat model, implemented controls, OWASP Top 10 mapping, and residual risks for the local-first YojanaSetu application. It complements [PRIVACY.md](PRIVACY.md) and is not a certification or legal advice.

## 1. Scope and trust boundaries

YojanaSetu has three trust boundaries:

| Boundary | Components | Default posture |
| --- | --- | --- |
| Citizen device | React PWA (`apps/web`), deterministic rules engine, bundled scheme snapshot, Dexie/IndexedDB, service worker | Primary path. Zero environment variables. No account, no tracking, no third-party scripts. |
| Optional backend | FastAPI (`apps/api`), SQLite/PostgreSQL, admin rule portal, change monitor | Off by default in mock mode; self-hosted, same-origin behind Nginx in Compose, or local on `127.0.0.1:8000`. |
| Optional external providers | BHASHINI, OpenAI-compatible LLM, Sentry | Off unless an operator explicitly configures credentials/DSN. Adapters degrade silently to deterministic/mock behaviour. |

**Assets.** Eligibility profile answers and household attributes; saved schemes and checklists; free-text Q&A, feedback, and voice text; the admin token and rule-change history; scheme YAML integrity; service availability; and the reputation of official `source_url` targets.

**Actors considered.** A citizen using the app on a shared or untrusted network; a malicious website or injected script attempting XSS or CSRF; an abusive or unauthenticated client hitting the optional API; a compromised or careless admin submission containing hostile YAML; a malicious redirect or scheme URL attempting SSRF; and an operator misconfiguring deployment settings.

**Out of scope.** A compromised device, browser, operating system, or malicious extension; a breach at an opt-in third-party provider; physical coercion; and denial of service at the network/hosting layer before traffic reaches the application.

## 2. Zero-PII guarantees

1. **No identifier fields.** `packages/rules-schema/profile.schema.json` has `additionalProperties: false` and no Aadhaar, PAN, bank account, IFSC, phone, email, or password fields. The same strict profile schema is enforced for API schemas and every embedded scheme `test_cases` profile.
2. **Identifier patterns in free text.** Client-side `containsSensitiveIdentifier` (`apps/web/src/lib/privacy.ts`) blocks Aadhaar-like 12-digit sequences, PAN, and Indian mobile numbers in intake, feedback, reminders, and `/ask`. The backend rejects the same patterns in `/qa`, `/voice/tts`, `/voice/translate`, and feedback descriptions, and strips/redacts them from intake extraction text before it reaches any adapter. Pattern matching is a guardrail, not a guarantee against every possible identifier format; the UI also instructs citizens not to enter identifiers.
3. **Local storage.** Profiles, household members, checklists, feedback queue, reminders, and sync metadata live only in Dexie/IndexedDB, encrypted at the application layer with Web Crypto AES-GCM-256. Keys are generated as non-extractable `CryptoKey` objects; every record has a fresh 12-byte IV. `localStorage`, `sessionStorage`, URLs, query strings, and service-worker caches never hold profile answers or identifiers. E2E tests assert zero PII in browser storage.
4. **Explicit crypto fallback.** When `crypto.subtle` is unavailable (for example a non-secure context), storage uses a clearly labelled `unavailable` mode in both the record and the `crypto-status` meta row. The app never silently claims encryption. Deploy over HTTPS (or `localhost`) so Web Crypto is available.
5. **Server persistence.** SQLAlchemy models contain no identity columns: aggregate metrics, help centers, feedback reports, rule submissions/versions, and source hash tasks only. Feedback free text is still checked for identifier patterns and rejected with HTTP 422. No request bodies, profile answers, or voice/translation payloads are persisted or logged by application code.
6. **Sanitised errors and telemetry.** Pydantic validation errors are rewritten to return only field location, message, and error type; rejected values are never echoed in 422 responses. Sentry initialisation is optional and sets `send_default_pii=False` with zero tracing sample rate. The bot adapter stores only a SHA-256 prefix of a channel-scoped identifier in memory and does not persist conversations.
7. **Data deletion.** The one-tap delete action clears encrypted IndexedDB tables, legacy local keys, and queued feedback in the browser. Optional backend records are aggregate/feedback/rule data and contain no citizen profile.

## 3. OWASP Top 10 (2021) control mapping

| Risk | Implemented controls | Evidence |
| --- | --- | --- |
| **A01 Broken access control** | Every `/api/v1/admin/*` route is behind `AdminGuard`. Tokens are compared with `secrets.compare_digest`. A default token is refused outside `development`/`local`/`test` with HTTP 503 until `ADMIN_API_TOKEN` is set. Admin token lives only in React state for the open tab. CORS allows only configured origins with `allow_credentials=False` and explicit methods/headers. | `apps/api/app/routers/admin.py`, `apps/api/app/main.py`, `apps/web/src/pages/AdminPage.tsx`, `test_security_hardening.py`, `test_api_persistence_and_security.py` |
| **A02 Cryptographic failures** | AES-GCM-256 with non-extractable keys, random IV per write, explicit `unavailable` fallback. No secrets in client bundles. TLS is expected at the reverse proxy/hosting layer; the container serves HTTP on an internal network only. | `apps/web/src/storage/crypto.ts`, `storage/db.ts`, `storage-and-sync.test.tsx` |
| **A03 Injection** | SQLAlchemy ORM/parameter binding throughout; no raw SQL strings from input. Strict Pydantic v2 models with `extra="forbid"`, length/pattern limits, and enum/language validation. YAML is parsed with `yaml.safe_load` and schema-validated before storage or approval. React escapes rendered text; QR SVG is parsed through an allowlist instead of `dangerouslySetInnerHTML`; no `eval`/`new Function`/HTML injection sinks remain in `apps/web/src`. | `apps/api/app/schemas.py`, `apps/api/app/services/admin_rules.py`, `packages/rules-schema/` and `apps/api/app/rules_engine/loader.py`, `apps/web/src/components/share/QrSvg.tsx` |
| **A04 Insecure design** | Eligibility is always computed by the deterministic rules engine; LLM output is field proposals/explanation only and cannot override eligibility. Grounded Q&A cites exact scheme records or says not covered. Rule changes require validation against embedded QA cases and explicit approval; the change monitor only opens review tasks and never edits YAML. | `apps/api/app/routers/`, `apps/api/app/services/rag_qa.py`, `apps/api/app/services/change_monitor.py`, `apps/web/src/lib/evaluation.ts` |
| **A05 Security misconfiguration** | API sends `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, restrictive `Content-Security-Policy`, and `Cache-Control: no-store` by default; public read-only catalog routes may override caching explicitly. Nginx serves the SPA with its own CSP, no server tokens, revalidated shell/service worker, and immutable hashed assets. CORS defaults to local Vite origins. `.env` secrets are never committed. | `apps/api/app/middleware.py`, `apps/web/nginx.conf`, `.github/workflows/ci.yml` |
| **A06 Vulnerable and outdated components** | Small dependency set pinned via root `package-lock.json` and API version ranges; Node/Python versions pinned in CI; Dependabot-style updates are a maintainer task. Run `npm audit --omit=dev` and `pip-audit` before releases; CI blocks lint, typecheck, unit/integration tests, E2E, and Docker smoke checks. | `package.json`, `apps/web/package.json`, `apps/api/pyproject.toml` |
| **A07 Identification and authentication failures** | Admin authentication is a shared secret supplied via `ADMIN_API_TOKEN`; never bundled or stored client-side. Generic 401 does not reveal token details. In-memory per-host rate limit (default 60 requests/minute) returns 429 with `Retry-After` and slows token guessing; CORS preflights are exempt so they do not consume budget. | `apps/api/app/routers/admin.py`, `apps/api/app/middleware.py`, `test_api_persistence_and_security.py` |
| **A08 Software and data integrity failures** | Scheme YAML is schema-validated on load and again on approval (tampered stored YAML is revalidated). Embedded QA cases must pass before submission storage. Rule versions and diffs are stored for rollback. The monitor tracks SHA-256 changes and never auto-approves updates. PWA service worker precaches only built static assets. | `apps/api/app/services/admin_rules.py`, `apps/api/app/rules_engine/loader.py`, `apps/web/vite.config.ts` |
| **A09 Security logging and monitoring failures** | Application logs do not include request bodies or PII. Optional Sentry has PII disabled. Uvicorn/reverse-proxy access logs may contain client IP and path; operators should set short retention and restrict access. Health endpoint exposes only aggregate status. | `apps/api/app/main.py`, `docs/PRIVACY.md` |
| **A10 Server-side request forgery (SSRF)** | The change monitor only fetches schemes' `source_url` values. `validate_public_http_url` requires an absolute `http(s)` URL with no embedded credentials, rejects `localhost`/`.local`/`.localhost`/`.internal`, resolves DNS, requires every resolved address to be globally routable (blocking loopback, private, link-local, metadata, and IPv6 ULA), and revalidates every manual redirect (maximum 3). Requests use a bounded timeout. Mock mode uses `MockSourceFetcher` and never touches the network. | `apps/api/app/services/change_monitor.py`, `test_security_hardening.py` |

## 4. Optional backend configuration

| Setting | Default | Security note |
| --- | --- | --- |
| `ENV` | `development` | Any value outside `development`, `local`, or `test` disables the built-in dev admin token. |
| `ADMIN_API_TOKEN` | `dev-admin-token` (local only) | Set a long random value in shared/staging/production deployments. Rotate it if exposed. |
| `ADMIN_RULES_DIR` | empty | When set, approved YAML is written under this directory only; keep it writable only by the API service account. |
| `CORS_ORIGINS` | `http://localhost:5173`, `http://127.0.0.1:5173` | Comma-separated or JSON list. Use exact production origins; do not use `*`. |
| `RATE_LIMIT_PER_MINUTE` | `60` | In-memory per-process sliding window. For multiple workers/hosts, add a shared limiter or edge rate limiting. |
| `MOCK_MODE` | `true` | In mock mode, adapters and the source fetcher make no external network calls. |
| `BHASHINI_*`, `LLM_*`, `SENTRY_DSN` | empty | Optional providers. Only configure after reviewing provider terms and privacy notice; failures degrade to local behaviour. |
| `USE_SQLITE`, `DATABASE_URL` | SQLite `./yojanasetu.db` | Server database stores no citizen profiles; still restrict file/database access at the OS layer. |

The API does not terminate TLS, set trusted proxy headers, or implement user accounts. Deploy behind a TLS-terminating reverse proxy, restrict network access to the API and database, back up only the zero-PII stores, and keep `ADMIN_API_TOKEN` in a secret manager rather than a committed `.env`.

## 5. Security headers and browser hardening

The FastAPI `SecurityHeadersMiddleware` adds the following to every API response (including errors and rate-limit responses):

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(), camera=()`
- `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'`
- `Cache-Control: no-store` unless the route sets a cache policy (public catalog endpoints set `public, max-age=300, stale-while-revalidate=60`).

The web container's Nginx configuration sets the SPA CSP (`default-src 'self'`, no third-party scripts or frames, `frame-ancestors 'none'`), forbids framing, disables server tokens, serves `sw.js` and `index.html` with `no-cache`, and caches only hashed `/assets/` immutably. The PWA makes no third-party requests by default; optional API calls go to same-origin `/api/` in Compose or loopback in local development.

## 6. Residual risks and operator actions

- **Static admin shared secret.** There are no per-user admin accounts, MFA, rotation workflow, or audit identity beyond the free-text `submitted_by` field. Treat the portal as a trusted-operator tool on a private network and restrict access at the proxy if exposed.
- **In-memory rate limiting.** Limits reset on restart and are not shared across processes. Use a reverse-proxy limiter or shared store for public multi-instance deployments. Client IP trust behind proxies should be configured at the proxy, not assumed by the app.
- **Pattern-based PII rejection.** Regex checks cover common Aadhaar/PAN/account/phone shapes but can miss unusual formatting. Never add identifier fields to schemas; keep free-text surfaces minimal and reviewed.
- **Optional provider data flows.** When an operator enables BHASHINI, an LLM endpoint, or another provider, submitted text (after PII redaction for intake) leaves the device/server to that provider. Review provider retention, cross-border processing, and consent copy first. Mock mode is the safe default.
- **Server data at rest.** The optional server database and rule files are not application-encrypted; they contain aggregate stats, help-center entries, rule history, and PII-screened feedback text. Protect them with OS/volume encryption and backups appropriate to the deployment.
- **Browser storage fallback.** Without Web Crypto, the app stores profile data unencrypted and marks `unavailable`; avoid serving over plain HTTP outside localhost.
- **Dependency and container surface.** No automated SCA/DAST is configured in CI beyond build/test gates. Run dependency audits and image scanning before public releases; rebuild base images regularly.

## 7. Vulnerability reporting

Do not open a public issue for a vulnerability that could expose citizens, bypass admin authentication, or enable SSRF/XSS. Use the repository's private security advisory channel (for example GitHub **Security → Report a vulnerability**) or contact the maintainers through the private channel listed on the project repository. Include the affected commit/version, deployment mode, reproduction steps or proof of concept, and impact. Maintainers should acknowledge reports, agree on a disclosure timeline, fix and add a regression test, and credit reporters if desired. Never include real citizen identifiers in a report; use synthetic values.

## 8. Phase 7B verification checklist

- `npx --prefix apps/web tsc --noEmit` - strict TypeScript, no errors.
- `npm --prefix apps/web test -- --run` - Vitest + axe tests including PII, storage encryption, admin auth, and Q&A guards.
- `npm --prefix apps/web run build` - production PWA build with `dist/sw.js` and `dist/manifest.webmanifest`.
- `npx --prefix apps/web playwright test` - Chromium E2E cover home/intake/results zero-PII storage, language/accessibility controls, Q&A citations and offline fallback, and admin portal rendering with zero console/page errors.
- `python -m ruff check apps/api` and `python -m pytest -q` - lint and API/security regression tests (including `apps/api/tests/test_security_hardening.py`).
