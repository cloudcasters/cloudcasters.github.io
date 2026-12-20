# Intent: Cloud Casters Official Brand Logo & Ocean-Blue Theme Alignment

- **Status**: Confirmed via `/grill-me` & verified via `source-driven-development`
- **Target Repo**: `cloudcasters.github.io`
- **Detected Stack Versions** (verified from `node_modules/*/package.json` & `package.json`):
  - `astro`: `5.18.2` (`sharp@0.34.5` installed; native SVG Components stable in `astro/client.d.ts`)
  - `tailwindcss` + `@tailwindcss/vite`: `4.3.5`
  - `preact`: `10.29.8` + `@astrojs/preact`: `4.1.3`
  - `@playwright/test`: `1.66.1` + `@axe-core/playwright` / `axe-core`: `4.14.1`
- **Baseline**: Builds on the completed Velixa Studio UI redesign (`docs/intents/intent-podcast-ui-redesign.md`)
- **Official Brand Source**: Attached official Cloud Casters logo (`904×672` PNG; white canvas with 3 overlapping cloud ellipses + outlined white play triangle)

---

## 1. Confirmed Statement of Intent

- **Outcome**: Align the Cloud Casters website's visual identity and theme palette with the official Cloud Casters logo — replacing the current vanilla microphone icon and warm burnt-amber accent palette with a pixel-accurate transparent vector SVG of the official logo and a WCAG 2.1 AA–verified Ocean Teal / Cerulean / Ice Sky color system across Light and Dark modes.
- **User**: Listeners browsing, discovering, and playing Cloud Casters episodes across desktop and mobile in Light mode (default) and Dark mode.
- **Why now**: The layout, typography, and component craft are in place, but the site still displays placeholder brand icons (vanilla mic SVG in Header/Footer, legacy indigo/pink cloud in `public/favicon.svg` and `public/images/podcast-cover.svg`) and a warm amber color scheme that does not match the official blue/teal Cloud Casters logo.
- **Success**: Every brand touchpoint (Header, Footer, Favicon, default Podcast Cover Art, Hero Studio Visual) and every themed surface, button, gradient, and glow across all routes (`/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`) authentically reflects the official Cloud Casters brand while keeping 100% of existing tests, characterization contracts, and WCAG 2.1 AA contrast guarantees passing.
- **Constraints**:
  - Preserve layout structure, typography (`@fontsource/poppins`), Astro 5 static output, `ClientRouter` View Transitions, `transition:persist` islands (`PersistentPlayer`, `ConsentBanner`), LGPD Consent Mode v2, GA4 telemetry, SEO/JSON-LD, and `pt-br`/`en` i18n parity.
  - Keep all strict-mode E2E / characterization DOM contracts (`e2e/characterization.spec.ts`) and zero critical/serious axe-core WCAG 2.1 AA violations in both `light` and `dark` themes (`e2e/a11y.spec.ts`).
  - Keep `/images/podcast-cover.svg` present (updated, not deleted) because draft content (`ep-003`), unit tests, and E2E fixtures reference it.
- **Out of scope**:
  - Layout, copy, navigation, or feature changes.
  - Re-shooting or replacing `src/assets/images/studio-about.png` (keep natural wood & black studio desk as-is).
  - Domain / `CNAME` changes.

---

## 2. Official Logo Extraction & Asset Strategy

### 2.1 Extracted Official Brand Colors & Geometry

Sampled in sRGB from the official `904×672` PNG:

