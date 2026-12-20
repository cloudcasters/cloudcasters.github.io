# Spec: Cloud Casters Official Brand Logo & Ocean-Blue Theme Alignment

- **Spec ID**: `spec-official-brand-theme-and-logo`
- **Status**: Approved — reconciled and verified across 2 `doubt-driven-development` cycles (no codebase changes made yet)
- **Scope**: Scoped visual identity, logo asset, and design-token rebrand inside the existing `cloudcasters.github.io` static Astro 5 system (single cohesive capability; Phase 0 multi-module decomposition not required)
- **Source Intent**: [docs/intents/intent-official-brand-theme-and-logo.md](../intents/intent-official-brand-theme-and-logo.md)
- **Project Rules**: [AGENTS.md](../../AGENTS.md)

---

## Assumptions

The following assumptions govern this specification. Flag any correction before moving to planning or implementation:

1. **Zero new npm dependencies**: No packages are added or upgraded in `package.json`. Astro `5.18.2` natively supports `.svg` component imports (`SvgComponent & ImageMetadata`) and `sharp@0.34.5` is already installed for `astro:assets` `<Image />` and deterministic PNG icon rendering.
2. **Self-contained canonical logo geometry**: Exact sRGB hex colors and geometric coordinates measured from the user-supplied `904×672` official Cloud Casters PNG are embedded directly in Section 3.1 so `src/assets/images/cloudcasters-logo.svg` and `public/favicon.svg` are 100% deterministic even in a fresh session without the source PNG on disk.
3. **Favicon & Touch Icon strategy (Confirmed)**: Ship `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />` **before** `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` (so Chromium prefers the crisp vector SVG while legacy browsers fall back to PNG), plus `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />` (opaque dark obsidian/ocean-blue tile with safe-zone padding for iOS squircle clipping) in `src/layouts/BaseLayout.astro`.
4. **Backwards-compatible cover paths & web-weight budget**: Both `/images/podcast-cover.png` (primary default in `SITE.defaultCoverImage`, `ep-001`, `ep-002`, OG/Twitter meta, JSON-LD) and `/images/podcast-cover.svg` (referenced by draft `ep-003`, unit tests, and `e2e/player-persistence.spec.ts`) remain valid on disk at their existing URLs. `public/images/podcast-cover.png` stays web-optimized (`800×800`, `< 120 KB`) so unresized UI thumbnails and Episode Detail LCP do not regress.
5. **Layout, routes, and features are frozen**: Only brand marks, theme color tokens, hardcoded amber hero overlays, stale warm-amber `en.ts` image alt text / CSS comment, default podcast cover art, `studio-hero.png` lighting, and targeted characterization assertions change. `studio-about.png` remains unchanged.
6. **Existing test contracts stay intact**: All existing unit, script, E2E, characterization, and WCAG 2.1 AA tests must pass without weakening or deleting any assertion.

---

## 1. Objective

Replace Cloud Casters' placeholder brand marks (vanilla microphone SVGs in Header/Footer, legacy indigo/pink cloud in `favicon.svg` and `podcast-cover.svg`) and warm burnt-amber color palette with the **official transparent vector Cloud Casters logo** and a **WCAG 2.1 AA–verified Ocean Teal / Cerulean / Ice Sky theme** across **Cool Cloud Paper (Light default)** and **Obsidian + Cool Slate-Blue Studio (Dark mode)**, accompanied by updated brand-aligned cover art and cool-lit hero studio photography — while preserving 100% of existing layout structure, playback, video, LGPD consent, GA4 analytics, SEO, i18n key parity, and accessibility behavior.

### Tech Stack (Verified Installed Versions)

- **Framework**: `astro@5.18.2` (`output: 'static'`, `ClientRouter`, native SVG Components, `astro:assets` with `sharp@0.34.5`)
- **Islands**: `preact@10.29.8` + `@astrojs/preact@4.1.3` (`jsxImportSource: "preact"`)
- **Styling**: `tailwindcss@4.3.5` + `@tailwindcss/vite@4.3.5` + `--cc-*` CSS custom properties (`@fontsource/poppins@5.3.1`)
- **Testing**: `vitest@4.1.12` (`jsdom`), `@playwright/test@1.66.1`, `@axe-core/playwright@4.14.1` (`axe-core@4.14.1`)

---

## 2. Where It Hooks In (System Integration Map)

Because the existing UI already routes styling through `--cc-*` CSS custom properties in `src/styles/tokens.css`, this rebrand hooks into a tight, auditable set of files with zero changes to Preact island logic, stores, schemas, or i18n keys.

### 2.1 File-Level Hook Points

