# YojanaSetu Design System — Modern Sarkari Civic Portal

This is the visual source of truth for `apps/web`. Read it before editing any UI
in `apps/web`. It is a visual layer only: routes, data flow, rules engine, Dexie
storage, APIs, i18n keys, ARIA roles, and tests must not change.

The direction is a modern Indian civic portal: the trust and clarity of a
government service page (UX4G 3.0 / GIGW 3.0 patterns) without pretending to be
an official government website. It uses a tricolour top rule, civic navy
navigation, crisp white panels on an ice-white canvas, saffron notice accents,
green success accents, and honest institutional footer copy.

## Overview

YojanaSetu should feel like a well-run public service counter: formal, calm,
legible, and quick to scan on a low-cost phone in bright daylight. The civic
emblem is an original bridge-and-pillar mark in the public-service idiom. It is
not the National Emblem of India, a government seal, or a stock landmark icon.

The system is built for:

- **Daylight reading** with strong ink-on-white contrast and a restrained
  palette; colour carries meaning, not decoration.
- **Comfortable touch use** with 48px minimum targets for every control.
- **Indian language support** with `Noto Sans`, `Noto Sans Devanagari`, and
  `Noto Sans Tamil`, logical CSS properties for RTL, and line-height at least
  1.6 (1.7 for Hindi and Tamil body text).
- **Zero external font downloads**; fonts resolve from local/system stacks.
- **Low-bandwidth and easy-read modes** that hide decorative icons and raise
  text size, weight, and card borders without changing routes or state.

No gradients, glassmorphism, glow, heavy shadows, chatbot bubbles, or mascot
illustration. Flat surfaces with crisp borders and small corner radii.

## Colour tokens

All tokens live in `apps/web/src/styles/globals.css` (`@theme`). Components use
CSS variables, not raw hex values, except for small functional tints noted
below.

| Token | Value | Role |
|---|---|---|
| `--color-canvas` | `#F4F7FA` | Page background, civic ice-white |
| `--color-surface` | `#FFFFFF` | Cards, dialogs, inputs, header bars |
| `--color-subtle` | `#F1F5F9` | Inset panels, secondary fills |
| `--color-line` | `#CBD5E1` | 1px card and panel borders |
| `--color-control` | `#64748B` | Input and option borders |
| `--color-ink` | `#0F172A` | Primary text and headings |
| `--color-muted` | `#475569` | Secondary copy and metadata |
| `--color-accent` | `#0B3D6F` | Civic navy: primary buttons, nav bar, links |
| `--color-accent-hover` | `#082D54` | Navy hover and utility strip background |
| `--color-accent-soft` | `#EFF6FF` | Selected fill, soft information panels |
| `--color-navy-deep` | `#082D54` | Tier 1 utility strip |
| `--color-pass` | `#006C35` | Eligible, translated, completed, verified |
| `--color-pass-soft` | `#ECFDF5` | Success fill and badges |
| `--color-warn` | `#B45309` | Caution and draft text |
| `--color-warn-soft` | `#FFFBEB` | Notice bar and warning fill |
| `--color-saffron-bright` | `#F59E0B` | Reserved saffron accent |
| `--color-fail` | `#B3251E` | Destructive actions and errors |
| `--color-fail-hover` | `#8F1D17` | Destructive hover |
| `--color-fail-soft` | `#FEF2F2` | Error fill |
| `--color-focus` | `#1157CE` | Keyboard focus ring on light surfaces |
| `--color-footer` | `#0F2942` | Institutional footer background |
| `--color-tricolor-saffron` | `#FF9933` | Top rule and active-nav underline |
| `--color-tricolor-green` | `#138808` | Top rule |
| `--color-border-soft` | `#E2E8F0` | Header separators and quiet dividers |

Notice and selection tints use `#D97706` for the notice left border, `#FDE68A`
and `#BFDBFE` for quiet panel borders, and `#A7F3D0` for success badge borders.

### Contrast rules (WCAG 2.1 AA)

- Normal text and meaningful icons: **at least 4.5:1** against their surface.
  Ink on canvas is 16.6:1; muted text on white is 7.6:1; white on navy is 11:1;
  pass green on soft green is 6.2:1; warning text on `#FFFBEB` is 4.8:1.
- Control borders, focus indicators, and selected-state borders: **at least
  3:1** against adjacent surfaces. `--color-control` is 4.8:1 on white; navy
  and green borders exceed 6:1; focus blue is 6.4:1 on white.
- Never rely on colour alone: status badges always carry a text label, and the
  online/offline badge includes the words `Online` / `Offline`.
- On the navy utility strip and dark footer, focus outlines switch to white and
  text uses white or `#E2E8F0` / `#CBD5E1`.

## Typography

| Token | Stack |
|---|---|
| `--font-sans` | `"Noto Sans", "Noto Sans Devanagari", "Noto Sans Tamil", system-ui, sans-serif` |
| `--font-display` | Same stack as `--font-sans`; hierarchy comes from size and weight |
| `--font-mono` | `"JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace` |