- **Deep Ocean Teal** (top-left circle + play triangle stroke): `#0C7598` (`rgb(12, 117, 152)`) — bounding box `x: 52..528, y: 48..525` (`cx ≈ 290, cy ≈ 286.5`, radius `≈ 238`)
- **Cerulean / Cloud Blue** (right circle/ellipse): `#0198DB` (`rgb(1, 152, 219)`) — bounding box `x: 446..855, y: 158..545` (`cx ≈ 650.5, cy ≈ 351.5`, `rx ≈ 204.5, ry ≈ 193.5`)
- **Ice Sky Blue** (bottom ellipse): `#91D9F8` (`rgb(145, 217, 248)`) — bounding box `x: 252..635, y: 337..624` (`cx ≈ 443.5, cy ≈ 480.5`, `rx ≈ 191.5, ry ≈ 143.5`)
- **Play Triangle**: Crisp white `#FFFFFF` fill with `#0C7598` stroke, centered over the intersection of the three ellipses.
- **Note**: The source PNG has a solid opaque `#FFFFFF` background (no alpha channel).

### 2.2 Vector SVG Strategy (Confirmed & Reconciled)

- **Format**: Recreate the official logo as a **pixel-accurate transparent vector SVG** matching the exact geometry, layering order (Deep Teal back-left → Cerulean mid-right → Ice Sky front-bottom → White play triangle with `#0C7598` stroke), and exact sRGB hex colors of the official PNG.
- **Astro 5.18.2 Native SVG Component Architecture** _(reconciled from official Astro 5 docs)_:
  - Store the canonical vector file at `src/assets/images/cloudcasters-logo.svg` and import it directly as a native **Astro SVG Component** in `Header.astro` and `Footer.astro` (`import CloudCastersLogo from '../assets/images/cloudcasters-logo.svg';`), rather than hand-coding duplicate inline `<svg>` markup inside a manual `BrandLogo.astro` wrapper.
  - Pass `width`, `height`, `class`, `aria-hidden="true"`, and `focusable="false"` directly onto `<CloudCastersLogo ... />` — Astro 5.18.2 forwards these attributes onto the rendered root `<svg>` element automatically with zero experimental flags.
  - Do **not** enable `experimental.svgo` in `astro.config.mjs` (our 4-primitive hand-authored SVG is already minimal and avoids relying on experimental flags; note `experimental.svgOptimizer` from Astro 6 docs does not exist in `astro@5.18.2`).
- **Light & Dark Theme Fidelity**: Because all three brand colors (`#0C7598`, `#0198DB`, `#91D9F8`) and the crisp white play triangle maintain strong visual contrast on both Cool Cloud Paper (`#f7fafc`) and Obsidian (`#050505`), render the transparent logo directly in full official color on both themes with no white box and no color inversion.

### 2.3 Brand Mark Placement, Accessibility & Favicon Framing (Confirmed & Reconciled)

| Surface                                    | Current State                                  | Target State                                                                                                                                                                                                                |
| ------------------------------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Header** (`src/components/Header.astro`) | `34×34px` black/white circle + vanilla mic SVG | Standalone transparent `<CloudCastersLogo width={42} height={32} aria-hidden="true" focusable="false" />` (no outer circle container) inside the single `<a href="/">` brand link alongside the `Cloud Casters` wordmark    |
| **Footer** (`src/components/Footer.astro`) | `32×32px` black/white circle + vanilla mic SVG | Standalone transparent `<CloudCastersLogo width={38} height={29} aria-hidden="true" focusable="false" />` (no outer circle container) inside the single `<a href="/">` brand link alongside the `Cloud Casters` wordmark    |
| **Favicon** (`public/favicon.svg`)         | Legacy indigo (`#4338CA`) & pink (`#FB7185`)   | Transparent official logo SVG centered inside a square `viewBox` (`<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`), plus optional raster PNG fallback (`32×32` + `apple-touch-icon`) for Safari `< 26` / iOS |

- **Accessible Brand Link Contract (W3C WAI / WCAG Technique H2)**: Keep the logo SVG and visible `<span>Cloud Casters</span>` wordmark inside a **single** `<a href="/">` element, and apply `aria-hidden="true"` strictly to the decorative `<svg>` (never to the wrapping `<a>`) so assistive technology announces a single `"Cloud Casters"` link with zero duplicate graphic clutter.

