# @yojanasetu/web

Citizen-facing React + TypeScript application for YojanaSetu. Phase 5 builds on the mobile-first installable PWA with Family Mode, a non-mutating What-If Simulator, an offline-first Nearby Help directory with scam guidance and report status, local deadline reminders with `.ics` export and opt-in notifications, and a zero-persistence Assisted CSC Mode. It runs with zero environment variables, never sends profile data to a server by default, and evaluates eligibility in the browser with `@yojanasetu/rules-engine`.

## Run locally

From `apps/web` (after `npm install` at the repository root):

```powershell
npm run dev        # syncs schemes, then starts Vite on http://localhost:5173
npm run build      # syncs schemes, runs tsc --noEmit, then vite build
npm run preview    # serves the production build on http://localhost:4173
npm test           # syncs schemes, then runs Vitest + Testing Library + axe-core
npm run typecheck  # tsc --noEmit
npm run sync-data  # compiles YAML schemes, languages.json, and bundled help centers into src/generated
```

All scripts are Node `.mjs` scripts and work on Windows PowerShell without Unix shell tools.

The service worker and manifest are generated only by the production build, so use `npm run preview` (or an HTTPS deployment) to exercise offline loading, install prompts, and cache updates. `npm run dev` and `npm test` run without a service worker.

## Routes

| Route | Page | Notes |
| --- | --- | --- |
| `/` | Onboarding | Language cards (23 languages in native script), privacy/consent, "Start by Voice" link, easy-read and low-data toggles, and the "Volunteer / CSC Assisted Mode" toggle |
| `/intake` | Conversational intake | One question per screen, Back, Skip, Jump to Results, `?focus=<field>` mode, optional free-text extraction, floating voice microphone, and an active-member pill when the household has more than one member |
| `/voice` | Guided voice flow | Oversized Listen / Speak / Next / Skip / Results controls; auto-reads question and choices; repeats the heard answer before advancing |
| `/results` | Results | Local `evaluateAll`, grouped statuses, reasons, missing fields, benefit estimate, conflict and safety notices, collapsible What-If Simulator, checklist/share/help links, and the active-member pill |
| `/checklist` | Document checklist | Deduplicated documents for `ELIGIBLE`/`LIKELY` schemes, Dexie-persisted "I already have this" ticks, progress bar, print and `.txt` export, share sheet, empty state linking to `/intake` |
| `/family` | Family Mode | Up to 8 non-PII members, shared household field copy, add/remove, activate/edit a member's answers, combined conflict-aware Household Summary card, expandable per-member results |
| `/help` | Nearby Help & Safety | Offline-first help directory (online API with bundled UP fallback), state/district/type filters, `tel:`/Maps links, Scam & Safety Guidance with 1930/1076 contacts, and "My Submitted Reports" status from Dexie |
| `/reminders` | Deadline reminders | Prefilled from scheme detail, create/mark done/delete local reminders, "Download Calendar (.ics)" (RFC 5545), opt-in "Enable Browser Notifications", and in-memory-only notice in Assisted Mode |
| `/schemes/:slug` | Scheme detail | Metadata, documents, online/offline steps, official `.gov.in` link, helpline, draft disclaimer, application helper, "Is this wrong?" feedback, and "Set deadline reminder" link |

Unknown routes return to `/`.

## What is in the app