No `@font-face` rules, no Google Fonts links, no CDN imports. All sizes use
`rem` so the `fontScale` control (`normal` 16px, `large` 18px, `xlarge` 20px)
scales the whole interface.

| Role | Size | Weight | Line height | Notes |
|---|---|---|---|---|
| Page title | `clamp(1.9rem, 1.45rem + 2.2vw, 2.75rem)` | 700 | 1.2 | Tight civic heading |
| Section title | `clamp(1.3rem, 1.15rem + 0.6vw, 1.55rem)` | 700 | 1.3 | Clear hierarchy |
| Lead paragraph | `1.125rem` | 400 | 1.65 | Max width 45rem (720px) |
| Body | `1rem` | 400 | 1.6 (1.7 for `hi`/`ta`) | Never below 1rem for prose |
| Button / label | `1rem` | 600–700 | 1.25 | 48px minimum height |
| Metadata | `0.8125rem`–`0.875rem` | 600–700 | 1.4 | Mono for numbers, dates, codes; sans for tags |

Prose blocks are capped at **45rem (720px)**; `.page` uses that width, and
paragraphs inside detail pages and the notice bar follow the same limit.

## Shape and spacing

| Token | Value | Use |
|---|---|---|
| `--radius-panel` | `8px` | Cards, notices, dialogs, banners, panels |
| `--radius-control` | `6px` | Buttons, inputs, selectable rows, tabs |
| `--radius-field` | `6px` | Text inputs, textareas, helper blocks |
| `--radius-tag` | `4px` | Status badges, labels, progress bars, step numbers |

- Flat surfaces only: no drop shadows, gradients, blur, or glassmorphism. The
  only inset shadow used is the current-step underline and voice pulse ring
  (the latter respects reduced motion).
- Cards are white with a **1px `#CBD5E1` border** and 8px radius.
- Selected language, option, and toggle rows use a **2px `#0B3D6F` border**
  with an `#EFF6FF` fill.
- Language and scheme cards carry a subtle **3px top accent** in civic navy
  (`#0B3D6F`); eligible scheme cards use green (`#006C35`).
- The header and footer separate cleanly by border colour and navy fills.
- Use logical properties (`margin-inline`, `padding-block`, `inset-inline`,
  `border-inline-start`) so RTL and Indic locales need no layout rewrite.

## Components

### Header (three tiers)

1. **Tricolour rule** — a 3px full-width strip with three equal segments:
   `#FF9933`, `#FFFFFF`, `#138808`.
2. **Tier 1 utility strip** — `#082D54`, white text, thin `|` dividers, no
   rounded pills. On the left: the visible **Skip to main content** link, the
   compact `ONLINE` / `OFFLINE` dot badge, sync status text and actions, and
   the subtle **Volunteer / CSC Assisted Mode** toggle. On the right: flat
   **Read aloud**, a grouped `A- | A | A+` text-size control, **Easy read**,
   **Low data**, install action when available, the language selector, and a
   compact red-accent **Delete my data** action. Pressed toggles use a
   translucent white fill and a saffron bottom rule. Every control is 48px
   tall.
3. **Tier 2 brand bar** — white, `#E2E8F0` bottom border. The original civic
   bridge-and-pillar SVG emblem sits beside the bilingual lockup
   `YojanaSetu | योजनासेतु`, the subtitle
   `Citizen Welfare Scheme Eligibility Portal · Central & Uttar Pradesh`, and
   on wide desktop screens the trust badge
   `20 Verified Schemes · Zero-PII · Works Offline`.
4. **Tier 3 primary navigation** — solid `#0B3D6F` with white links:
   Check schemes, View results, Checklist, Family, Nearby help, Reminders, and
   Ask a question. The active link (`aria-current="page"`) has a 3px saffron
   underline and white text. Below 960px the links collapse behind a full-width
   Menu toggle with `aria-expanded`, and the brand trust badge is hidden below
   1024px.

Only one skip link exists, inside the utility strip.

### Citizen notice bar

A static, non-scrolling `#FFFBEB` bar with a 4px `#D97706` left border appears
under the header on the home and intake routes. It contains a rectangular
`INFO` / `सूचना` tag (4px radius, `#D97706` outline) and the message:

`Your answers stay private on this device — works offline in Hindi, Tamil & English`

It is not a live region and carries no `note` role.

### Step indicator

The three-step flow uses a shared horizontal numbered progress bar:
`1. Language` → `2. Household Details` → `3. Eligible Schemes`. The current
step has a navy numbered block, `#EFF6FF` segment fill, and a 3px navy bottom
rule; completed steps use green fill and soft green tint. The visible number is
decorative; screen readers receive the step number in the label, and the
current `<li>` carries `aria-current="step"`.

### Buttons and controls

- **Primary:** solid navy fill, white text, 1px navy border, 6px radius,
  48px minimum height, 600–700 weight. Hover darkens to `#082D54`.
- **Secondary:** white fill, 1px navy border, navy text. Hover uses
  `#EFF6FF`.
- **Ghost:** transparent background and border, navy label; hover adds an
  underlined label and soft fill.
- **Danger:** white fill, `#B3251E` border and text; hover uses
  `#FEF2F2`. Solid danger is used for the final delete confirmation.