---

## 3. Theme Color System (`src/styles/tokens.css`, `src/styles/global.css`, `src/pages/index.astro`)

### 3.1 Surface & Neutral Direction (Confirmed)

- Shift surfaces from Warm Paper / Warm-Brown Obsidian to **Cool Cloud Paper (Light default)** + **Obsidian with subtle Cool Slate-Blue focal tints (Dark mode)** so neutral canvases, bands, and borders harmonize cleanly with the cool ocean-teal and sky-blue logo.
- Keep `color-scheme: light` on `:root, [data-theme='light']` and `color-scheme: dark` on `[data-theme='dark']` so native browser UI (scrollbars, form controls) tracks the active theme.
- Keep Tailwind CSS v4.3.5's `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));` and `@theme inline` wiring intact so runtime `--cc-*` variables remain reactive without compile-time freezing.

### 3.2 Full 3-Tone Logo Accent Harmony (Confirmed & Reconciled)

Balance all three official logo hues intentionally while strictly enforcing WCAG 2.1 AA (`>= 4.5:1` normal text per SC 1.4.3, `>= 3:1` large text & UI components per SC 1.4.11; logotypes themselves are exempt under SC 1.4.3):

- **Deep Ocean Teal (`#0C7598` → `#095F7D`)**: Primary CTA buttons, active play buttons, focus ring (light), and accessible light-mode accent links (`#095F7D` gives `6.80:1` on `#f7fafc` and `6.43:1` on `#eef4f8`; `#FFFFFF` on `#0C7598` gives `5.23:1` and on `#095F7D` gives `7.13:1`; `#0C7598` on dark surfaces gives `3.36:1`–`3.90:1`, passing SC 1.4.11 `>= 3:1` for UI controls/range sliders).
- **Cerulean Blue (`#0198DB`)**: Eyebrow glow dot (`3.07:1` on light canvas, `6.32:1` on dark canvas), hero radial ambient spotlight, decorative accents/borders, and dark-mode gradient end-stop (`6.32:1` on `#050505`, `5.69:1` on `#10151b`).
- **Ice Sky Blue (`#91D9F8`)**: Dark-mode accessible accent text & links (`11.78:1` on `#10151b`, `11.28:1` on `#081b26`), dark-mode focus ring (`13.09:1` on `#050505`), dark-mode waveform highlight, text selection highlight (`11.46:1` with `#0f172a` ink), and bright headline gradient highlight.

### 3.3 Target Token Map (WCAG 2.1 AA Verified)