| Layer                     | File(s)                                                                                                                         | Exact Hook / Change Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Canonical Logo SVG**    | `src/assets/images/cloudcasters-logo.svg` _(new)_                                                                               | Pure-primitive, transparent, `id`-free vector SVG of the official Cloud Casters logo (`viewBox="0 0 812 584"`, ratio `1.390:1`, exact coordinates in Section 3.1). Imported directly via Astro 5.18.2 native SVG Component support.                                                                                                                                                                                                                                                                                                       |
| **Header Brand Lockup**   | `src/components/Header.astro`                                                                                                   | Import `CloudCastersLogo` from `../assets/images/cloudcasters-logo.svg`. Replace `<span class="cc-brand-mark">...</span>` with `<CloudCastersLogo width={44} height={32} class="cc-brand-logo" aria-hidden="true" focusable="false" />` directly beside `<span class="cc-brand-name">{SITE.name}</span>` inside `<a href={getPagePath(locale, 'home')} class="cc-brand">`. Replace `.cc-brand-mark` CSS with `.cc-brand-logo { display: block; flex-shrink: 0; }`.                                                                        |
| **Footer Brand Lockup**   | `src/components/Footer.astro`                                                                                                   | Import `CloudCastersLogo` from `../assets/images/cloudcasters-logo.svg`. Replace `<span class="cc-footer-mark">...</span>` with `<CloudCastersLogo width={39} height={28} class="cc-footer-brand-logo" aria-hidden="true" focusable="false" />` directly beside `<span class="cc-footer-title">{SITE.name}</span>` inside `<a class="cc-footer-logo">`. Replace `.cc-footer-mark` CSS with `.cc-footer-brand-logo { display: block; flex-shrink: 0; }`.                                                                                   |
| **Favicon & Touch Icons** | `public/favicon.svg`, `public/favicon-32x32.png` _(new)_, `public/apple-touch-icon.png` _(new)_, `src/layouts/BaseLayout.astro` | Replace legacy indigo/pink `public/favicon.svg` with the transparent official logo centered in `viewBox="0 0 64 64"`. Render `public/favicon-32x32.png` (`32×32` transparent PNG) and `public/apple-touch-icon.png` (`180×180` opaque RGB PNG on `#050505`/`#081b26` radial ocean-blue tile, 72% logo safe zone) via `sharp`. Wire in `BaseLayout.astro` in exact order: `favicon-32x32.png` → `favicon.svg` → `apple-touch-icon.png`.                                                                                                    |
| **Design Tokens**         | `src/styles/tokens.css`                                                                                                         | Replace Warm Paper / Warm-Brown Obsidian and Burnt Amber `--cc-*` values (and update stale warm-amber comments on lines 3, 39, 101) with Cool Cloud Paper (light) + Obsidian Slate-Blue (dark) and the 3-tone Ocean Teal / Cerulean / Ice Sky palette (Section 3.2). Add `--cc-selection-bg` and `--cc-selection-text`.                                                                                                                                                                                                                   |
| **Global Styles**         | `src/styles/global.css`                                                                                                         | Update `::selection` from shorthand `background: var(--cc-accent-glow); color: #111111;` to explicit `background-color: var(--cc-selection-bg); color: var(--cc-selection-text);` per MDN `::selection` allowed properties; update stale amber comment on line 119. Keep all `.cc-*` primitives and `@custom-variant dark` / `@theme inline` unchanged.                                                                                                                                                                                   |
| **Homepage Overlays**     | `src/pages/index.astro`                                                                                                         | Update the 3 hardcoded amber dark-overlay styles (lines ~620, 662–664, 684): `.cc-hero-center-play` outer pulse ring (`rgba(1, 152, 219, 0.18)`), `.cc-hero-new-pill` (`rgba(1, 152, 219, 0.22)` bg / `rgba(145, 217, 248, 0.42)` border / `#91d9f8` text), and `.cc-hero-overlay-title:hover` (`#91d9f8`).                                                                                                                                                                                                                               |
| **English Hero Alt Text** | `src/i18n/en.ts`                                                                                                                | Update `'home.heroImageAlt'` (line 26) from `'Studio condenser broadcast microphone lit by warm amber studio lighting'` to `'Studio condenser broadcast microphone lit by cool ocean-blue studio lighting'` so English alt text matches the regenerated `studio-hero.png` (`pt-br.ts:24` is already color-neutral). Zero keys added or removed.                                                                                                                                                                                           |
| **Default Cover Art**     | `public/images/podcast-cover.png`, `public/images/podcast-cover.svg`                                                            | Replace both with the unified `1:1` square design: official Cloud Casters logo mark centered cleanly (no small text lockup) on an opaque dark obsidian + ocean-teal/cerulean ambient studio backdrop (`podcast-cover.png` rendered via `sharp` at `800×800`, `< 120 KB`; `podcast-cover.svg` at `viewBox="0 0 800 800"`).                                                                                                                                                                                                                 |
| **Hero Studio Photo**     | `src/assets/images/studio-hero.png`                                                                                             | Regenerate widescreen broadcast condenser microphone photograph with subtle cool ocean-teal & sky-blue studio rim lighting/bokeh (automatically optimized via existing `<Image src={studioHero} />` in `src/pages/index.astro`).                                                                                                                                                                                                                                                                                                          |
| **E2E Characterization**  | `e2e/characterization.spec.ts`                                                                                                  | Add assertions verifying that `header .cc-brand svg` and `footer .cc-footer-logo svg` render with `aria-hidden="true"`, that `<head>` renders `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">` before `<link rel="icon" type="image/svg+xml" href="/favicon.svg">` plus `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`, and that `/favicon.svg`, `/favicon-32x32.png`, `/apple-touch-icon.png`, `/images/podcast-cover.png`, and `/images/podcast-cover.svg` return HTTP `200`. |

### 2.2 Automatic Downstream Propagation (Zero Edits Needed)

The following files consume `--cc-*` tokens and `/images/podcast-cover.png` automatically without modification:

- `src/components/PersistentPlayer.tsx`, `src/components/MediaToggle.tsx`, `src/components/ConsentBanner.tsx` (Preact islands)
- `src/components/EpisodeCard.astro`, `src/components/SubscribeBar.astro`, `src/components/ThemeToggle.astro`, `src/components/SeoHead.astro`
- `src/pages/episodios/index.astro`, `src/pages/episodios/[slug].astro`, `src/pages/sobre.astro`, `src/pages/privacidade.astro`, `src/pages/404.astro`
- `src/content/episodes/pt-br/ep-001-*.mdx`, `ep-002-*.mdx`, `ep-003-*.mdx`, `src/i18n/pt-br.ts`, and `src/data/site.ts`

### 2.3 SVG Accessibility, Inline Safety & Asset Rules

- **Native Astro 5.18.2 SVG Component** (`https://docs.astro.build/en/guides/images/#svg-components`): Importing `src/assets/images/cloudcasters-logo.svg` in `.astro` files inlines the `<svg>` directly in static HTML and forwards `width`, `height`, `class`, `aria-hidden`, and `focusable` onto the root `<svg>`.
- **No `id` attributes inside `cloudcasters-logo.svg`**: Astro's `createSvgComponent` verbatim-inlines SVG child markup at every call site (`Header.astro` and `Footer.astro` on every page). The logo SVG MUST NOT declare any `id`, `<defs>`, `<clipPath>`, or `<linearGradient>` references, preventing duplicate DOM IDs.
- **Single Brand Link (WCAG Technique H2)**: Inside `Header.astro` and `Footer.astro`, the logo SVG and `<span>Cloud Casters</span>` remain inside one `<a href={getPagePath(locale, 'home')}>`. Because visible text already names the link, the `<svg>` receives `aria-hidden="true"` and `focusable="false"` (never put `aria-hidden="true"` on the wrapping `<a>`).
- **Favicon `<link>` Precedence (`BaseLayout.astro`)**: Place the `32×32` PNG fallback **before** the SVG `<link rel="icon">` so Chromium selects `/favicon.svg` while older Safari `< 26` / legacy clients use `/favicon-32x32.png`:
  ```html
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  ```
- **OpenGraph / JSON-LD Raster Integrity**: `SITE.defaultCoverImage` remains `'/images/podcast-cover.png'` (opaque raster PNG) so `SeoHead.astro` emits raster `og:image`, `twitter:image`, and Schema.org `PodcastSeries.image` URLs compatible with social crawlers (`https://ogp.me/#structured`).

---

## 3. Configuration, Geometry & Design Tokens

### 3.1 Canonical Logo Geometry & Raster Icon Generation

Measured directly in sRGB from the `904×672` official Cloud Casters PNG (origin shifted by `dx = -48, dy = -44` to crop tightly with a `4px` bleed around the `803×576` cloud silhouette):

- **Canonical `src/assets/images/cloudcasters-logo.svg`**:
  - `viewBox="0 0 812 584"` (`fill="none"`, aspect ratio `1.3904:1`)
  - Layer 1 (Deep Ocean Teal, top-left circle): `<circle cx="242" cy="242.5" r="238" fill="#0C7598" />`
  - Layer 2 (Cerulean Blue, right ellipse): `<ellipse cx="602.5" cy="307.5" rx="204.5" ry="193.5" fill="#0198DB" />`
  - Layer 3 (Ice Sky Blue, bottom ellipse): `<ellipse cx="395.5" cy="436.5" rx="191.5" ry="143.5" fill="#91D9F8" />`
  - Layer 4 (Play triangle, crisp white with Deep Ocean Teal stroke): `<polygon points="347,177 347,413 481,293" fill="#FFFFFF" stroke="#0C7598" stroke-width="5" stroke-linejoin="miter" />`
- **Square `public/favicon.svg`**:
  - `viewBox="0 0 64 64"`, centering the same 4 primitives scaled proportionally to fill `~60×43.2` (`transform="translate(2 10.4) scale(0.07389)"`) with transparent background and zero `id` attributes.
- **Deterministic Raster PNG Generation (via installed `sharp@0.34.5`)**:
  - `public/favicon-32x32.png`: Rasterized directly from `public/favicon.svg` at `32×32` RGBA PNG (`compressionLevel: 9`).
  - `public/apple-touch-icon.png`: Rasterized at `180×180` opaque RGB PNG (`flatten`/opaque SVG canvas: dark `#050505` base with subtle centered `#081b26`/`rgba(1,152,219,0.22)` radial glow) with the logo centered inside a **72% safe zone** (`130px` max width, `~25px` margin per side) so iOS squircle masking never clips the logo.
  - `public/images/podcast-cover.png`: Rasterized from the updated `public/images/podcast-cover.svg` (`800×800`, opaque dark obsidian `#050505` → `#081b26` radial ocean-blue studio backdrop + centered official logo at ~62% width) via `sharp` at `800×800` opaque RGB PNG (`compressionLevel: 9`, target `< 120 KB`).

### 3.2 Complete `--cc-*` Token Specification (`src/styles/tokens.css`)

All existing `--cc-*` token names MUST be retained so zero components encounter dangling CSS variables. Contrast ratios below are calculated via WCAG 2.1 sRGB relative luminance across all surfaces where each token is used:

| Token                       | Light Mode (`:root, [data-theme='light']` — Cool Cloud Paper)                                                                 | Dark Mode (`[data-theme='dark']` — Obsidian Slate-Blue Studio)                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `color-scheme`              | `light`                                                                                                                       | `dark`                                                                                                                     |
| `--cc-bg-canvas`            | `#f7fafc`                                                                                                                     | `#050505`                                                                                                                  |
| `--cc-bg-surface`           | `#ffffff`                                                                                                                     | `#10151b`                                                                                                                  |
| `--cc-bg-surface-subtle`    | `#eef4f8`                                                                                                                     | `#0a0e13`                                                                                                                  |
| `--cc-bg-surface-elevated`  | `#f2f7fa`                                                                                                                     | `#161d26`                                                                                                                  |
| `--cc-bg-hero-start`        | `#f7fafc`                                                                                                                     | `#050505`                                                                                                                  |
| `--cc-bg-hero-end`          | `#eef4f8`                                                                                                                     | `#0a0e13`                                                                                                                  |
| `--cc-bg-player`            | `rgba(247, 250, 252, 0.92)`                                                                                                   | `rgba(5, 5, 5, 0.86)`                                                                                                      |
| `--cc-bg-focal`             | `linear-gradient(180deg, #edf8fe 0%, #ffffff 55%)`                                                                            | `linear-gradient(180deg, #081b26 0%, #10151b 55%)`                                                                         |
| `--cc-hero-glow`            | `radial-gradient(ellipse at center, rgba(1, 152, 219, 0.18) 0%, rgba(145, 217, 248, 0.14) 42%, transparent 72%)`              | `radial-gradient(ellipse at center, rgba(1, 152, 219, 0.36) 0%, rgba(12, 117, 152, 0.18) 42%, transparent 70%)`            |
| `--cc-text-primary`         | `#0f172a` (`17.03:1` on canvas)                                                                                               | `#f5f8fa` (`19.11:1` on canvas)                                                                                            |
| `--cc-text-secondary`       | `#334155` (`9.88:1` on canvas)                                                                                                | `#d1dce5` (`13.17:1` on `#10151b` surface / `12.18:1` on `#161d26` elevated)                                               |
| `--cc-text-muted`           | `#475569` (`7.23:1` on canvas)                                                                                                | `#9baab8` (`7.72:1` on `#10151b` surface / `7.14:1` on `#161d26` elevated)                                                 |
| `--cc-text-dim`             | `#5b6878` (`5.42:1` on canvas)                                                                                                | `#8091a1` (`5.66:1` on `#10151b` surface / `5.24:1` on `#161d26` elevated)                                                 |
| `--cc-text-on-accent`       | `#ffffff`                                                                                                                     | `#ffffff`                                                                                                                  |
| `--cc-border-subtle`        | `#dce6ee`                                                                                                                     | `#1f2933`                                                                                                                  |
| `--cc-border-strong`        | `#bfd0de`                                                                                                                     | `#334150`                                                                                                                  |
| `--cc-accent-border`        | `rgba(12, 117, 152, 0.28)`                                                                                                    | `rgba(145, 217, 248, 0.28)`                                                                                                |
| `--cc-accent-primary`       | `#0c7598` (`5.23:1` w/ `#fff`; `>= 4.72:1` across light surfaces)                                                             | `#0c7598` (`5.23:1` w/ `#fff`; `3.24:1` on `#161d26`, `3.36:1` on `#081b26`, `3.50:1` on `#10151b`, `3.90:1` on `#050505`) |
| `--cc-accent-primary-hover` | `#095f7d` (`7.13:1` w/ `#fff`)                                                                                                | `#095f7d` (`7.13:1` w/ `#fff`)                                                                                             |
| `--cc-accent-text`          | `#095f7d` (`6.80:1` canvas / `6.43:1` subtle)                                                                                 | `#91d9f8` (`11.78:1` surface / `11.28:1` focal)                                                                            |
| `--cc-accent-glow`          | `#0198db` _(strictly decorative in Light mode: `2.91:1`–`3.22:1` across light surfaces; never use for text or UI boundaries)_ | `#0198db` (`5.26:1` on `#161d26`, `5.45:1` on `#081b26`, `5.69:1` on `#10151b`, `6.32:1` on `#050505`)                     |
| `--cc-accent-soft`          | `rgba(1, 152, 219, 0.10)`                                                                                                     | `rgba(1, 152, 219, 0.14)`                                                                                                  |
| `--cc-accent-wave`          | `#0c7598`                                                                                                                     | `#91d9f8`                                                                                                                  |
| `--cc-accent-wave-soft`     | `rgba(1, 152, 219, 0.12)`                                                                                                     | `rgba(1, 152, 219, 0.16)`                                                                                                  |
| `--cc-accent-sky`           | `#0198db`                                                                                                                     | `#91d9f8`                                                                                                                  |
| `--cc-grad-accent`          | `linear-gradient(90deg, #095f7d 0%, #0c7598 50%, #036ea3 100%)` (stops `>= 4.72:1` on canvas & subtle bands)                  | `linear-gradient(90deg, #91d9f8 0%, #38bdf8 50%, #0198db 100%)` (stops `>= 5.69:1` across canvas, subtle & card surfaces)  |
| `--cc-grad-btn`             | `linear-gradient(180deg, #0c7598 0%, #095f7d 100%)`                                                                           | `linear-gradient(180deg, #0c7598 0%, #095f7d 100%)`                                                                        |
| `--cc-btn-fallback`         | `#0c7598`                                                                                                                     | `#0c7598`                                                                                                                  |
| `--cc-contrast-bg`          | `#0f172a`                                                                                                                     | `#ffffff`                                                                                                                  |
| `--cc-contrast-bg-hover`    | `#1e293b`                                                                                                                     | `#e2e8f0`                                                                                                                  |
| `--cc-contrast-text`        | `#ffffff`                                                                                                                     | `#0f172a`                                                                                                                  |
| `--cc-focus-ring`           | `#0c7598` (`4.72:1` subtle / `4.99:1` canvas / `5.23:1` white)                                                                | `#91d9f8` (`11.28:1` focal / `11.78:1` surface / `13.09:1` canvas)                                                         |
| `--cc-selection-bg`         | `#91d9f8`                                                                                                                     | `#91d9f8`                                                                                                                  |
| `--cc-selection-text`       | `#0f172a` (`11.46:1` on `#91d9f8`)                                                                                            | `#0f172a` (`11.46:1` on `#91d9f8`)                                                                                         |
| `--cc-shadow-sm`            | `0 1px 2px rgba(15, 23, 42, 0.05)`                                                                                            | `0 1px 2px rgba(0, 0, 0, 0.45)`                                                                                            |
| `--cc-shadow-md`            | `0 12px 32px rgba(15, 23, 42, 0.08)`                                                                                          | `0 16px 40px rgba(0, 0, 0, 0.55)`                                                                                          |
| `--cc-shadow-btn`           | `0 10px 26px -10px rgba(12, 117, 152, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.22)`                                         | `0 10px 30px -10px rgba(1, 152, 219, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.22)`                                       |
| `--cc-shadow-focal`         | `0 24px 60px -32px rgba(12, 117, 152, 0.20)`                                                                                  | `0 30px 80px -40px rgba(1, 152, 219, 0.34)`                                                                                |
| `--cc-shadow-player`        | `0 -8px 30px rgba(15, 23, 42, 0.10)`                                                                                          | `0 -10px 32px rgba(0, 0, 0, 0.60)`                                                                                         |

