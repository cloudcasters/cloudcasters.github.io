# Spec: Cloud Casters Podcast UI Redesign

- **Spec ID**: `spec-podcast-ui-redesign`
- **Status**: Draft — reconciled after `doubt-driven-development` Cycle 1; awaiting human review (no codebase changes made yet)
- **Scope**: Scoped UI & presentation revamp inside the existing `cloudcasters.github.io` static Astro 5 system (single cohesive capability; Phase 0 multi-module decomposition not required)
- **Source Intent**: [docs/intents/intent-podcast-ui-redesign.md](../intents/intent-podcast-ui-redesign.md)
- **Project Rules**: [AGENTS.md](../../AGENTS.md)

---

## Assumptions

The following assumptions govern this specification. Flag any correction before moving to planning or implementation:

1. **Zero new runtime JS frameworks or carousel libraries**: All layouts (including Bento, rows, grids, and FAQ) will use pure HTML/CSS, Astro components, and the existing Preact 10 island runtime — no Swiper or extra client slider library will be added.
2. **Existing E2E selector & heading contracts stay intact**: All current `data-*` hooks and heading expectations across `e2e/*.spec.ts` (including `e2e/smoke.spec.ts` asserting the homepage `<h1>` contains `Cloud Casters`) will be preserved so existing tests remain green without weakening assertions.
3. **Single new npm dependency (`@fontsource/poppins`)**: Only `@fontsource/poppins` will be added to `package.json` for deterministic self-hosted Poppins (`300`, `400`, `500`, `500-italic`, `600`).
4. **Backwards-compatible content schema**: New episode frontmatter fields (`takeaways`, `chapters`, `guests`) are strictly optional with empty-array defaults so existing MDX episodes and `scripts/import-episodes.ts` work unmodified.
5. **Bespoke static assets generated locally**: Editorial studio imagery (`studio-hero`, `studio-about`, upgraded `podcast-cover`) will be generated during implementation; the host photo stays a clean drop-in slot (`SITE.hosts[0].avatarUrl`) with the existing `FS` monogram fallback until supplied.
6. **Portuguese (`pt-BR`) remains the sole routed locale in v1**: `i18nConfig.showSwitcher` stays `false`, while `src/i18n/en.ts` keeps 100% key parity with `src/i18n/pt-br.ts`.

---

## 1. Objective

Revamp the visual design system, shared chrome, and page layouts of **Cloud Casters** to achieve the studio-grade editorial podcast craft of the Velixa Astro "Podcast" template — ported to a **Light-first warm paper default** with a **Dark obsidian studio toggle**, warm burnt-amber accents, self-hosted **Poppins** typography, monochrome listening platform bars, scannable horizontal episode rows, and an upgraded Episode Detail experience — without breaking any existing playback, YouTube, LGPD consent, GA4 telemetry, SEO, i18n, or accessibility guarantees.

### Tech Stack (Verified Installed Versions)

- **Framework**: `astro@5.18.2` (`output: 'static'`, Content Layer API, `ClientRouter`, `astro:assets` with `sharp`)
- **Islands**: `preact@10.29.8` + `@astrojs/preact@4.1.3` (`jsxImportSource: "preact"`)
- **Styling**: `tailwindcss@4.3.5` + `@tailwindcss/vite@4.3.5` + `--cc-*` CSS custom properties
- **Content**: `@astrojs/mdx@4.3.14` + `astro/zod`
- **Fonts (to add)**: `@fontsource/poppins` (`^5.3.1`)
- **Testing**: `vitest@4.1.12` (`jsdom` + v8 coverage), `@playwright/test@1.66.1`, `@axe-core/playwright@4.14.1` (`axe-core@4.14.1`)

---

## 2. Where It Hooks In (System Integration Map)

This change operates strictly within the presentation layer, additive content metadata, and static visual assets of the existing repository. It hooks into existing modules at the exact boundaries below:

### 2.1 File-Level Hook Points