| Role                                                 | Light Mode (Default — Cool Cloud Paper)                                                                          | Dark Mode (Obsidian + Cool Slate-Blue Studio)                                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Page canvas (`--cc-bg-canvas`)                       | `#f7fafc`                                                                                                        | `#050505`                                                                                                       |
| Alternating soft band (`--cc-bg-surface-subtle`)     | `#eef4f8`                                                                                                        | `#0a0e13`                                                                                                       |
| Primary card surface (`--cc-bg-surface`)             | `#ffffff`                                                                                                        | `#10151b`                                                                                                       |
| Elevated / hover card (`--cc-bg-surface-elevated`)   | `#f2f7fa`                                                                                                        | `#161d26`                                                                                                       |
| Sticky header / docked player backdrop               | `rgba(247, 250, 252, 0.92)` (`blur(14px)`)                                                                       | `rgba(5, 5, 5, 0.86)` (`blur(14px)`)                                                                            |
| Focal card / player gradient (`--cc-bg-focal`)       | `linear-gradient(180deg, #edf8fe 0%, #ffffff 55%)`                                                               | `linear-gradient(180deg, #081b26 0%, #10151b 55%)`                                                              |
| Hero ambient radial spotlight (`--cc-hero-glow`)     | `radial-gradient(ellipse at center, rgba(1, 152, 219, 0.18) 0%, rgba(145, 217, 248, 0.14) 42%, transparent 72%)` | `radial-gradient(ellipse at center, rgba(1, 152, 219, 0.36) 0%, rgba(12, 117, 152, 0.18) 42%, transparent 70%)` |
| Primary text (`--cc-text-primary`)                   | `#0f172a` (`17.03:1` on canvas)                                                                                  | `#f5f8fa` (`19.11:1` on canvas)                                                                                 |
| Secondary text (`--cc-text-secondary`)               | `#334155` (`9.88:1`)                                                                                             | `#d1dce5` (`13.17:1`)                                                                                           |
| Muted body / captions (`--cc-text-muted`)            | `#475569` (`7.23:1`)                                                                                             | `#9baab8` (`7.72:1`)                                                                                            |
| Dim / copyright (`--cc-text-dim`)                    | `#5b6878` (`5.42:1`)                                                                                             | `#8091a1` (`5.66:1`)                                                                                            |
| Hairline border (`--cc-border-subtle`)               | `#dce6ee`                                                                                                        | `#1f2933`                                                                                                       |
| Strong / hover border (`--cc-border-strong`)         | `#bfd0de`                                                                                                        | `#334150`                                                                                                       |
| Accent hairline border (`--cc-accent-border`)        | `rgba(12, 117, 152, 0.28)`                                                                                       | `rgba(145, 217, 248, 0.28)`                                                                                     |
| Brand accent primary (`--cc-accent-primary`)         | `#0c7598` (`5.23:1` with `#ffffff`)                                                                              | `#0c7598` (`5.23:1` with `#ffffff`; `3.50:1`–`3.90:1` on dark surfaces)                                         |
| Brand accent hover (`--cc-accent-primary-hover`)     | `#095f7d` (`7.13:1` with `#ffffff`)                                                                              | `#095f7d` (`7.13:1` with `#ffffff`)                                                                             |
| Accessible accent text/links (`--cc-accent-text`)    | `#095f7d` (`6.80:1` on canvas / `6.43:1` on subtle)                                                              | `#91d9f8` (`11.78:1` on surface / `11.28:1` on focal)                                                           |
| Accent glow / decorative dot (`--cc-accent-glow`)    | `#0198db`                                                                                                        | `#0198db`                                                                                                       |
| Accent translucent tint (`--cc-accent-soft`)         | `rgba(1, 152, 219, 0.10)`                                                                                        | `rgba(1, 152, 219, 0.14)`                                                                                       |
| Waveform bar color (`--cc-accent-wave`)              | `#0c7598`                                                                                                        | `#91d9f8`                                                                                                       |
| Headline italic accent gradient (`--cc-grad-accent`) | `linear-gradient(90deg, #095f7d 0%, #0c7598 50%, #036ea3 100%)` (all stops `>= 5.03:1` on canvas & subtle bands) | `linear-gradient(90deg, #91d9f8 0%, #38bdf8 50%, #0198db 100%)` (all stops `>= 6.32:1` on dark canvas)          |
| Primary CTA button gradient (`--cc-grad-btn`)        | `linear-gradient(180deg, #0c7598 0%, #095f7d 100%)` + fallback `#0c7598` (`5.23:1`–`7.13:1` with `#ffffff`)      | `linear-gradient(180deg, #0c7598 0%, #095f7d 100%)` + fallback `#0c7598` (`5.23:1`–`7.13:1` with `#ffffff`)     |
| High-contrast header CTA (`.cc-btn-contrast`)        | `#0f172a` bg / `#ffffff` text                                                                                    | `#ffffff` bg / `#0f172a` text                                                                                   |
| Focus outline (`--cc-focus-ring`)                    | `#0c7598` (`4.99:1` on canvas / `5.23:1` on white)                                                               | `#91d9f8` (`13.09:1` on canvas / `11.78:1` on surface)                                                          |
| Selection highlight (`::selection`)                  | `background-color: #91d9f8; color: #0f172a;` (`11.46:1`)                                                         | `background-color: #91d9f8; color: #0f172a;` (`11.46:1`)                                                        |