- **Inputs/selects/textareas:** white surface, 1px `#64748B` border, 6px
  radius, 50px minimum height, 1rem Noto Sans. Focus adds the 3px `#1157CE`
  ring and navy border.
- **Tags/badges:** 4px rectangular corners, 1px matching border, 0.8125rem
  bold sans label. Primary tags are navy with white text; status tags use the
  soft fill and dark status text. No full-pill tags.
- Every interactive target is at least 48px in the smaller dimension, including
  font size, easy read, voice, and mobile navigation controls.

### Cards, language cards, and scheme cards

- Panels are white with a 1px `#CBD5E1` border, 8px radius, and 1.25–1.5rem
  padding.
- Language cards are white bordered panels with a 3px navy top accent.
  Selected cards get a 2px navy border and `#EFF6FF` fill. Core language cards
  show a green **Fully translated** badge: soft green on unselected cards,
  solid `#006C35` with white text when selected.
- Scheme cards are white bordered panels with a 3px navy top accent; eligible
  scheme cards use a 3px green top accent. Status badges sit in a wrap row with
  confidence and draft tags.
- Summary cards use a 4px navy left border; the estimated annual benefit sits
  in a soft blue inset block with large ink type.
- Notices use the 8px panel radius with a 4px inline-start status bar and
  tinted fill. Warning copy remains ink on `#FFFBEB`.

### Selection states

Language cards, intake options, and setting toggles show selection with a 2px
navy border **and** the `#EFF6FF` fill. The pressed state also carries
`aria-pressed="true"` or a checked native input; visual and programmatic state
always agree.

### Progress, checklists, and results

- Progress tracks are 4px rounded rectangles with a light `#E2E8F0` track and
  solid navy fill.
- Checklist cards that are done use a green left bar, a light green border, and
  a soft green fill.
- Reason bullets are small status dots; results group headings use section type
  with a mono count.
- Dialogs use a dark navy-tinted backdrop (`rgba(15, 23, 42, 0.55)`), a white
  panel with a 1px border and 3px navy top accent, 8px radius, and a 48px close
  target. Escape, focus trap, and focus restore behaviour are unchanged.

### Footer

- Deep navy `#0F2942` background with light `#CBD5E1` copy and white headings.
- Multi-column layout: brand lockup and tagline; quick links (all existing
  routes, two-column list with 48px targets); scheme freshness note; privacy
  guarantee. At 640px it becomes two columns; at 960px four columns with a
  bottom strip split between disclaimer and official links.
- The bottom strip states plainly that YojanaSetu is an independent,
  open-source citizen portal, is not an official Government of India website,
  and links out to `india.gov.in`, `MyScheme`, and `up.gov.in` with external
  link icons. Focus rings switch to white.

## Accessibility (WCAG 2.1 AA)

- **Contrast:** all normal text >=4.5:1; control borders, focus, selection, and
  meaningful UI boundaries >=3:1.
- **Focus visible:** `3px solid #1157CE` outline with `3px` offset everywhere
  on light surfaces; white outlines on the navy utility strip, nav bar, and
  footer.
- **Target size:** minimum 48px for all touch controls, including footer and
  utility strip links; easy-read mode keeps larger targets and heavier borders.
- **ARIA and semantics:** existing landmark, heading, tab, dialog, progressbar,
  radio, checkbox, note, status, and navigation roles and accessible names
  remain unchanged. The footer navigation keeps its labelled `navigation`
  landmark.
- **Reduced motion:** the existing `prefers-reduced-motion` rule stays in force.
- **Modes:** `data-font-scale`, `data-low-literacy`, and
  `data-low-bandwidth` behaviour keep working. Easy-read raises body line
  height, button weight/size, and card borders; low-bandwidth hides decorative
  icons.
- **Touch and language:** Hindi and Tamil body text uses line-height 1.7, and
  all spacing uses logical properties.

## Print

Print stays black-on-white with `@page { size: A4; margin: 14mm; }`. Header,
utility strip, notice bar, footer, navigation, dialogs, voice mic, and buttons
are hidden; printed cards lose fills and use black borders. Screen colour tokens
never leak into print.

## Do and do not

**Do**

- Keep the ice-white canvas, crisp white panels, crisp 1px borders, and small
  6px / 8px / 4px corner radii.
- Keep navigation navy, notices `#FFFBEB` with a `#D97706` left rule, success
  green, and danger red.
- Use the tricolour rule, original bridge-and-pillar emblem, bilingual lockup,
  and institutional footer disclaimer.
- Keep every UI string in the `en` / `hi` / `ta` locale bundles; no hardcoded
  copy.
- Preserve all routes, state, Dexie, APIs, rules, and accessible names.

**Do not**

- Use gradients, glass, glow, heavy shadows, rounded-full pills, or black
  primary chrome.
- Use the National Emblem, government seals, stock robot imagery, or copy that
  implies official government ownership.
- Shrink body text below 1rem or Hindi/Tamil line-height below 1.7.
- Download fonts from a CDN or add npm packages for visual work.
- Modify routes, state, Dexie, APIs, or tests while applying visual changes.
