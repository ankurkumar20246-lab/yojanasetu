# YojanaSetu Design System — Warm Paper & Ink

> Adapted from an MIT-licensed OpenDesignMD reference design
> (<https://opendesignmd.com/licenses/>). All third-party brand names,
> product names, and proprietary typeface references have been removed.
> The original reference is MIT licensed; this adaptation keeps that
> permissive license notice.

This is the visual source of truth for `apps/web`. Read it before editing any
UI in `apps/web`. It is a visual layer only: routes, data flow, rules engine,
Dexie storage, APIs, i18n keys, ARIA roles, and tests must not change.

## Overview

YojanaSetu looks like warm, printed stationery rather than a generic app
template. A cream paper canvas holds crisp white panels. Pure black ink carries
headlines, body text, borders, icons, and primary actions. Colour is reserved
for functional meaning: eligibility status, warnings, and errors.

The system is built for:

- **Daylight reading** on low-cost Android screens with high ambient glare.
- **Maximum contrast** (black on cream, white on black) with no subtle greys
  for essential copy.
- **Comfortable touch use** with 48px minimum targets and generous spacing.
- **Indian language support** with `Noto Sans`, `Noto Sans Devanagari`, and
  `Noto Sans Tamil`, plus logical CSS properties for RTL locales.
- **Zero external font downloads**; every font in the stack is a local or
  system font.

Avoid gradients, glass effects, drop shadows, decorative illustration, and
extra accent colours in UI chrome. Flat, confident, and readable wins.

## Colour tokens

All tokens live in `apps/web/src/styles/globals.css` (`@theme` block and
`:root`). Components must reference CSS variables, never raw hex values.

| Token | Value | Role | Contrast check |
|---|---|---|---|
| `--color-canvas` | `#EDEAE3` | Page background, warm paper | — |
| `--color-surface` | `#FFFFFF` | Cards, dialogs, inputs, official panels | — |
| `--color-subtle` | `#F4F1E9` | Hover fills, inset panels, previews | — |
| `--color-line` | `#D5D0C4` | Decorative separators only | Not used for controls |
| `--color-control` | `#5F5A52` | Input/control borders | 5.69:1 on canvas, 6.84:1 on white |
| `--color-ink` | `#000000` | Text, headings, borders, focused actions | 17.48:1 on canvas, 21:1 on white |
| `--color-muted` | `#4C4841` | Secondary copy and metadata | 7.56:1 on canvas, 9.09:1 on white |
| `--color-accent` | `#000000` | Primary buttons, progress, links, icons | 17.48:1 on canvas |
| `--color-accent-hover` | `#2A2722` | Hover for primary actions | 13.9:1 on white |
| `--color-accent-soft` | `#E6E1D6` | Selected cards, toggles, soft banners | Ink 16.11:1 |
| `--color-pass` | `#1F6B45` | Eligible / success text and marks | 6.47:1 on white |
| `--color-pass-soft` | `#E4EFE8` | Success tag and notice fill | Pass text 5.48:1 |
| `--color-warn` | `#8A5200` | Draft, caution, offline text | 6.39:1 on white |
| `--color-warn-soft` | `#FBF0D9` | Warning tag and notice fill | Warn text 5.65:1 |
| `--color-fail` | `#B3261E` | Error, destructive, not-eligible text | 6.54:1 on white |
| `--color-fail-hover` | `#8F1D17` | Destructive solid hover | White 7.9:1 |
| `--color-fail-soft` | `#FBE9E7` | Error fill | Fail text 5.58:1 |
| `--color-focus` | `#000000` | Keyboard focus ring | 17.48:1 on canvas |

### Contrast rules (WCAG 2.1 AA)

- Normal text and meaningful icons: **at least 4.5:1** against their surface.
- Control borders, focus indicators, and selected-state borders: **at least
  3:1** against adjacent surfaces.
- Never rely on colour alone: status tags always contain a text label.
- On the black footer, text uses the cream canvas token (17.48:1) and focus
  rings switch to cream so they stay visible.

## Typography

Use one humanist/neutral sans family for display, body, and labels; one
monospace family for metadata, amounts, dates, and code.

| Token | Stack |
|---|---|
| `--font-sans` | `"Noto Sans", "Noto Sans Devanagari", "Noto Sans Tamil", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` |
| `--font-display` | Same stack as `--font-sans`; hierarchy comes from size and weight |
| `--font-mono` | `ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace` |

No `@font-face` rules, no Google Fonts links, no CDN font imports. System and
locally installed Noto fonts must carry every locale. Hindi and Tamil copy must
stay legible at 16px base size and with the app's `fontScale` control.

| Role | Size | Weight | Line height | Tracking |
|---|---|---:|---:|---:|
| Page title | `clamp(2rem, 1.5rem + 2.4vw, 3rem)` | 800 | 1.15 | -0.03em |
| Section title | `clamp(1.3rem, 1.15rem + 0.6vw, 1.6rem)` | 800 | 1.3 | -0.02em |
| Lead paragraph | `1.125rem` | 400 | 1.6 | 0 |
| Body | `1rem` | 400 | **1.6** | 0 |
| Button / label | `1rem` | 700 | 1.25 | 0 |
| Eyebrow | `1rem` | 600 | 1.3 | 0.08em uppercase |
| Metadata | `0.875rem`–`1rem` mono | 600 | 1.5 | 0.04em where uppercase |

Body copy always keeps `line-height >= 1.6` (easy-read mode raises it to 1.7)
so Devanagari and Tamil matras never collide with neighbouring lines.

## Shape and spacing

| Token | Value | Use |
|---|---|---|
| `--radius-panel` | `22px` | Cards, notices, option rows, dialogs, banners |
| `--radius-control` | `22px` | Buttons and tabs |
| `--radius-field` | `14px` | Text inputs, selects, textareas, code blocks |
| `--radius-tag` | `999px` | Tags, pills, chips, status badges |

- Flat surfaces only: **no box shadows** except the 1px inset used to thicken
  a selected border. No gradients, blur, or glassmorphism.
- Cards are white with a crisp `1px solid` ink border and 22px radius.
- Header and footer are separated from content by a bold `2px solid` ink rule.
- Page content is centered with a comfortable reading width (`46rem` for
  forms and results, `52rem` for scheme detail, `60rem` for admin) and generous
  vertical rhythm (1.25rem–2.5rem between blocks).
- Use logical properties (`margin-inline`, `padding-block`, `inset-inline`,
  `border-inline-start`) so RTL and Indic locales need no layout rewrite.

## Components

### Header and top bar

- Sticky header on the cream canvas with a 2px black bottom rule.
- Bold wordmark with a simple outline landmark icon in ink.
- Navigation links are bold ink pill targets, minimum 48px tall, with a white
  surface and black border on hover.
- Controls are outlined pill buttons (2px ink border) or solid black primary
  buttons. Toggle controls show an explicit On/Off state chip and use the soft
  paper fill plus a thicker border when pressed.
- Sync status uses a pill: pass-soft/pass for online, warn-soft/warn for
  offline. Never colour-only: text is always present.

### Footer

- Solid ink background with cream canvas text, separated by a 2px rule.
- Navigation links are bold cream links with 48px targets and underlined
  affordance; focus rings are cream.
- A single large, low-clutter wordmark closes the page, echoing a printed
  colophon. It is hidden from assistive tech (`aria-hidden="true"`).

### Buttons and controls

- Primary: solid black fill, white text, 22px radius, minimum 48px height,
  bold label. Hover darkens to `--color-accent-hover`.
- Secondary: white fill, 2px black border, black text. Hover uses the subtle
  paper fill.
- Ghost: transparent border and fill, black underlined label on hover.
- Danger: fail border and text on white; solid danger for confirmation.
- Inputs/selects/textareas: white surface, `1px solid --color-control`,
  14px radius, minimum 50px height, 1rem Noto Sans. Focus adds the 3px black
  focus ring and an ink border.
- Every interactive target is at least 48px in the smaller dimension
  (`fontScale`, easy-read, and voice controls included).

### Cards, tags, and notices

- Panels: white surface, 1px ink border, 22px radius, 1.25rem–1.5rem padding.
- Tags and status badges are full pills. Primary tags are solid ink with white
  text. Status tags use the soft status fill, matching border, and dark status
  text (`pass`, `warn`, `fail`), guaranteeing >=4.5:1.
- Notices use the same 22px panel radius with a 4–5px inline-start status bar
  and a tinted status fill. Warning copy remains ink on warn-soft.

### Selection states

Language cards, intake options, and setting toggles show selection with an
unmistakable black border **and** the soft paper fill (`--color-accent-soft`).
The pressed state also carries `aria-pressed="true"` or a checked native input;
visual and programmatic state agree.

### Progress and results

- Progress bars/tracks are pill-shaped: subtle track with a thin control
  border, solid black fill.
- Results group headings use bold display type with a mono count.
- Summary cards emphasize the key benefit amount in large black type; status
  colours appear only on badges, reason dots, and tints.

### Dialogs

- Backdrop `rgba(0, 0, 0, 0.55)`. Panel is white with a 2px ink border, 22px
  radius, 1.5rem padding, and a 48px close target. Escape closes; focus stays
  trapped and is restored on close (unchanged behaviour).

### Print

Print stays black-on-white with `@page { size: A4; margin: 14mm; }`. Header,
footer, navigation, dialogs, and buttons are hidden; cards lose tinted fills
and outlines become black. Screen tokens must never leak colour into print.

## Accessibility (WCAG 2.1 AA)

- **Contrast:** all text >=4.5:1; control borders, focus, and selection >=3:1.
- **Focus visible:** `3px solid #000` outline with `3px` offset everywhere;
  footer/black surfaces override the outline to cream. Never remove outlines
  without an equally visible replacement.
- **Target size:** minimum 48px for touch controls (higher in easy-read mode).
- **ARIA and semantics:** do not change existing landmark, heading, tab,
  dialog, progressbar, radio, or checkbox roles. Tests assert these.
- **Reduced motion:** existing `prefers-reduced-motion` rule stays in force;
  no new animation is required by this system.
- **Modes:** `data-font-scale`, `data-low-literacy`, and
  `data-low-bandwidth` behaviour must keep working. Easy-read keeps its
  bolder buttons, thicker card borders, and larger line height.
- **Daylight legibility:** rely on black-on-cream or white-on-black rather than
  mid-tone greys. Avoid thin 1px grey text or light grey body copy.

## Do and do not

**Do**

- Keep the cream canvas as the page default; do not replace it with white.
- Keep the black solid primary action and the 22px rounded geometry.
- Use weight and scale (800 display, 400 body, 700 labels) for hierarchy.
- Leave generous whitespace between sections and inside cards.
- Keep all UI strings in `messages`/i18n bundles; no hardcoded copy.

**Do not**

- Add decorative accent colours, gradients, glows, or drop shadows.
- Use pure white as the full-page background.
- Shrink touch targets or body line-height below 1.6.
- Download fonts from a third-party CDN or add font packages.
- Modify routes, state, Dexie, APIs, or tests while applying visual changes.