### 3.4 Hardcoded Legacy Amber & CSS Spec Cleanup

Audit revealed hardcoded amber values and a non-standard `::selection` shorthand outside `tokens.css` that must be reconciled:

- `src/styles/global.css`:
  - `::selection`: Replace `background: var(--cc-accent-glow); color: #111111;` with explicit `background-color: #91d9f8; color: #0f172a;` (or dedicated `--cc-selection-bg` / `--cc-selection-text` tokens), adhering to MDN's allowable highlight pseudo-element property list.
- `src/pages/index.astro`:
  - `.cc-hero-center-play` outer pulse ring (`rgba(242, 135, 46, 0.14)` → `rgba(1, 152, 219, 0.18)`)
  - `.cc-hero-new-pill` on dark hero image overlay (`rgba(242, 135, 46, ...)` / `#ffb15c` → `rgba(1, 152, 219, 0.22)` bg, `rgba(145, 217, 248, 0.42)` border, `#91d9f8` text)
  - `.cc-hero-overlay-title:hover` (`#ffb15c` → `#91d9f8`)

---

## 4. Cover Art & Studio Photography Strategy (Confirmed)

1. **Default Podcast Cover Art (`public/images/podcast-cover.png` & `public/images/podcast-cover.svg`)**:
   - Replace the warm amber waveform cover (`podcast-cover.png`) and legacy indigo/pink cover (`podcast-cover.svg`) with a unified `1:1` square design featuring the **official Cloud Casters logo mark centered cleanly** (no tiny text lockup, ensuring legibility down to `48×48px` `PersistentPlayer` thumbnails and `88×88px` episode rows) over an **opaque dark obsidian & deep ocean-teal/cerulean ambient studio backdrop**.
   - Keeping `public/images/podcast-cover.png` as an **opaque raster PNG** satisfies OpenGraph (`og:image`), Twitter Card (`twitter:image`), and JSON-LD requirements (social link-preview crawlers do not render SVG), while updating `public/images/podcast-cover.svg` keeps draft `ep-003` and existing unit/E2E fixtures visually consistent.
2. **Homepage Hero Studio Visual (`src/assets/images/studio-hero.png`)**:
   - Regenerate the widescreen broadcast condenser microphone photograph with subtle **cool ocean-teal & sky-blue studio rim lighting / bokeh** (replacing the warm orange bokeh) so it harmonizes seamlessly with the new hero spotlight, blue play ring, and CTA buttons. Continues rendering via Astro's `<Image />` from `astro:assets` (`sharp@0.34.5` optimization + static dimensions).
3. **About Studio Booth Visual (`src/assets/images/studio-about.png`)**:
   - **Keep as-is** — the natural dark wood desk and black studio mic/headphones read cleanly as warm editorial photography without clashing with the blue UI accents.

---

## 5. Verification & Quality Gates (For Future Implementation)

Once specified and implemented:

1. Visual inspection in both **Light mode** (default) and **Dark mode** on desktop (`1440px`) and mobile (`390px`) across `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, and `/404`.
2. Confirm the official transparent logo SVG renders crisply without clipping or white boxes in Header, Footer, Favicon, and Cover Art (`podcast-cover.png` / `.svg`), and visually verify geometry alignment against the original `904×672` PNG.
3. Confirm `<input type="range">` sliders (`accent-color`) in `PersistentPlayer` and `MediaToggle` maintain clear thumb/track contrast in both Light and Dark themes.
4. Confirm zero lingering warm-amber hex/rgba values in `src/` and `public/` (outside natural photography in `studio-about.png`).
5. Run full CI-equivalent verification:
   ```bash
   npm run format:check && npm run test:all
   ```
   passing Prettier, Astro/TS typecheck, ESLint, Vitest unit/script tests, production build, Playwright E2E/characterization tests, and `@axe-core/playwright` WCAG 2.1 AA audits in both Light and Dark themes.

---

## 6. Source-Driven Verification, Reconciliations & Unverified Items

### 6.1 Reconciliations Applied from Official Documentation

1. **Astro 5.18.2 Native SVG Components vs. Manual `BrandLogo.astro` Wrapper**:
   - _Finding_: Verified in both Astro 5's official Images guide and locally in `node_modules/astro/client.d.ts` (`declare module '*.svg'` exporting `SvgComponent & ImageMetadata`) that local `.svg` imports work natively as Astro components in `astro@5.18.2` with automatic attribute forwarding (`width`, `height`, `class`, `aria-hidden`) and zero experimental flags. Also verified in `node_modules/astro/dist/types/public/config.d.ts` that `experimental.svgOptimizer` (Astro 6) does not exist in `astro@5.18.2` (only `experimental.svgo` exists as an experimental flag).
   - _Reconciliation_: Store one canonical SVG at `src/assets/images/cloudcasters-logo.svg` and import it directly as a native Astro SVG Component in `Header.astro` and `Footer.astro` instead of maintaining a hand-wrapped `BrandLogo.astro` component, and do not enable `experimental.svgo`.
   - _Sources_:
     - https://docs.astro.build/en/guides/images/#svg-components
     - https://docs.astro.build/en/reference/experimental-flags/svg-optimization/
2. **Accessible Decorative Brand Logo SVG inside Navigation Links**:
   - _Finding_: W3C WAI's Decorative Images tutorial and WCAG Technique H2 state that when an image/logo sits inside a link alongside adjacent text that already identifies the destination (`Cloud Casters`), the image is redundant and must be hidden from assistive technology to prevent repetitive speech; MDN emphasizes that `aria-hidden="true"` must only go on the non-interactive graphic, never on the focusable `<a>` element.
   - _Reconciliation_: Keep logo + wordmark in a single `<a href="/">` and pass `aria-hidden="true" focusable="false"` directly to `<CloudCastersLogo />`.
   - _Sources_:
     - https://www.w3.org/WAI/tutorials/images/decorative/
     - https://www.w3.org/WAI/WCAG21/Techniques/html/H2
     - https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Attributes/aria-hidden
3. **WCAG 2.1 AA Contrast Margin on Light Headline Gradient & Dark UI Controls**:
   - _Finding_: Under WCAG 2.1 SC 1.4.3 (`>= 4.5:1` normal text, `>= 3:1` large text; logotypes exempt) and SC 1.4.11 (`>= 3:1` UI components/focus indicators), the initially drafted light gradient end stop `#027ab5` measured exactly `4.50:1` on `#f7fafc` (zero safety margin, dropping below `4.5:1` on `#eef4f8`). Meanwhile `--cc-accent-primary` (`#0c7598`) measured `3.36:1`–`3.90:1` on dark surfaces (`>= 3:1` for UI controls) and `5.23:1` with white button text.
   - _Reconciliation_: Tightened the light-mode `--cc-grad-accent` end stop from `#027ab5` to `#036ea3` (`5.32:1` on `#f7fafc`, `5.03:1` on `#eef4f8`) so every gradient stop exceeds `5.0:1` across all light surfaces.
   - _Sources_:
     - https://www.w3.org/TR/WCAG21/#contrast-minimum
     - https://www.w3.org/TR/WCAG21/#non-text-contrast