| Area | Location | Notes |
| --- | --- | --- |
| Entry, routes, PWA | `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts` | Routes above; `registerSW({ immediate: true })` registers the Workbox service worker in production builds |
| State | `src/state/AppContext.tsx`, `src/state/storage.ts` | In-memory React state hydrated from encrypted Dexie rows after a one-way migration, including `familyMembers`, `activeMemberId`, and `assistedMode`; one-tap delete resets profile/family/reminders/consent, wipes all Dexie tables including the device key and reminders, and clears `localStorage`/`sessionStorage` while keeping language, reading options, and text-size preferences. Assisted Mode skips all persistence and exposes `instantResetCitizen()` |
| Encrypted storage | `src/storage/{crypto,db,appState,keys}.ts` | Dexie database `yojanasetu` v2: `meta`, `encryptedState` (`profile`, `preferences`, `familyMembers`, `activeMemberId`, `lastEvaluationSnapshot`), `checklistState` (`{ docId, checked, updatedAt }`), `feedbackQueue` (`{ clientReportId, schemeId, issueType, description, language, status, createdAt, syncedAt }`), and non-PII `reminders` (`id`, `schemeSlug`, `schemeTitle`, `dueDate`, `note`, `enabled`, `lastNotifiedAt`, `createdAt`). AES-GCM 256 uses a non-extractable device `CryptoKey` in `meta`; a missing Web Crypto API is flagged as `mode: "unavailable"` and never silently claims encryption |
| Legacy migration | `src/storage/appState.ts` | First boot moves Phase 3 `yojanasetu:v1` and `yojanasetu:feedback-queue:v1` into encrypted Dexie rows, converts queued reports to pending camelCase rows, removes both legacy `localStorage` keys, writes a migration marker, and loads Phase 4 databases with a `self`-only family default; legacy Assisted snapshots are discarded without Dexie writes |
| Connectivity and sync | `src/state/SyncContext.tsx`, `src/services/{sync,feedbackQueue}.ts` | Top bar online/offline pill, pending report count, "Sync Now" when online, sync status messages, and optional "Install app" from `beforeinstallprompt`; pending reports replay on boot, on the window `online` event, and manually via "Sync Now"; `/help` lists queued report status |
| i18n | `src/i18n/` | `en.json` is bundled; `hi.json` and `ta.json` are lazy chunks; all 23 registry languages are selectable in native script; untranslated languages show English with a notice; each locale has 565 identical keys |
| Data | `src/lib/data.ts`, `src/generated/` | Generated by `scripts/sync-schemes.mjs` from `schemes/**/*.yaml`, `packages/rules-schema/languages.json`, and the seven seeded help centers mirrored from `apps/api/app/db/seed.py` into `help-centers.json` |
| Family Mode | `src/lib/family.ts`, `src/pages/FamilyPage.tsx`, `src/components/ActiveMemberPill.tsx` | Up to 8 non-PII members (`self | spouse | parent | child | other`), optional copy of shared household fields, deterministic `evaluateAll()` per member, conflict-aware `memberBenefitTotal()` so no member double-counts mutually exclusive schemes, combined Household Summary card, expandable results, and active-member edit/switch |
| What-If Simulator | `src/components/WhatIfSimulator.tsx`, `src/lib/whatIf.ts` | Collapsible panel on `/results`; cloned draft profile with labelled controls for age, income/range, land, ration card, bank account, and DBT; live offline evaluation; live Delta Summary with Newly Eligible/Upgraded and No Longer Eligible/Downgraded; Reset to actual answers; Apply to my profile only on explicit action |
| Nearby Help & safety | `src/pages/HelpPage.tsx`, `src/services/help.ts`, `src/types/help.ts` | Online `GET /api/v1/help-centers` with seamless bundled UP fallback and "Offline directory" badge; state/district/type filters; `tel:` and Maps links; `needs_verification` warnings; Scam & Safety Guidance (`tel:1930`, `https://cybercrime.gov.in/`, `tel:1076`); My Submitted Reports panel from `feedbackQueue` |
| Reminders and notifications | `src/pages/RemindersPage.tsx`, `src/services/reminders.ts`, `src/components/{DueSoonBanner,ReminderNotifier}.tsx` | Local date validation and PII check on notes; create/mark done/delete; RFC 5545 `.ics` download with CRLF, escaping, and 75-octet folding; always-visible accessible Due Soon banner (due today/overdue/within 3 days); explicit "Enable Browser Notifications" button; native notifications only when permission is already granted and not yet notified today; unsupported/denied states degrade silently |
| Assisted CSC Mode | `src/components/AssistedBanner.tsx`, `src/state/AppContext.tsx` | Toggle on `/` and top bar; persistent banner "Assisted Mode Active — No citizen data is saved on this device" with "Next Citizen (Reset)"; citizen, family, evaluation, and reminder state stay in React memory only; reset navigates to `/intake` and preserves language, font scale, and accessibility modes; `/reminders` shows the in-memory notice |
| Intake | `src/pages/IntakePage.tsx`, `src/components/intake/QuestionForm.tsx`, `src/components/voice/VoiceMicButton.tsx` | One question at a time, Skip on every step, Back, Jump to Results after 3 answers, `?focus=<field>` mode, optional free-text extraction, floating 56px+ microphone with listening pulse and assertive transcript status, active-member pill for multi-member households |
| Voice | `src/services/{voice,voiceLexicon,readable}.ts`, `src/components/voice/*`, `src/pages/VoiceFlowPage.tsx` | Browser-first TTS (`speak`/`stopSpeaking`) and one-shot ASR (`startListening`); EN + HI navigation commands and spoken answers; optional BHASHINI hooks; persistent top-bar Read Aloud/Stop backed by active `<main>` text (including new Phase 5 pages); guided `/voice` flow |
| Results | `src/pages/ResultsPage.tsx`, `src/lib/evaluation.ts` | `evaluateAll` runs locally; grouped Eligible / Likely / Need More Info / Not Eligible cards with reasons, confidence, draft tag, benefit estimate, conflict warning, safety notice with `/help` link, checklist link, share sheet, active-member pill, and What-If Simulator |
| Scheme detail | `src/pages/SchemeDetailPage.tsx`, `src/components/HelperCard.tsx`, `src/components/FeedbackDialog.tsx` | Metadata, documents, online and offline steps, official `.gov.in` link, helpline, deadlines, draft disclaimer, read-only helper with per-field copy, "Set deadline reminder" link to `/reminders`, and "Is this wrong?" feedback that submits online or queues in Dexie |
| Checklist and print | `src/pages/ChecklistPage.tsx`, `src/services/checklist.ts`, `src/state/useChecklist.ts`, `src/lib/download.ts` | Deduplicated documents with requiring schemes and mandatory flag; live "X of Y documents ready (Z%)" and accessible progress bar; print-only summary via `@media print`; "Print / Save PDF" (`window.print()`); `.txt` download named `yojanasetu-checklist-YYYY-MM-DD.txt`; shared download helper also writes `.ics` |
| Share | `src/components/share/ShareSheet.tsx`, `src/services/share.ts` | Zero-PII summary of scheme names, official links, helplines, missing documents, and disclaimer; WhatsApp (`https://wa.me/?text=...`), SMS (`sms:?body=...`), Copy Summary, and offline inline SVG QR from the bundled `qrcode` package |
| Optional API client | `src/services/api.ts` | Matches `docs/openapi.json` with a 4 second timeout; targets `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`) and silently degrades to local behavior; adds `fetchHelpCenters()` for `/api/v1/help-centers` |
| PWA config | `vite.config.ts`, `public/icons/` | `vite-plugin-pwa` Workbox `generateSW` with `autoUpdate`, manifest with `YojanaSetu` name/start URL/standalone/theme colors, valid 192/512/maskable PNG icons, precache of JS/CSS/HTML/JSON/icons/locales, and `navigateFallback: "/index.html"` |
| Tests | `src/__tests__/`, `src/test/` | 12 files / 82 tests covering storage/sync, voice, checklist/share, family mode, What-If Simulator, help/safety, reminders/Assisted Mode, onboarding, intake/results, scheme detail, library/privacy, and axe accessibility on ten surfaces |