| Layer                   | Existing File(s)                                                                                                                                                              | Hook / Change Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Design Tokens & CSS** | `src/styles/tokens.css`, `src/styles/global.css`                                                                                                                              | Replace light/dark indigo tokens with Warm Paper (light default) + Velixa Obsidian Studio (dark) `--cc-*` tokens; add Tailwind v4 `@custom-variant dark` and `@theme inline`; add `.cc-accent-italic`, `.cc-eyebrow`, `.cc-btn-contrast`, `.cc-hero-glow`, `.cc-focal-card`, and FAQ `<details>` primitives.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Root Shell & Fonts**  | `src/layouts/BaseLayout.astro`                                                                                                                                                | Import the 5 `@fontsource/poppins` weight/italic CSS files in frontmatter. Keep `<head>` no-FOUC theme script, LGPD default-denied Consent Mode v2 script, `<ClientRouter />`, `transition:persist` islands, and analytics init untouched.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Shared Chrome**       | `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/ThemeToggle.astro`                                                                              | Upgrade Header (`z-30`) to `76px` sticky translucent bar with circular brand mark, active gradient-underline nav, `ThemeToggle`, and `.cc-btn-contrast` `Assinar` CTA pointing to `/#subscribe` (never dead on `/privacidade/` or `/404`); fix `Header.astro`'s View Transition `keydown` listener leak via a `window`-level guard; upgrade Footer to 4-column editorial layout preserving `[data-open-consent]` and rendering `"Ouça agora"` links **without** duplicate `[data-track-subscribe]` attributes so Playwright strict-mode locators on `/` and `/sobre/` stay single-match.                                                                                                                                                                                               |
| **Subscribe & Cards**   | `src/components/SubscribeBar.astro`, `src/components/EpisodeCard.astro`                                                                                                       | Upgrade `SubscribeBar` to monochrome inline SVG logos with `variant?: 'strip' \| 'grid'` (strictly using `VALID_PLACEMENTS`: `'hero' \| 'header' \| 'episode' \| 'footer'`); extend `EpisodeCard` with `variant?: 'row' \| 'card'` (default horizontal `88x88` row for lists/archives, vertical card for featured grids). Circular icon-only play buttons MUST include `<span class="sr-only" data-play-label>` (no conflicting static `aria-label`) so `syncExternalPlayButtons()` updates accessible names dynamically.                                                                                                                                                                                                                                                              |
| **Interactive Islands** | `src/components/PersistentPlayer.tsx`, `src/components/MediaToggle.tsx`, `src/components/ConsentBanner.tsx`, `src/lib/playerStore.ts`                                         | Restyle all 3 islands to warm paper / obsidian amber tokens (fixing `PersistentPlayer`'s dark-mode Retry button contrast via `--cc-status-error-solid` and hardening delegated JSON payload shape validation). Add backwards-compatible `playEpisodeAt(episode, startTimeSec, sourceSurface)` to `playerStore.ts` + pending chapter seek handling in `PersistentPlayer.tsx` so chapter clicks never race `loadedmetadata`. Upgrade `MediaToggle` Audio tab (and optionally `[data-audio-only-card]` without `data-media-toggle`) into a full inline player scoped strictly to `episode.slug` using distinct `data-inline-player-*` attributes (never duplicating `data-player-*`). Ensure `ConsentBanner` (`z-40`) sits above `Header` (`z-30`) and below `PersistentPlayer` (`z-50`). |
| **Pages**               | `src/pages/index.astro`, `src/pages/episodios/index.astro`, `src/pages/episodios/[slug].astro`, `src/pages/sobre.astro`, `src/pages/privacidade.astro`, `src/pages/404.astro` | Implement the 8-section Homepage, Search (diacritic-folded) + Season/Tag Archive toolbar (gated on `episodes.length > 0`, not tag/season presence), Split-Hero 65/35 Episode Detail (with Takeaways, clickable Chapters, Guests, sticky `"Ouça em"` sidebar), Origin Story + Philosophy About page, and restyled Privacy & 404 pages. Isolate wide hero radial glows inside `overflow-x: clip` sections (never `overflow-x: hidden` on ancestors of `position: sticky`).                                                                                                                                                                                                                                                                                                               |
| **Schema & Content**    | `src/content/schema.ts`, `src/content/episodes/pt-br/ep-001-*.mdx`, `src/content/episodes/pt-br/ep-002-*.mdx`                                                                 | Add optional `takeaways`, `chapters`, `guests` Zod fields (using protocol-safe `safeMediaOrImageUrl` on `guests[].avatarUrl`) + strict `parseDurationToSeconds()` helper in `src/content/schema.ts`. Populate sample `takeaways` and `chapters` on `ep-001` and `ep-002`, and update their `coverImage` to `'/images/podcast-cover.png'` (leaving `ep-003` draft untouched).                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Data & i18n**         | `src/data/site.ts`, `src/i18n/pt-br.ts`, `src/i18n/en.ts`                                                                                                                     | Update `SITE.defaultCoverImage` to `'/images/podcast-cover.png'`; add localized Topics Bento, Audience pills, FAQ items, and About Philosophy arrays in `src/data/site.ts`; add matching UI keys in both `pt-br.ts` and `en.ts` (100% parity).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Visual Assets**       | `src/assets/images/studio-hero.png`, `src/assets/images/studio-about.png`, `public/images/podcast-cover.png`                                                                  | Add optimized layout visuals in `src/assets/images/` (rendered with `<Image />` from `astro:assets`) and upgraded static cover in `public/images/podcast-cover.png` (keeping `public/images/podcast-cover.svg` on disk so `e2e/player-persistence.spec.ts:13` and legacy references never 404).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### 2.2 Runtime & Event Integration Hooks

- **Playback triggers (static → Preact)**: Static play buttons on Home hero, episode rows/cards, or audio-only cards hook into `PersistentPlayer`'s document-level delegated listener via `data-play-episode`, `data-play-episode-slug`, `data-play-surface`, `data-label-play`, `data-label-pause`, `data-playing`, and `aria-pressed`. Every delegated play button MUST contain `<span data-play-label>` (using `sr-only` on circular icon-only buttons, without a conflicting static `aria-label`) so `syncExternalPlayButtons()` keeps accessible names in sync. The delegated click handler validates parsed JSON shape (`slug`, `title`, `audioUrl` non-empty strings) before dispatching to `playerStore`.
- **Clickable Chapter Timestamps (`/episodios/[slug]/`)**: Chapter buttons bind via an Astro module `<script>` that imports `playerStore` directly (avoiding any `window.__ccPlayerStore` hydration race) and re-binds on `astro:page-load` with `dataset.bound = 'true'`. Clicking a chapter calls an atomic, backwards-compatible `playerStore.playEpisodeAt(snapshot, seconds, 'detail')` method:
  - Resets `completed: false` for that episode (preventing near-end chapters from restarting at `0` on resume).
  - Sets an explicit pending seek target consumed by `PersistentPlayer.tsx` once `audio.readyState >= 1` (`HAVE_METADATA`) or inside `handleLoadedMetadata` (clamped to `[0, Math.max(0, duration - 0.5)]` when `duration > 0`), preventing premature `timeupdate(0, 0)` or `computeResumeSeconds()` from wiping the sought chapter back to `0`.
  - If the user is currently on `MediaToggle`'s Video tab, `emitAudioStarted()` pauses YouTube and activates audio playback at the requested timestamp (and `MediaToggle` switches back to Audio mode on a chapter seek event or audio start).
- **Episode-Scoped Inline Player (`MediaToggle.tsx`)**: Inline player readouts and actions MUST gate on `isThisEpisodeActive = playerSnap.activeEpisode?.slug === episode.slug`:
  - When `isThisEpisodeActive` is `false`, display saved resume time for `episode.slug` and `fallbackDurationSec = parseDurationToSeconds(duration)` — never another active episode's progress; clicking `-15s/+15s` or seeking activates `episode` via `playerStore.playEpisodeAt(episode, targetSec, 'detail')`.
  - Inline controls use `data-inline-player-*` attributes (never duplicating `PersistentPlayer`'s `data-player-speed` or `data-player-play-toggle`).
- **Archive Search & Tag/Season Filtering (`/episodios/`)**: Client `<script>` binds on `astro:page-load` with `dataset.bound = 'true'`, gated on `episodes.length > 0` (so search remains available even when no seasons/tags exist). Reads optional `?tag=<slug>` query param on load, folds Portuguese diacritics via `.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()` when matching `title`, `summary`, and `tags`, updates live count (`aria-live="polite"`), and toggles `[data-filter-empty]`.
- **View Transitions (`ClientRouter`)**:
  - `PersistentPlayer` (`transition:persist="cc-audio-player"`) and `ConsentBanner` (`transition:persist="cc-consent-banner"`) stay mounted without `transition:persist-props`.
  - All page-level `<script>` hooks (`ThemeToggle`, Archive filters, Episode Detail chapter click handlers) MUST re-bind on `astro:page-load` with an idempotency guard (`dataset.bound = 'true'`). Global `document`/`window` listeners (such as `Header.astro`'s `Escape` key handler) MUST be bound once behind a `window`-level guard (matching `ThemeToggle.astro`) so navigations never accumulate leaked listeners.
  - FAQ accordion uses native `<details name="cc-faq">` — requires zero client JS and is completely immune to View Transition DOM swaps.

---

## 3. Configuration & Dependencies

### 3.1 Package Dependency

- Add `"@fontsource/poppins": "^5.3.1"` to `dependencies` in `package.json`.
- Import **only** these 5 stylesheets in `src/layouts/BaseLayout.astro`:
  - `@fontsource/poppins/300.css`
  - `@fontsource/poppins/400.css`
  - `@fontsource/poppins/500.css`
  - `@fontsource/poppins/500-italic.css`
  - `@fontsource/poppins/600.css`

### 3.2 Tailwind CSS v4 Configuration (`src/styles/global.css`)

- Retain `@import 'tailwindcss';` and `@import './tokens.css';`.
- Add `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));`.
- Register dynamic CSS-variable-backed tokens using `@theme inline`:
  ```css
  @theme inline {
    --font-sans: var(--cc-font-sans);
    --font-display: var(--cc-font-display);
    --font-mono: var(--cc-font-mono);
  }
  ```

### 3.3 Design Tokens (`src/styles/tokens.css`)

All existing `--cc-*` tokens consumed across `global.css`, components, and islands MUST remain defined (zero dangling CSS custom properties). Filled interactive surfaces (`--cc-accent-primary` + `--cc-text-on-accent`) are intentionally decoupled from decorative/glow orange (`--cc-accent-glow`) so **every** filled button, active tab, active filter chip, and skip-link passes WCAG 2.1 AA (`>= 5.18:1`) in both Light and Dark modes:

- **Light (`:root, [data-theme='light']`, default)**:
  - Surfaces: `--cc-bg-canvas: #faf9f7`, `--cc-bg-surface-subtle: #f3efe9`, `--cc-bg-surface: #ffffff`, `--cc-bg-surface-elevated: #f6f4f1`, `--cc-bg-hero-start: #faf9f7`, `--cc-bg-hero-end: #f3efe9`, `--cc-bg-player: rgba(250, 249, 247, 0.92)`, `--cc-bg-focal: linear-gradient(180deg, #fff6ed 0%, #ffffff 55%)`
  - Borders: `--cc-border-subtle: #e5dfd7`, `--cc-border-strong: #cfc6ba`, `--cc-accent-border: rgba(194, 65, 12, 0.28)`
  - Text: `--cc-text-primary: #161616`, `--cc-text-secondary: #4a4642`, `--cc-text-muted: #5f5a54`, `--cc-text-dim: #6f6962`, `--cc-text-on-accent: #ffffff`
  - Accents: `--cc-accent-primary: #c2410c` (`5.18:1` w/ `#fff`), `--cc-accent-primary-hover: #9a3412` (`7.31:1` w/ `#fff`), `--cc-accent-text: #9a3412`, `--cc-accent-glow: #f2872e` (decorative dots/waveforms/radial glow only), `--cc-accent-soft: rgba(234, 88, 12, 0.10)`, `--cc-accent-wave: #b4430c`, `--cc-accent-wave-soft: rgba(234, 88, 12, 0.12)`, `--cc-grad-accent: linear-gradient(90deg, #b45309 0%, #c2410c 50%, #9a3412 100%)` (restricted to large display headings `h1`/`h2`), `--cc-grad-btn: linear-gradient(180deg, #c2410c 0%, #9a3412 100%)`, `--cc-btn-fallback: #b4430c`
  - Semantic status: `--cc-status-error: #b91c1c`, `--cc-status-error-bg: #fef2f2`, `--cc-status-error-solid: #b91c1c` (`6.47:1` w/ `#fff`), `--cc-status-success: #15803d`, `--cc-status-success-bg: #f0fdf4`
  - Contrast CTA: `--cc-contrast-bg: #161616`, `--cc-contrast-text: #ffffff`
  - Shadows: `--cc-shadow-sm: 0 1px 2px rgba(22, 22, 22, 0.05)`, `--cc-shadow-md: 0 12px 32px rgba(22, 22, 22, 0.08)`, `--cc-shadow-player: 0 -8px 30px rgba(22, 22, 22, 0.10)`
- **Dark (`[data-theme='dark']`, Velixa Obsidian Studio)**:
  - Surfaces: `--cc-bg-canvas: #050505`, `--cc-bg-surface-subtle: #0c0c0c`, `--cc-bg-surface: #121212`, `--cc-bg-surface-elevated: #171717`, `--cc-bg-hero-start: #050505`, `--cc-bg-hero-end: #0c0c0c`, `--cc-bg-player: rgba(5, 5, 5, 0.86)`, `--cc-bg-focal: linear-gradient(180deg, #1a120b 0%, #121212 55%)`
  - Borders: `--cc-border-subtle: #242424`, `--cc-border-strong: #3a3a3a`, `--cc-accent-border: rgba(242, 135, 46, 0.30)`
  - Text: `--cc-text-primary: #f5f5f5`, `--cc-text-secondary: #d4d4d4`, `--cc-text-muted: #a3a3a3`, `--cc-text-dim: #8a8a8a`, `--cc-text-on-accent: #ffffff`
  - Accents: `--cc-accent-primary: #c2410c` (`5.18:1` w/ `#fff` on filled tabs/chips/buttons/skip-link), `--cc-accent-primary-hover: #9a3412` (`7.31:1` w/ `#fff`), `--cc-accent-text: #ffb15c` (`10.43:1` on `#121212`), `--cc-accent-glow: #f2872e` (decorative dots/waveforms/radial glow/hover highlights), `--cc-accent-soft: rgba(242, 135, 46, 0.12)`, `--cc-accent-wave: #ffb15c`, `--cc-accent-wave-soft: rgba(242, 135, 46, 0.14)`, `--cc-grad-accent: linear-gradient(90deg, #ffb15c 0%, #f2872e 50%, #e2661a 100%)` (`5.97:1`–`11.35:1` on `#050505`), `--cc-grad-btn: linear-gradient(180deg, #c2410c 0%, #9a3412 100%)`, `--cc-btn-fallback: #b4430c`
  - Semantic status: `--cc-status-error: #fca5a5`, `--cc-status-error-bg: rgba(185, 28, 28, 0.22)`, `--cc-status-error-solid: #b91c1c` (`6.47:1` w/ `#fff`, used by `PersistentPlayer` Retry button), `--cc-status-success: #86efac`, `--cc-status-success-bg: rgba(21, 128, 61, 0.22)`
  - Contrast CTA: `--cc-contrast-bg: #ffffff`, `--cc-contrast-text: #111111`
  - Shadows: `--cc-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.45)`, `--cc-shadow-md: 0 16px 40px rgba(0, 0, 0, 0.55)`, `--cc-shadow-player: 0 -10px 32px rgba(0, 0, 0, 0.60)`
- **Typography & Geometry**:
  - `--cc-font-sans` / `--cc-font-display`: `'Poppins', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
  - `--cc-font-mono`: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
  - `--cc-container-max: 73.75rem` (`1180px`), `--cc-container-narrow: 48.75rem` (`780px`), `--cc-header-height: 4.75rem` (`76px`), `--cc-player-height: 5.5rem`
  - `--cc-radius-sm: 10px`, `--cc-radius-md: 14px`, `--cc-radius-lg: 22px`, `--cc-radius-pill: 999px`

### 3.4 Schema Extensions (`src/content/schema.ts`)

- Import `{ z } from 'astro/zod'` (existing convention).
- Share a `safeMediaOrImageUrl` validator (`https://`, `http://`, or root-relative `/...` excluding `//`, matching `safeAudioUrl`) and apply it to `episodeGuestSchema.avatarUrl` so `javascript:` and protocol-relative URLs are rejected.
- Add optional schemas and fields to `episodeSchema`:
  - `episodeChapterSchema`: `{ time: z.string().trim().regex(durationPattern).refine((v) => isValidClockDuration(v), 'Invalid chapter timestamp'), title: z.string().trim().min(1) }`
  - `episodeGuestSchema`: `{ name: z.string().trim().min(1), role: z.string().trim().optional(), bio: z.string().trim().optional(), avatarUrl: safeMediaOrImageUrl.optional(), url: safeHttpUrl.optional() }`
  - On `episodeSchema`: `takeaways: z.array(z.string().trim().min(1)).default([])`, `chapters: z.array(episodeChapterSchema).default([])`, `guests: z.array(episodeGuestSchema).default([])`.
- Export pure helper `parseDurationToSeconds(duration: string): number` supporting `MM:SS` (`seconds < 60`) and `H:MM:SS` (`minutes < 60`, `seconds < 60`), returning `0` on invalid or out-of-range strings.

### 3.5 Unchanged Configuration Files

- No changes to `astro.config.mjs`, `CNAME`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `vitest.config.ts`, `playwright.config.ts`, or `.github/workflows/*`.

---

## 4. Limits & Budgets

| Category                     | Limit / Constraint                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Layout width & overflow**  | Max container `1180px`; narrow reading/FAQ column `780px`; **zero horizontal overflow** (`scrollWidth <= clientWidth`) from `375px` mobile through `1440px+` desktop.                                                                                                                                                                               |
| **Font bundle**              | Maximum **5** Fontsource CSS weight/style imports (`300`, `400`, `500`, `500-italic`, `600`). Do not import unused weights (`100`, `200`, `700`, `800`, `900`).                                                                                                                                                                                     |
| **Homepage density**         | Latest episodes list capped at **5** rows; Topics Bento capped at **5** cards with at most **2** dynamic mini episode previews; FAQ capped at **4–6** real items; Episode card tag chips capped at **3**.                                                                                                                                           |
| **Typography wrapping**      | Apply `text-wrap: balance` only to short headings (`h1`, `h2` — `<= 6` lines), never on body paragraphs.                                                                                                                                                                                                                                            |
| **Images & CLS**             | Layout photography (`studio-hero`, `studio-about`) rendered via `astro:assets` `<Image />` (auto WebP + static `width`/`height`); `public/images/*` `<img>` tags MUST declare explicit `width` and `height`.                                                                                                                                        |
| **Client JS & third-party**  | Zero new client JS libraries; YouTube `youtube-nocookie.com` iframe mounts **lazily only** on Video tab selection; GA4 script loads only when `PUBLIC_GA4_MEASUREMENT_ID` is set and defaults to `analytics_storage: 'denied'`.                                                                                                                     |
| **Storage bounds**           | `MAX_STORED_EPISODE_POSITIONS = 200` and `PERSIST_THROTTLE_MS = 5_000` remain unchanged.                                                                                                                                                                                                                                                            |
| **Contrast & accessibility** | Normal text `>= 4.5:1`, large text & UI controls `>= 3:1` in **both** Light and Dark modes; **0** critical/serious axe-core violations across all 6 routes on desktop and mobile; full keyboard operation for Header drawer, ThemeToggle, ConsentBanner, FAQ `<details>`, MediaToggle tabs, inline player controls, chapters, and PersistentPlayer. |

---

## 5. Error Responses, Empty States & Degraded-Mode Behavior

Every failure mode and edge state must degrade cleanly without breaking page layout, trapping focus, or throwing unhandled client exceptions:

| Scenario                                                                           | Required UI / System Response                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Audio stream fails / 404 / network drop**                                        | `PersistentPlayer` sets `hasError = true`, pauses playback, displays inline `role="alert"` (`[data-player-error]`) with pt-BR/EN localized message, `Tentar novamente` retry button, and link to episode page. `ConsentBanner` automatically shifts upward (`bottom-48 md:bottom-40`) so it never overlaps the error alert.                                           |
| **YouTube IFrame API blocked / offline / 8s timeout**                              | `MediaToggle` catches loader failure, clears polling, and renders `[data-video-fallback]` containing localized guidance and a `target="_blank" rel="noopener noreferrer"` direct watch link (`https://www.youtube.com/watch?v=<id>`).                                                                                                                                 |
| **`localStorage` blocked or quota exceeded**                                       | Inline `<head>` scripts catch storage errors and default safely to `data-theme="light"` and `analytics_storage: 'denied'`. `src/lib/storage.ts` falls back transparently to in-memory `Map` storage.                                                                                                                                                                  |
| **Zero published episodes**                                                        | Homepage renders `[data-home-empty]` inside the hero area, omits mini episode previews and the latest episodes list cleanly. Archive renders `[data-catalog-empty]` with `SubscribeBar`.                                                                                                                                                                              |
| **Single published episode**                                                       | Homepage hero showcases episode #1; Latest Episodes section either omits duplicate list cleanly or renders gracefully without broken empty grids (preserving `[data-recent-episodes]` when `publishedEpisodes.length > 1`).                                                                                                                                           |
| **Archive search/filter yields 0 matches**                                         | Live count reports `0`, `[data-filter-empty]` becomes visible with a `[data-clear-filters]` button that resets search input, season, and tag filters simultaneously.                                                                                                                                                                                                  |
| **Invalid `?tag=` query param on `/episodios/`**                                   | Ignored safely (falls back to `all`) if the tag does not match any rendered filter chip.                                                                                                                                                                                                                                                                              |
| **Missing optional episode fields**                                                | Absent `youtubeId` → renders `[data-audio-only-card]` instead of `[data-media-toggle]`. Empty `takeaways`, `chapters`, `guests`, `resources`, or `season` → corresponding section/badge is omitted completely (no empty wrappers or headings).                                                                                                                        |
| **Missing host photo (`avatarUrl` undefined)**                                     | Renders editorial `[data-host-monogram]` fallback displaying `host.initials` (`FS`).                                                                                                                                                                                                                                                                                  |
| **Malformed `data-play-episode` JSON or invalid chapter time**                     | Delegated click handler catches JSON parse errors and rejects objects missing required non-empty strings (`slug`, `title`, `audioUrl`) without mutating `playerStore`. `parseDurationToSeconds` returns `0`; `playerStore.seekTo` clamps to `[0, durationSec]` when `durationSec > 0` (and `[0, Infinity)` until `loadedmetadata` clamps to the real audio duration). |
| **Browser lacks `background-clip: text` or `backdrop-filter` or `<details name>`** | `.cc-accent-italic` falls back to solid `color: var(--cc-accent-text)` via `@supports`; translucent headers/players fall back to high-opacity solid `--cc-bg-player`; `<details>` falls back to independent native disclosure toggles.                                                                                                                                |
| **Windows High Contrast (`forced-colors: active`)**                                | `.cc-accent-italic` resets `background: none; color: inherit;` so gradient text never renders invisible.                                                                                                                                                                                                                                                              |
| **Reduced motion (`prefers-reduced-motion: reduce`)**                              | Disables smooth scrolling, hover lifts, and pulse ring animations on the hero play button.                                                                                                                                                                                                                                                                            |
| **Unknown URL (404)**                                                              | Serves branded `src/pages/404.astro` (HTTP 404) with `<h1>` `"Página não encontrada"` and CTAs to `/` and `/episodios/`.                                                                                                                                                                                                                                              |

---

## 6. What Must Not Change (Preserved Invariants)

The following public contracts, behaviors, and test hooks are **immutable** during this revamp:

1. **Routes & URL structure**:
   - `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404` (unprefixed `pt-BR` default; trailing slashes preserved via `getPagePath()` / `getEpisodePath()`).
2. **Core libraries & storage schemas**:
   - `src/lib/storage.ts` keys (`cc-theme`, `cc-consent`, `cc-player-state`) and v1 JSON payload schemas.
   - `src/lib/playerStore.ts` existing public API (strictly additive `playEpisodeAt()` allowed), milestones (`25`, `50`, `75`, `100`), playback rates (`1`, `1.25`, `1.5`, `2`), and `window.__ccPlayerStore` exposure.
   - `src/lib/analytics.ts` typed `AnalyticsEventMap` (all 10 custom GA4 events), `VALID_PLACEMENTS` (`'hero' | 'header' | 'episode' | 'footer'`), and View Transition `page_view` tracking.
   - `src/lib/seo.ts` PodcastSeries / PodcastEpisode JSON-LD, OpenGraph, Twitter Cards, and RSS `<link rel="alternate">`.
3. **LGPD & Privacy posture**:
   - Default-denied Google Consent Mode v2 (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization` all `'denied'`) queued before GA4 loads.
   - Never hardcode `PUBLIC_GA4_MEASUREMENT_ID`.
   - `/privacidade/` continues documenting `cc-theme`, `cc-consent`, and `cc-player-state` and hosting `<ConsentBanner client:load locale={locale} mode="inline" />`.
4. **Cross-island `CustomEvent` names**:
   - `cc:theme-change`, `cc:consent-change`, `cc:media-mode-toggle`, `cc:video-telemetry`.
5. **Existing E2E DOM hooks, strict-mode counts & exact-text assertions** (must remain present and functional):
   - Homepage (`/`): `<h1>` includes `'Cloud Casters'` (`e2e/smoke.spec.ts`), `[data-hero-featured]` contains full `'Episódio #N'` text (never abbreviated `'Ep. #N'`), **exactly one** `[data-hero-play]` button (secondary hero studio card play trigger omits `data-hero-play`), `[data-recent-episodes]`, visible `<a href="/episodios/">` inside `<main>`, and **exactly one** `[data-track-subscribe="spotify"|"youtube"|"rss"]` element per platform on the page (so `Footer.astro` omits duplicate `data-track-subscribe` attributes unless E2E locators are explicitly updated).
   - Archive (`/episodios/`): `[data-episode-item]` containing full `'Episódio #N'` text, `[data-filter-tag="..."]`, `[data-filter-tag="all"]`, `[data-filter-season="..."]`, `[data-filter-empty]`, `[data-clear-filters]`, `[data-play-episode]` (`data-playing="true"|"false"`).
   - Episode Detail (`/episodios/[slug]/`): `[data-media-toggle]`, `[data-media-audio-play]`, `[data-media-tab="audio"|"video"]`, `[data-video-fallback]` (when `youtubeId` exists); `[data-audio-only-card]` and `[data-detail-audio-play]` **without** `data-media-toggle` (when `youtubeId` is absent); `.cc-prose`, `[data-resources-section]`, `[data-track-resource]`, `[data-prev-episode]`, `[data-next-episode]`. Inline player controls use `data-inline-player-*` (never duplicating `data-player-speed` or `data-player-play-toggle`).
   - About (`/sobre/`): `<h1>` `'Sobre o Cloud Casters'`, `[data-host-card]`, `[data-host-monogram]` (`FS` when no avatar), **exactly one** `[data-track-subscribe="spotify"]`.
   - Privacy (`/privacidade/`): `<h1>` `'Privacidade e Cookies (LGPD)'`, `[data-privacy-consent-panel]`, `[data-consent-status-label]` (`'Desativados'` / `'Ativados'`), `[data-consent-accept]`, `[data-consent-reject]`.
   - 404 (`/404`): `<h1>` `'Página não encontrada'`, links `'Voltar ao início'` (`/`) and `'Explorar episódios'` (`/episodios/`).
   - Persistent chrome: **exactly one** `[data-theme-toggle]` (do not duplicate in mobile drawer), **exactly one** `[data-open-consent]`, `[data-consent-banner]`, `[data-banner-accept]`, `[data-banner-reject]`, `[data-player-dock]`, `[data-player-minimized]`, `[data-persistent-audio]`, **exactly one** `[data-player-speed]`, **exactly one** `[data-player-play-toggle]`, `[data-player-error]`, and exact pt-BR button names `'Minimizar player'`, `'Expandir player'`, `'Tentar novamente'`.
6. **RSS episode importer (`scripts/import-episodes.ts`)**:
   - Non-destructive scaffolding into `src/content/episodes/pt-br/` continues validating against `episodeSchema` without requiring new optional fields.
7. **Build & CI pipeline**:
   - `.github/workflows/ci.yml`, `deploy.yml`, `sync-episodes.yml`, and `CNAME` remain untouched.

---

## 7. Commands, Code Style & Testing Strategy

### 7.1 Commands

```bash
npm run dev                  # Astro local dev server
npm run build                # Static build into dist/ (required before E2E)
npm run preview              # Preview built dist/ locally
npm run check                # astro check && tsc --noEmit
npm run lint                 # ESLint 9 flat config check
npm run lint:fix             # ESLint auto-fix
npm run format:check         # Prettier check (required by CI; not inside test:all)
npm run test:unit            # Vitest unit & script test suite
npm run test:unit:coverage   # Vitest with v8 coverage report
npm run test:e2e             # Playwright desktop + mobile Chromium + axe-core WCAG AA
npm run format:check && npm run test:all   # Full CI-equivalent local verification
```

### 7.2 Code Style Example (Verified Stack Patterns)

```astro
---
// Astro 5 static component with <Image /> + i18n + delegated playback
import { Image } from 'astro:assets';
import studioHero from '../assets/images/studio-hero.png';
import { t } from '../i18n/utils';
---

<h1 class="cc-hero-title">
  Cloud Casters: conversas técnicas <span class="cc-accent-italic">sem filtro</span>
</h1>

<div class="cc-hero-media">
  <Image src={studioHero} alt={t(locale, 'home.heroImageAlt')} loading="eager" />
</div>

<style>
  .cc-accent-italic {
    font-style: italic;
    font-weight: 500;
    color: var(--cc-accent-text);
  }

  @supports (background-clip: text) or (-webkit-background-clip: text) {
    .cc-accent-italic {
      background: var(--cc-grad-accent);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      padding-right: 4px;
    }
  }

  @media (forced-colors: active) {
    .cc-accent-italic {
      background: none;
      color: inherit;
    }
  }
</style>
```

- Preact `.tsx` islands: import hooks from `preact/hooks`, use HTML `class`, bind `<input type="range">` via `onInput` (not `onChange`).
- Prettier: `singleQuote: true`, `semi: true`, `trailingComma: 'all'`, `printWidth: 100`. Prefix unused parameters with `_`.

### 7.3 Testing Strategy

- **Unit tests (`tests/unit/`, Vitest + `jsdom`)**:
  - Extend `tests/unit/content-schema.test.ts` for optional `takeaways`, `chapters` (including clock-range rejection like `99:99`), `guests` (including `avatarUrl` protocol rejection), and `parseDurationToSeconds()`.
  - Extend `tests/unit/playerStore.test.ts` for `playEpisodeAt()` (inactive episode, active paused near-end completed episode, and clamping behavior).
  - Extend `tests/unit/mediaToggle.test.tsx` for episode-scoped inline Audio player controls (including when a _different_ episode is active in `playerStore`), `-15s/+15s`, seek via `input` event, speed cycle, mute/volume.
  - Keep `tests/unit/i18n.test.ts` asserting 100% key parity between `pt-br.ts` and `en.ts`.
  - Reset singletons in `beforeEach` (`localStorage.clear()`, `resetMemoryStorageFallback()`, `playerStore.close()`, `resetAnalyticsForTests()`).
- **E2E & Accessibility tests (`e2e/`, Playwright `desktop-chromium` + `mobile-chromium` against built `dist/`)**:
  - All existing specs (`smoke`, `home`, `episodes-archive`, `episode-detail`, `player-persistence`, `theme`, `lgpd-consent`, `analytics-events`, `static-pages`, `a11y`) MUST pass without disabling or weakening checks.
  - Add E2E assertions for: Homepage Topics Bento + FAQ `<details name="cc-faq">` exclusivity, Archive diacritic-folded keyword search + live count + `?tag=` deep link, Episode Detail numbered Takeaways + clickable Chapter timestamp (note: `e2e/fixtures/silent.mp3` is `1.04s` long, so E2E chapter assertions verify `playerStore` chapter activation & clamped seek without assuming a multi-minute MP3 fixture), and zero horizontal overflow on mobile (`390px`).
  - Empirically verify `axe-core@4.14.1` against `.cc-accent-italic` and dark-mode Retry button in both Light and Dark modes via `e2e/a11y.spec.ts`.

---

## 8. Boundaries

- **Always**:
  - Run `npm run format:check && npm run test:all` after completing implementation slices and before finalizing.
  - Keep 100% key parity between `src/i18n/pt-br.ts` and `src/i18n/en.ts`.
  - Use `--cc-*` tokens and verify WCAG 2.1 AA contrast (`>= 4.5:1` normal text, `>= 3:1` UI) in both `light` and `dark` modes.
  - Re-bind all `.astro` `<script>` DOM listeners on `astro:page-load` with `dataset.bound = 'true'`.
- **Ask first**:
  - Adding any dependency other than `@fontsource/poppins`.
  - Changing any existing route path, `localStorage` key, GA4 event name, `CNAME` / `siteUrl`, or CI workflow.
  - Weakening or deleting any existing test assertion.
- **Never**:
  - Commit `.env*`, secrets, or build/test artifacts (`dist/`, `.astro/`, `coverage/`, `playwright-report/`, `test-results/`).
  - Add fabricated reviews, fake download metrics, paid membership cards, or dead backend forms.
  - Eagerly mount YouTube iframes on page load or switch LGPD Consent Mode v2 default away from `'denied'`.
  - Bypass `src/content/schema.ts` validation.

---

## 9. Success Criteria

The redesign is done when all of the following are verified:

1. **Visual & Typographic Fidelity**: Light mode (default warm paper `#faf9f7`) and Dark mode (Velixa obsidian `#050505`) render self-hosted **Poppins** (`300/400/500/500i/600`), italic amber-gradient headline phrases, radial hero glows, monochrome platform bars, horizontal episode rows, and bespoke studio imagery cleanly at `1440px` and `390px` with zero horizontal overflow.
2. **All Pages Upgraded**: Homepage (8 authentic sections), Archive (search + season/tag filters + live count), Episode Detail (split hero + 65/35 sticky `"Ouça em"` sidebar + synced inline player + Takeaways + clickable Chapters), About (Origin Story + Philosophy + Host), Privacy, and 404 all match this spec.
3. **Interactive Sync Verified**: Hero play, row play, inline Episode Detail controls, and clickable chapter timestamps stay synchronized with the persistent `PersistentPlayer` dock across Astro View Transitions and reloads.
4. **Full Verification Suite Green**: `npm run format:check && npm run test:all` exits `0`, including zero critical/serious WCAG 2.1 AA axe-core violations across all 6 routes in both Light and Dark modes on desktop and mobile.

---

## 10. Open Questions (Resolve Before Planning / Coding)

1. **Homepage `<h1>` copy (`e2e/smoke.spec.ts` compatibility)**: Should the editorial homepage `<h1>` keep `"Cloud Casters"` inside the heading text (e.g., `"Cloud Casters: arquitetura cloud e sistemas *em produção*"`) so `e2e/smoke.spec.ts` passes unmodified, or would you prefer a pure Velixa headline without `"Cloud Casters"` in the `<h1>` (and updating `e2e/smoke.spec.ts` explicitly)?
2. **Audio-only Episode Detail player (`ep-002`)**: For episodes without a `youtubeId`, should `[data-audio-only-card]` render the same full episode-scoped inline player controls (play/pause, `-15s/+15s`, seekbar, speed, volume) as the Audio tab of `MediaToggle` (keeping `[data-audio-only-card]` + `[data-detail-audio-play]` and omitting `data-media-toggle`), or keep audio-only cards simpler?
3. **Footer subscribe telemetry trade-off**: Keeping `Footer.astro`'s `"Ouça agora"` links without `data-track-subscribe` preserves `e2e/home.spec.ts` and `e2e/static-pages.spec.ts` strict-mode locators untouched, at the trade-off of not firing `subscribe_click` from Footer links (all hero/episode/about `SubscribeBar` links still fire it). Prefer keeping tests untouched (default in this spec), or add `data-track-subscribe` to Footer and scope those two E2E specs to `[data-subscribe-bar]`?

---

## 11. Doubt-Driven Reconciliation Log (Cycle 1)

Fresh-context single-model adversarial review (cross-model explicitly offered and skipped by user) audited every non-trivial behavioral claim against actual source files and tests:

| #   | Finding                                                                                                                                                                                                                           | Classification                                                          | Reconciliation Applied                                                                                                                                                                                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `Footer.astro` has no `[data-track-subscribe]` today; adding it breaks Playwright strict-mode locators in `e2e/home.spec.ts:26-28` & `e2e/static-pages.spec.ts:13`                                                                | **Valid + actionable** (+ trade-off surfaced)                           | Removed false "preserving" claim; Footer links omit duplicate `data-track-subscribe` by default to keep existing E2E specs green; surfaced telemetry trade-off in Open Question #3.                                                                                                                      |
| 2   | Dark `--cc-accent-primary: #f2872e` on `#fff` = `2.54:1` (fails AA on `.cc-skip-link`, active filter chips, active `MediaToggle` tab, `ConsentBanner`, play buttons); dark Retry button `#fca5a5` on `#fff` = `1.90:1`            | **Valid + actionable**                                                  | Split decorative `--cc-accent-glow: #f2872e` from filled `--cc-accent-primary: #c2410c` (`5.18:1` w/ `#fff`) in both themes; added `--cc-status-error-solid: #b91c1c` (`6.47:1`) for Retry button; restricted `.cc-accent-italic` to large headings.                                                     |
| 3   | 11 existing `--cc-*` tokens still referenced in code were omitted from Section 3.3                                                                                                                                                | **Valid + actionable**                                                  | Added all 11 tokens (`--cc-font-mono`, `--cc-player-height`, `--cc-status-*`, `--cc-shadow-*`, `--cc-bg-hero-*`, `--cc-accent-wave*`) to Section 3.3.                                                                                                                                                    |
| 4   | Separate `playEpisode()` + `seekTo()` races `loadedmetadata`, `lastTimePersistMs = 0` overwrites saved time, near-end `completed` resets to `0`, and `silent.mp3` is `1.04s` long                                                 | **Valid + actionable**                                                  | Specified atomic `playerStore.playEpisodeAt()` + pending chapter seek in `PersistentPlayer.tsx`, direct `playerStore` import (no `window.__ccPlayerStore` race), Video-tab pause/switch behavior, and realistic unit + E2E chapter assertions.                                                           |
| 5   | Inline `MediaToggle` controls would leak active Episode #2 state into Episode #1's page and collide with strict `data-player-speed` / `data-player-play-toggle` locators                                                          | **Valid + actionable**                                                  | Scoped inline controls strictly to `activeEpisode?.slug === episode.slug`, used `data-inline-player-*` attributes, and kept audio-only card free of `data-media-toggle`.                                                                                                                                 |
| 6   | `syncExternalPlayButtons()` only updates `[data-play-label]`, not `aria-label`; `JSON.parse("{}")` passes syntax catch                                                                                                            | **Valid + actionable**                                                  | Required `<span class="sr-only" data-play-label>` (no conflicting static `aria-label`) on icon-only buttons and required object-shape validation in delegated click handler.                                                                                                                             |
| 7   | Missing strict-mode & exact-text E2E invariants (`[data-hero-play]`, `'Episódio #N'`, single `[data-theme-toggle]` / `[data-open-consent]`, exact i18n labels)                                                                    | **Valid + actionable**                                                  | Added every verified strict-mode count and exact-text assertion explicitly to Section 6.5.                                                                                                                                                                                                               |
| 8   | Dead `#subscribe` on `/privacidade/` & `/404`; `Header.astro` `keydown` leak; `ConsentBanner` `z-40` vs `Header` `z-40`; Archive search gating & Portuguese diacritic folding; `VALID_PLACEMENTS`; `overflow-x: clip` vs `hidden` | **Valid + actionable**                                                  | Pointed Header CTA to `/#subscribe`; required `window`-guarded `Escape` listener; layered `Header` (`z-30`) < `ConsentBanner` (`z-40`) < `PersistentPlayer` (`z-50`); gated archive toolbar on `episodes.length > 0` with NFD diacritic folding; locked `VALID_PLACEMENTS`; mandated `overflow-x: clip`. |
| 9   | `SITE.defaultCoverImage` & MDX `coverImage` wiring to `podcast-cover.png`, `guests[].avatarUrl` protocol safety, `parseDurationToSeconds` clock bounds, `.prettierignore` covering `docs/`                                        | **Valid + actionable** (`.prettierignore`: **Noise / already honored**) | Specified updating `SITE.defaultCoverImage` and `ep-001`/`ep-002` `coverImage` (retaining `.svg` for E2E fixture); added `safeMediaOrImageUrl` and strict `< 60` clock validation.                                                                                                                       |