- Semantic status tokens (`--cc-status-error*`, `--cc-status-success*`), typography families (`--cc-font-*`), layout dimensions (`--cc-container-*`, `--cc-header-height`, `--cc-player-height`, `--cc-section-y`), radii (`--cc-radius-*`), and easing (`--cc-ease`) remain unchanged.

### 3.3 Unchanged Configuration Files

- No changes to `package.json`, `package-lock.json`, `astro.config.mjs` (do **not** enable `experimental.svgo`), `CNAME`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `vitest.config.ts`, `playwright.config.ts`, or `.github/workflows/*`.

---

## 4. Limits & Budgets

| Category                       | Limit / Constraint                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Canonical Logo & Favicons**  | `src/assets/images/cloudcasters-logo.svg` and `public/favicon.svg` MUST stay `< 2 KB` each, using pure geometric primitives (`<circle>`, `<ellipse>`, `<polygon>`) with **zero `id` attributes**, zero `<defs>`/`<clipPath>`/`<linearGradient>` references, zero `<image>` data URIs, and zero `<script>` tags. `public/favicon-32x32.png` (`32×32`, `< 5 KB`) and `public/apple-touch-icon.png` (`180×180` opaque RGB PNG, `< 30 KB`) are rasterized via `sharp`.                     |
| **Logo aspect ratio & layout** | Preserve the exact `812:584` (`1.390:1`) cloud aspect ratio (`44×32` Header, `39×28` Footer) with `display: block; flex-shrink: 0;`. Header lockup fits cleanly within `--cc-header-height: 4.75rem` (`76px`) at `375px`–`1440px+` without wrapping or shrinking.                                                                                                                                                                                                                      |
| **Podcast cover artwork**      | `public/images/podcast-cover.png`: exact `800×800` opaque RGB PNG (no alpha channel), `< 120 KB` (preventing payload/LCP regression from the current `91 KB` baseline). _(Trade-off: if an external RSS feed later requires `1400×1400`–`3000×3000` for Apple Podcasts Connect, publish a separate RSS artwork file rather than serving multi-megabyte thumbnails to web visitors.)_ `public/images/podcast-cover.svg`: `viewBox="0 0 800 800"`, `< 4 KB`, zero external fonts/images. |
| **Hero studio photograph**     | `src/assets/images/studio-hero.png`: widescreen (`~16:9`), rendered through `astro:assets` `<Image />` so Astro/Sharp emits optimized WebP with static `width`/`height` (zero CLS).                                                                                                                                                                                                                                                                                                    |
| **WCAG 2.1 AA Contrast**       | Normal text `>= 4.5:1` (SC 1.4.3), large text & non-text UI controls/focus rings `>= 3.0:1` (SC 1.4.11), `::selection` `>= 4.5:1` (`11.46:1`), **0** critical or serious axe-core violations across all 6 routes in both Light and Dark themes.                                                                                                                                                                                                                                        |
| **Runtime JS & overflow**      | **0 B** added client JS; **0 px** horizontal overflow (`scrollWidth <= clientWidth`) on both `desktop-chromium` and `mobile-chromium`.                                                                                                                                                                                                                                                                                                                                                 |
| **Legacy color ceiling**       | **0** remaining warm-amber literals (`#c2410c`, `#9a3412`, `#f2872e`, `#ffb15c`, `#b45309`, `#e2661a`, `#b4430c`, `#fff6ed`, `#1a120b`, `rgba(242, 135, 46, ...)`, `rgba(194, 65, 12, ...)`, `rgba(234, 88, 12, ...)`, `rgba(251, 177, 92, ...)`, `rgba(196, 90, 18, ...)`) and **0** legacy indigo/pink cover/favicon literals (`#4338CA`, `#FB7185`, `#312E81`, `#E0E7FF`) anywhere in `src/` or `public/`.                                                                          |

