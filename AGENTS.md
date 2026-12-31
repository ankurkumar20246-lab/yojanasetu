# AGENTS.md — YojanaSetu repository rules

## UI work in apps/web

- Read DESIGN.md before editing UI in apps/web.
- Treat DESIGN.md as the visual source of truth: map its tokens to CSS
  variables in `apps/web/src/styles/globals.css` and keep the visual layer
  separate from routing, data, Dexie, API, ARIA, and i18n logic.
- Visual changes must not break routes, logic, Dexie storage, APIs, i18n,
  ARIA roles/tests, `fontScale`, `lowLiteracyMode`, `lowBandwidthMode`,
  Read Aloud, or 48px minimum touch targets.
- Zero new npm packages for visual work; no external font downloads.
- Verify with `npx --prefix apps/web tsc --noEmit`,
  `npm --prefix apps/web test -- --run`, and
  `npm --prefix apps/web run build` before committing UI changes.