## Voice behavior

- **Read Aloud / Stop** in the top bar reads the active page's primary content using the chosen language (`hi-IN`, `ta-IN`, `en-IN`, or a same-language voice fallback).
- **`/intake` microphone** fills the current answer from speech or executes an English or Hindi voice command.
- **`/voice`** speaks each question and its choices, listens on demand, repeats the heard answer for confirmation, then advances. Skip and Next require no typing; Results warns if too few answers exist yet.
- **Commands:** `next` / `आगे`, `back` / `पीछे`, `skip` / `छोड़ें`, `results` / `परिणाम`, `checklist` / `दस्तावेज़`, `read` / `पढ़ें`, `stop` / `रुको`.
- **Graceful degradation:** unsupported speech synthesis, unsupported recognition, offline state, denied microphone permission, and no-speech errors show localized non-blocking messages; typing always remains available.

## Privacy and storage

- No field collects Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords. Free-text, feedback, family labels, and reminder notes are checked for 12-digit sequences, PAN, and mobile-number patterns before saving or requesting.
- Profile answers, family-member profiles/labels, and preferences are stored only in encrypted Dexie rows (AES-GCM 256 with a non-extractable device key) after migration from Phase 3 `localStorage`; the raw `encryptedState` rows contain ciphertext and IV, not plaintext answers. Reminders are non-PII scheme metadata plus a validated note in the `reminders` table.
- Assisted CSC Mode keeps citizen, family, evaluation, and reminder data in React memory only: enabling it wipes previously persisted rows, persistence effects are skipped while active, `/reminders` shows the in-memory notice, and "Next Citizen (Reset)" clears profile/family/reminders while preserving language, font scale, low-literacy/low-bandwidth modes, and Assisted Mode before navigating to `/intake`.
- The share summary and QR/link payloads exclude every profile answer (age, income, category, district, occupation, etc.) and contain only public scheme details and missing documents. Print and `.txt` exports include allow-listed non-PII profile attributes because they are personal working documents, never identifiers.
- One-tap "Delete my data" clears all five Dexie tables (including the device key and reminders), `localStorage`, and `sessionStorage`, and resets profile/family/reminders/consent in memory. The Workbox Cache Storage contains only public app-shell assets, including the bundled public help directory.
- No tracking, advertising, or telemetry SDK is present.