---

## 5. Error Responses, Fallbacks & Degraded-Mode Behavior

Because this change modifies static assets and CSS theme tokens (no new API routes or runtime business logic), failure modes are visual, asset-loading, or browser-capability degradations:

| Failure / Degraded Scenario                                                        | Required System Behavior / Fallback                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Browser lacks `background-clip: text`**                                          | `.cc-accent-italic` falls back cleanly to solid `color: var(--cc-accent-text)` (`#095f7d` light = `6.43:1`–`6.80:1`, `#91d9f8` dark = `11.28:1`–`11.78:1`) via `@supports`.                                                                                                                                                                                                                                                                                                                              |
| **Windows High Contrast (`forced-colors: active`)**                                | `.cc-accent-italic` resets `background: none; color: inherit;` so gradient text never turns invisible.                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Browser lacks `backdrop-filter`**                                                | Sticky header and docked `PersistentPlayer` remain legible via high-opacity `--cc-bg-player` (`0.92` light / `0.86` dark).                                                                                                                                                                                                                                                                                                                                                                               |
| **`localStorage` blocked or invalid `cc-theme` value**                             | Inline `<head>` script and `src/lib/storage.ts` default safely to `data-theme="light"` (Cool Cloud Paper) with zero uncaught errors and zero FOUC.                                                                                                                                                                                                                                                                                                                                                       |
| **Safari `< 26` / iOS Home Screen ignoring `type="image/svg+xml"` favicon**        | `BaseLayout.astro` provides `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />` (preceding `favicon.svg`) and `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />` so legacy Safari and iOS bookmarks display the crisp official logo cleanly.                                                                                                                                                                                                      |
| **Social crawler / RSS parser rejects SVG images**                                 | `SITE.defaultCoverImage` points to opaque raster `public/images/podcast-cover.png`, so `og:image`, `twitter:image`, and JSON-LD always resolve to a valid PNG.                                                                                                                                                                                                                                                                                                                                           |
| **Browser-specific `accent-color` contrast variance on `<input type="range">`**    | Default: keep `accent-[var(--cc-accent-primary)]` untouched (`#0c7598` clears SC 1.4.11 at `>= 4.72:1` light and `>= 3.24:1` dark, zero Preact edits). Escalation if dark-mode visual check finds Chromium's thumb too dim: add a theme-switched `--cc-accent-slider` token (`#0c7598` light / `#0198db` dark) and update the 4 `<input type="range">` controls in `PersistentPlayer.tsx` and `MediaToggle.tsx` (never assign `--cc-accent-glow` directly, as `#0198db` is `2.99:1` on light `#edf8fe`). |
| **Reduced motion (`prefers-reduced-motion: reduce`)**                              | Existing `@media (prefers-reduced-motion: reduce)` rule in `src/styles/global.css` continues disabling smooth scroll and transitions/animations across all rebranded elements.                                                                                                                                                                                                                                                                                                                           |
| **Missing or broken `podcast-cover.svg` in legacy draft/test**                     | `public/images/podcast-cover.svg` MUST remain present and valid SVG (updated to the new official brand design) so `ep-003` and `e2e/player-persistence.spec.ts` never hit 404.                                                                                                                                                                                                                                                                                                                           |
| **Existing error alerts (`[data-player-error]`, `[data-video-fallback]`, `/404`)** | Preserve unchanged functional error handling and high-contrast `--cc-status-error*` styling (`--cc-status-error-solid: #b91c1c` with `#ffffff` = `6.47:1`).                                                                                                                                                                                                                                                                                                                                              |

---

## 6. What Must Not Change (Preserved Invariants)

1. **Routes, URLs & SEO structure**:
   - `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`, canonical URLs, RSS alternate `<link>`, OpenGraph/Twitter meta tag names, and JSON-LD `PodcastSeries`/`PodcastEpisode` schemas (`SeoHead.astro` keeps `<` → `\u003c` escaping).
2. **All runtime stores, persistence, analytics & privacy behavior**:
   - `src/lib/storage.ts` (`cc-theme`, `cc-consent`, `cc-player-state`, `parseActiveEpisodeSnapshot()`), `src/lib/playerStore.ts` (including `playEpisodeAt()`), `src/lib/analytics.ts` (all 10 GA4 events + View Transition `page_view`), `src/lib/duration.ts`, and `BaseLayout.astro` inline no-FOUC theme + default-denied LGPD Consent Mode v2 scripts.
   - `transition:persist="cc-audio-player"` and `transition:persist="cc-consent-banner"` on persistent Preact islands.
   - Lazy `youtube-nocookie.com` mounting and audio/video mutual pause in `MediaToggle.tsx`.
3. **All strict-mode E2E & characterization DOM contracts (`e2e/*.spec.ts`)**:
   - Unique `[data-theme-toggle]`, unique `[data-open-consent]`, unique `[data-hero-play]` on `/`, single `[data-track-subscribe="spotify"]` on `/` and `/sobre/`, `<h1>` containing `Cloud Casters` on `/`, `[data-host-card]` + `[data-host-monogram]` (`FS`) on `/sobre/`, all `[data-play-episode*]` / `[data-player-*]` / `[data-inline-player-*]` / `[data-media-*]` / `[data-chapter-jump]` / `[data-consent-*]` / `[data-banner-*]` hooks.