4. **CSS Standards: `::selection`, `color-scheme`, `accent-color` & Tailwind CSS v4.3.5 `@theme inline`**:
   - _Finding_: MDN specifies that `::selection` only accepts `color`, `background-color`, `text-decoration`, `text-shadow`, and `-webkit-text-stroke-*`/`-webkit-text-fill-color` (not `background-image`), recommends strong text/background contrast, and notes that `accent-color` applies user-agent-specific contrast adjustments on `<input type="range">`. Tailwind CSS v4 docs confirm `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));` and `@theme inline` are required for runtime CSS custom property theming.
   - _Reconciliation_: Reconcile `src/styles/global.css` to use explicit `background-color` + `color` on `::selection` (`#91d9f8` / `#0f172a` = `11.46:1`), retain `color-scheme: light`/`dark` and Tailwind v4 `@custom-variant dark` + `@theme inline`, and add explicit visual verification of `<input type="range">` controls in Light and Dark themes.
   - _Sources_:
     - https://developer.mozilla.org/en-US/docs/Web/CSS/::selection
     - https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme
     - https://developer.mozilla.org/en-US/docs/Web/CSS/accent-color
     - https://tailwindcss.com/docs/dark-mode
     - https://tailwindcss.com/docs/theme
5. **SVG Favicon Browser Compatibility (`caniuse.com`)**:
   - _Finding_: Can I Use reports SVG favicons (`<link rel="icon" type="image/svg+xml">`) are supported in Chrome 80+, Firefox 41+, Edge 80+, Opera 67+, and **Safari 26+** — leaving Safari `< 26` and iOS Home Screen icons without SVG favicon support.
   - _Reconciliation_: Keep `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` as the primary crisp vector icon and allow adding an optional PNG fallback (`favicon-32x32.png` / `apple-touch-icon.png`) during spec/implementation if legacy Safari / iOS bookmark support is desired.
   - _Sources_:
     - https://caniuse.com/link-icon-svg
     - https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel#icon
6. **OpenGraph (`og:image`) Raster Format Requirement**:
   - _Finding_: Open Graph Protocol defines `og:image` and structured properties (`og:image:type`, `og:image:width`, `og:image:height`), and social crawlers require raster formats (PNG/JPEG) rather than SVG for reliable link previews.
   - _Reconciliation_: Keep `public/images/podcast-cover.png` (opaque 1:1 raster PNG) as `SITE.defaultCoverImage` feeding `og:image`, `twitter:image`, and JSON-LD, updating `public/images/podcast-cover.svg` solely for backwards compatibility with draft `ep-003` and existing test fixtures.
   - _Source_:
     - https://ogp.me/#structured

### 6.2 Explicitly Flagged Unverified Items

- **UNVERIFIED — Apple Podcasts Connect official artwork specification primary page (`podcasters.apple.com`)**:
  - Direct text from Apple's official artwork documentation page (`podcasters.apple.com/support/896-artwork-requirements`) could not be retrieved directly via web search (results returned third-party podcast-host summaries citing `1400×1400`–`3000×3000` square RGB PNG/JPEG with no alpha channel). Verify directly in Apple Podcasts Connect if `public/images/podcast-cover.png` is ever submitted as an official RSS feed show cover.
- **UNVERIFIED — Per-browser `accent-color` range-slider rendering & `axe-core@4.14.1` check on updated blue `.cc-accent-italic` gradient**:
  - Because Chromium, Firefox, and Safari apply distinct internal contrast heuristics to `accent-color` on `<input type="range">` (`PersistentPlayer.tsx` and `MediaToggle.tsx`), and `axe-core@4.14.1` evaluation of `background-clip: text` + `color: transparent` with the new `#095f7d`–`#036ea3` / `#91d9f8`–`#0198db` gradients must be confirmed empirically, verify both via `npm run build && npm run test:e2e` (`e2e/a11y.spec.ts`) and visual checks in Light and Dark modes during implementation.
- **UNVERIFIED — Pixel-level geometric match of the recreated logo SVG until authored**:
  - Bounding boxes and exact sRGB hex colors were sampled programmatically from the `904×672` official PNG, but the exact circle radii and play-triangle vertices of `src/assets/images/cloudcasters-logo.svg` must be visually overlaid/compared against the source PNG during implementation to confirm zero visual drift.