## Optional backend and adapters

The app is fully functional without the backend. Setting `VITE_API_BASE_URL` (for example in `apps/web/.env.local`) enables optional calls to `POST /api/v1/intake/extract`, `POST /api/v1/explain`, `POST /api/v1/feedback`, and the `/help` directory's `GET /api/v1/help-centers`. Only the free-text box (after the client-side PII guard passes), the feedback form, the online help directory lookup, and the opt-in BHASHINI voice mode send anything; eligibility results, Family Mode, What-If simulations, and reminders are always computed or stored in the browser. `/help` seamlessly falls back to the bundled public directory on offline, timeout, invalid payload, or network failure and marks it with an "Offline directory" badge. Set `VITE_VOICE_BACKEND=bhashini` to try `POST /api/v1/voice/tts` (and use the exported `/api/v1/voice/asr` hook) before falling back to browser speech or local behavior. When the service is missing, slow, or returns an error, the UI shows a friendly local fallback. Feedback is submitted immediately when online and retried from Dexie when connectivity returns; HTTP 200/201/409 mark reports synced, 422 marks failed, and network errors leave them pending.

## Not in Phase 5

Phase 6 work (admin portal, change monitor/Celery jobs, optional RAG Q&A, and additional scheme YAML seeds) and Phase 7 work (Docker/Compose, CI workflows, Playwright end-to-end tests, and release hardening) were not started. Additional Scheduled Language bundles beyond `en`/`hi`/`ta` and verified visual RTL layouts remain deferred. Phase 5 ships no chart, map SDK, date-picker, PDF, or canvas library: the help directory uses plain links, the print action uses the browser dialog, `.txt`/`.ics` exports are plain text, and the delta summary is a text list and live region.

## Hard constraints

- No field collects Aadhaar numbers, bank account numbers, PAN, phone numbers, OTPs, or passwords. Free-text and feedback inputs are checked for 12-digit sequences, PAN, and mobile-number patterns before any request is made.
- Citizen data stays on the device by default. Eligibility status is rendered only from deterministic rules-engine output.
- The interface does not describe YojanaSetu as a government portal and uses no government emblems. Rendered UI copy never uses the string "AI".
- Visual tokens live in `src/styles/globals.css`: canvas `#FAF9F6`, surface `#FFFFFF`, ink `#1C1917`, accent `#1E4D40`, status colours, 1px borders, flat surfaces, and no external fonts or gradients.