4. **Typography, spacing & layout geometry**:
   - Self-hosted `@fontsource/poppins` (`300`, `400`, `500`, `500-italic`, `600`), type scale, container widths (`1180px` / `780px`), radii (`10/14/22/999px`), section rhythm, and 8-section Homepage / Archive / 65-35 Episode Detail / About / Privacy / 404 structure.
5. **About studio photography**:
   - `src/assets/images/studio-about.png` MUST remain untouched.
6. **Content schema, episodes, i18n keys & RSS importer**:
   - `src/content/schema.ts`, `src/content/episodes/pt-br/*.mdx`, `src/i18n/pt-br.ts`, all `TranslationKey` keys (`100%` parity between `pt-br.ts` and `en.ts`; only `en.ts`'s `'home.heroImageAlt'` copy value updates to match the regenerated cool-lit `studio-hero.png`), `i18nConfig.showSwitcher: false`, `src/data/site.ts`, and `scripts/import-episodes.ts` remain functionally unchanged.
7. **CI/CD & Domain configuration**:
   - `.github/workflows/*` and `CNAME` remain untouched.

---

## 7. Commands, Code Style & Testing Strategy

### 7.1 Commands

```bash
npm run dev                                # Astro local dev server
npm run build                              # Static build into dist/ (required before E2E)
npm run preview                            # Preview built dist/ locally
npm run check                              # astro check && tsc --noEmit
npm run lint                               # ESLint 9 flat config check
npm run format:check                       # Prettier check (CI runs this first; not in test:all)
npm run test:unit                          # Vitest unit & script test suite
npm run test:e2e                           # Playwright desktop + mobile Chromium + axe-core WCAG AA
npm run format:check && npm run test:all   # Full CI-equivalent verification gate
```

### 7.2 Code Style Example (Astro 5.18.2 Native SVG Component + WAI H2 Accessible Link)

```astro
---
// Astro 5.18.2 native SVG component import (stable; no experimental flag required)
// Source: https://docs.astro.build/en/guides/images/#svg-components
import CloudCastersLogo from '../assets/images/cloudcasters-logo.svg';
import { SITE } from '../data/site';
import { getPagePath } from '../i18n/utils';
---

{/* WCAG Technique H2: single link; decorative SVG hidden from AT alongside visible brand name */}
{/* Source: https://www.w3.org/WAI/WCAG21/Techniques/html/H2 */}
<a href={getPagePath(locale, 'home')} class="cc-brand">
  <CloudCastersLogo
    width={44}
    height={32}
    class="cc-brand-logo"
    aria-hidden="true"
    focusable="false"
  />
  <span class="cc-brand-name">{SITE.name}</span>
</a>

<style>
  .cc-brand-logo {
    display: block;
    flex-shrink: 0;
  }
</style>
```

- Prettier enforces `singleQuote: true`, `semi: true`, `trailingComma: 'all'`, `printWidth: 100`.
- Keep all styles scoped via `--cc-*` CSS custom properties; never introduce raw color hexes inside component `<style>` blocks when a `--cc-*` token applies.

### 7.3 Testing & Verification Strategy

- **Automated Unit & Script Tests (`npm run test:unit`)**: Confirm all existing suites in `tests/unit/` (including `tests/unit/i18n.test.ts` key parity) and `tests/scripts/` pass unchanged.
- **Static Typecheck, Lint & Format (`npm run format:check && npm run check && npm run lint`)**: Confirm TypeScript recognizes `import CloudCastersLogo from '../assets/images/cloudcasters-logo.svg'` via `astro/client.d.ts` with zero warnings or errors.
- **Automated E2E, Characterization & WCAG 2.1 AA (`npm run build && npm run test:e2e`)**:
  - Confirm all existing Playwright specs pass on both `desktop-chromium` and `mobile-chromium`.
  - Confirm `e2e/a11y.spec.ts` passes with **0** critical/serious axe-core violations on initial page loads across all 6 routes in both `light` and `dark` modes. _(Note: because `axe-core` marks `background-clip: text; color: transparent` on `.cc-accent-italic` as `incomplete`, does not automate SC 1.4.11 non-text or `::selection` contrast, and does not mount `PersistentPlayer` or `ep-002` during its route sweep, those states are verified explicitly via programmatic contrast math and visual inspection below.)_
  - Extend `e2e/characterization.spec.ts` to assert:
    - `header .cc-brand svg` and `footer .cc-footer-logo svg` exist, are visible, and carry `aria-hidden="true"`.
    - `<head>` emits `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">` before `<link rel="icon" type="image/svg+xml" href="/favicon.svg">`, plus `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`.
    - `/favicon.svg`, `/favicon-32x32.png`, `/apple-touch-icon.png`, `/images/podcast-cover.png`, and `/images/podcast-cover.svg` all return HTTP `200`.
- **Static Hygiene & Visual Inspection**:
  - Grep `src/` and `public/` to confirm **0** legacy warm-amber literals (including `rgba(251, 177, 92, ...)` and `rgba(196, 90, 18, ...)`) and **0** legacy indigo/pink literals (`#4338CA`, `#FB7185`, `#312E81`, `#E0E7FF`) remain.
  - Visually verify `src/assets/images/cloudcasters-logo.svg` against the official `904×672` geometry (overlay/side-by-side when source PNG is available).
  - Visually inspect rendered pages in Light mode and Dark mode at desktop (`1440px`) and mobile (`390px`), explicitly checking `.cc-accent-italic`, Header/Footer logo rendering, `studio-hero.png` lighting, mounted `PersistentPlayer` (dock, minimized, error), audio-only `ep-002`, `MediaToggle` Video fallback, and `<input type="range">` slider contrast.

---

## 8. Boundaries

- **Always**:
  - Run `npm run format:check && npm run test:all` before considering implementation done.
  - Keep `src/assets/images/cloudcasters-logo.svg` and `public/favicon.svg` free of `id` attributes, `<defs>`, `<script>`, external URLs, or embedded base64 rasters.
  - Verify WCAG 2.1 AA contrast (`>= 4.5:1` text, `>= 3.0:1` UI) in both Light and Dark themes.
  - Keep `public/images/podcast-cover.svg` present and updated alongside `public/images/podcast-cover.png`.
- **Ask first**:
  - Adding any npm dependency or enabling `experimental.svgo` in `astro.config.mjs`.
  - Modifying `src/assets/images/studio-about.png`, page layouts, routes, schemas, `pt-br.ts` copy, Preact island files (unless triggering the Section 5 `--cc-accent-slider` escalation), or CI workflows.
- **Never**:
  - Commit `.env*`, secrets, or generated outputs (`dist/`, `.astro/`, `coverage/`, `playwright-report/`, `test-results/`).
  - Weaken or delete existing unit, E2E, characterization, or axe-core accessibility assertions.
  - Put `aria-hidden="true"` on interactive `<a>` / `<button>` elements.
  - Use SVG as `SITE.defaultCoverImage` (breaks OpenGraph/social link previews) or use `--cc-accent-glow` (`#0198db`) for light-mode text or UI control boundaries.

---

## 9. Success Criteria

Implementation is complete when every condition below is verified:

1. **Official Logo Everywhere Confirmed**: `src/assets/images/cloudcasters-logo.svg` implements the exact `viewBox="0 0 812 584"` `id`-free geometry and sRGB colors (`#0C7598`, `#0198DB`, `#91D9F8`, `#FFFFFF` play triangle with `#0C7598` stroke); Header (`44×32`) and Footer (`39×28`) render it standalone with `display: block; flex-shrink: 0; aria-hidden="true"`; `public/favicon-32x32.png`, `public/favicon.svg`, and `public/apple-touch-icon.png` are generated and wired in exact order in `BaseLayout.astro`.
2. **Complete Ocean-Blue & Cool Cloud Theme**: `src/styles/tokens.css`, `src/styles/global.css` (`::selection` + comment), `src/pages/index.astro` (hero overlay ring/pill/hover), and `src/i18n/en.ts` (`home.heroImageAlt`) implement the full Cool Cloud Paper (light) + Obsidian Slate-Blue (dark) theme with **zero** remaining warm-amber or legacy indigo/pink literals in `src/` or `public/`.
3. **Aligned Cover Art & Hero Studio Photography**: `public/images/podcast-cover.png` (`800×800` opaque RGB PNG, `< 120 KB`) and `public/images/podcast-cover.svg` display the centered official logo mark on a dark obsidian/ocean-blue backdrop; `src/assets/images/studio-hero.png` displays cool ocean-teal/sky-blue studio rim lighting; `src/assets/images/studio-about.png` is unchanged.
4. **WCAG 2.1 AA & Full CI Parity**: `npm run format:check && npm run test:all` exits `0` with **zero** critical/serious axe-core violations in Light & Dark modes across desktop and mobile, new characterization assertions passing, and zero horizontal overflow on all routes.
5. **Visual Sign-Off**: Light & Dark renders across `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`, mounted `PersistentPlayer`, audio-only `ep-002`, and range sliders look cohesive, crisp, and faithful to the official Cloud Casters brand.

---

## 10. Resolved Decisions Log

1. **PNG Favicon & Apple Touch Icon Fallbacks (Resolved — Approved)**: Generate `public/favicon-32x32.png` (`32×32`) and `public/apple-touch-icon.png` (`180×180`, opaque `#050505`/`#081b26` radial ocean-blue background, 72% logo safe zone) alongside `public/favicon.svg`, and wire all three `<link>` tags in `src/layouts/BaseLayout.astro` in exact fallback-first order (`favicon-32x32.png` → `favicon.svg` → `apple-touch-icon.png`).
2. **Cycle 1 Adversarial Reconciliations (`doubt-driven-development`)**: Embedded exact deterministic SVG coordinates (`viewBox="0 0 812 584"`, `44×32` / `39×28` proportional sizes, `flex-shrink: 0`, `id`-free rule); added `src/i18n/en.ts` (`home.heroImageAlt`) and `e2e/characterization.spec.ts` to Section 2.1; corrected all secondary-surface WCAG contrast numbers and restricted `--cc-accent-glow` to decorative use in Light mode; fixed Section 5's `<input type="range">` escalation path to use a theme-switched `--cc-accent-slider` token; scoped `e2e/a11y.spec.ts` coverage claims accurately; tightened `podcast-cover.png` budget to `800×800` / `< 120 KB`; and completed legacy color grep blocklists.
