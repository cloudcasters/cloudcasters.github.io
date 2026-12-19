# Implementation Plan: Cloud Casters Website (`PLAN.md`)

> **Status:** Draft — Pending Human Review (Planning & Task Breakdown — Phase 2/3)  
> **Source Spec:** [SPEC.md](./SPEC.md)  
> **Source Intent:** [WEBSITE.md](./WEBSITE.md)

---

## 1. Overview

This plan breaks [SPEC.md](./SPEC.md) into **21 small, verifiable tasks** (all `S` or `M` scope, ≤ 5 files each) ordered by dependency and grouped into 6 phases with explicit human checkpoints. High-risk technical foundations—the safe `localStorage` layer, Astro View Transitions persistent audio playback (`transition:persist`), and Audio/YouTube mutual pause coordination—are scheduled early so architectural risks are proven before building out the full page set.

---

## 2. Architecture Decisions

- **Astro 5 Static + Preact Islands:** Use Astro static generation (`output: 'static'`) with `<ClientRouter />` View Transitions and Preact islands strictly for the 3 interactive components (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`), keeping all other UI zero-JS Astro components.
- **BeatX Light-First via CSS Tokens + Tailwind CSS v4:** Capture BeatX's light podcast aesthetic and dark variant using semantic `--cc-*` CSS custom properties (`src/styles/tokens.css`) toggled via `<html data-theme="light|dark">` from an inline pre-paint script (zero FOUC, zero Bootstrap/jQuery/Slick).
- **Isolated Client Boundaries:** All browser persistence flows exclusively through `src/lib/storage.ts` (`cc-theme`, `cc-consent`, `cc-player-state`); all GA4 telemetry flows exclusively through `src/lib/analytics.ts` (Google Consent Mode v2 default-denied + declarative `[data-track-*]` outbound click delegation for static Astro links).
- **i18n Ready from Task 4:** Launch strictly in `pt-BR` at root (`/`) with typed `src/i18n/pt-br.ts` and key-matched `src/i18n/en.ts` stub, locale-namespaced content collections (`src/content/episodes/pt-br/`), and `showSwitcher = false` until English content is ready.
- **Deterministic CI Testing:** Playwright E2E tests run against the production static build (`astro preview`) using a tiny local silent audio fixture (`e2e/fixtures/silent.mp3`) and a deterministic YouTube IFrame API stub route so CI never flakes on third-party network availability.

---

## 3. Dependency Graph

```text
Task 1 (Astro + TS + Preact + Tailwind scaffold)
  │
  ├──► Task 2 (Vitest + Playwright + fixtures)
  │      │
  │      ├──► Task 3 (Safe localStorage layer: cc-theme / cc-consent / cc-player-state)
  │      │      │
  │      │      ├──► Task 8 (playerStore: resume, 10s reset, 200-LRU, pause bus)
  │      │      │      │
  │      │      │      ├──► Task 9 (PersistentPlayer + transition:persist) [depends: 6, 8]
  │      │      │      └──► Task 10 (MediaToggle + YouTube IFrame API)      [depends: 4, 8]
  │      │      │
  │      │      └──► Task 15 (GA4 analytics wrapper + Consent Mode v2)      [depends: 3, 6]
  │      │             │
  │      │             ├──► Task 16 (ConsentBanner + /privacidade/ controls)[depends: 14, 15]
  │      │             └──► Task 17 (Wire custom telemetry events)          [depends: 9, 10, 11, 13, 15]
  │      │
  │      └──► Task 4 (i18n dictionaries pt-BR/en + utils)
  │             │
  │             ├──► Task 5 (BeatX Light/Dark tokens + site.ts data)
  │             │      │
  │             │      └──► Task 6 (BaseLayout + Header + Footer + ThemeToggle) [depends: 3, 4, 5]
  │             │
  │             └──► Task 7 (Episodes Content Collection Zod schema + samples)
  │                    │
  │                    ├──► Task 11 (SubscribeBar + EpisodeCard + Home /)          [depends: 6, 7, 9]
  │                    ├──► Task 12 (Episodes Archive /episodios/ + filtering)     [depends: 7, 11]
  │                    ├──► Task 13 (Episode Detail /episodios/[slug]/ + MDX)      [depends: 7, 10, 11]
  │                    ├──► Task 14 (About /sobre/, Privacy /privacidade/, /404)   [depends: 6, 11]
  │                    └──► Task 18 (Idempotent RSS/YouTube import script)         [depends: 7]
  │
  └──► Polish & Ship (after core screens + LGPD + analytics):
         ├──► Task 19 (SEO: PodcastSeries/Episode JSON-LD, OG, RSS link, robots)  [depends: 13, 14]
         ├──► Task 20 (WCAG AA axe-core + Light/Dark + keyboard E2E suite)        [depends: 16, 17, 19]
         └──► Task 21 (GitHub Actions CI, GitHub Pages deploy & RSS sync PR)      [depends: 18, 20]
```

---

## 4. Standing Definition of Done (Applies to Every Task)

Every task must satisfy **both** its task-specific Acceptance Criteria and this standing bar before being checked off:

- [ ] `npm run check` (`astro check && tsc --noEmit`) passes with zero errors
- [ ] `npm run lint` and `npm run format:check` pass with zero errors
- [ ] All unit tests (`npm run test:unit`) pass with zero skipped/deleted tests
- [ ] Changes stay within the task's scope and honor `SPEC.md` Section 9 Boundaries (Always / Ask First / Never) and Section 10 Non-Goals
- [ ] All user-facing UI strings resolve via `src/i18n/` (no hardcoded Portuguese strings in shared components)
- [ ] Both Light (default) and Dark modes remain legible and visually intact for any UI change

---

## 5. Ordered Task Breakdown

### Phase 1: Project Foundation & Storage Contract

#### Task 1: Bootstrap Astro 5, TypeScript, Preact, and Tailwind CSS v4 project
**Description:** Initialize the repository with Astro 5 (`output: 'static'`), strict TypeScript, Preact (`@astrojs/preact`), MDX (`@astrojs/mdx`), Sitemap (`@astrojs/sitemap`), Tailwind CSS v4, ESLint, and Prettier, wiring all `package.json` scripts defined in `SPEC.md` Section 3 and configuring Astro's `i18n` (`pt-br` default, `en` ready, `prefixDefaultLocale: false`).

**Acceptance criteria:**
- [ ] `astro.config.mjs` sets `site: 'https://cloudcasters.github.io'`, `output: 'static'`, Preact, MDX, Sitemap, Tailwind CSS v4, and `i18n` (`defaultLocale: 'pt-br'`, `locales: ['pt-br', 'en']`, `prefixDefaultLocale: false`).
- [ ] `tsconfig.json` extends Astro's strict preset with `"strict": true`.
- [ ] All commands from `SPEC.md` Section 3 (`dev`, `build`, `preview`, `check`, `lint`, `lint:fix`, `format:check`, `test:unit`, `test:unit:coverage`, `test:e2e`, `test:all`, `import:episodes`, `import:episodes:dry`) are defined in `package.json`.

**Verification:**
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: `npm run dev` starts cleanly on `http://localhost:4321` with zero console errors.

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `astro.config.mjs`
- `tsconfig.json`
- `eslint.config.js`
- `.prettierrc`

**Estimated scope:** Medium (5 files)

---

#### Task 2: Configure Vitest, Playwright, and deterministic E2E audio fixture
**Description:** Set up Vitest (`jsdom` + V8 coverage) for unit/script testing and Playwright (Desktop Chromium + Mobile viewport + `@axe-core/playwright`) running against `astro preview`, plus a tiny (< 5KB) silent MP3 fixture for deterministic offline playback tests.

**Acceptance criteria:**
- [ ] `npm run test:unit` runs Vitest with `jsdom` and executes a passing smoke test.
- [ ] `npm run test:e2e` launches Playwright against the built static preview (`dist/`) and passes a smoke test on desktop and mobile viewports.
- [ ] `e2e/fixtures/silent.mp3` exists, is valid HTML5 audio, and is strictly < 5KB.

**Verification:**
- [ ] Tests pass: `npm run test:unit && npm run build && npm run test:e2e`
- [ ] Manual check: Verify `ls -lh e2e/fixtures/silent.mp3` is < 5KB and Playwright report generates cleanly.

**Dependencies:** Task 1

**Files likely touched:**
- `vitest.config.ts`
- `playwright.config.ts`
- `e2e/fixtures/silent.mp3`
- `tests/unit/smoke.test.ts`
- `e2e/smoke.spec.ts`

**Estimated scope:** Medium (5 files)

---

#### Task 3: Implement safe `localStorage` access layer (`cc-theme`, `cc-consent`, `cc-player-state`)
**Description:** Build `src/lib/storage.ts` implementing the complete `localStorage` data model from `SPEC.md` Section 4: typed getters/setters, schema validation & sanitization, version mismatch reset, `SecurityError`/`QuotaExceededError`/corrupt-JSON protection with in-memory fallback, and cross-tab `storage` event subscription helpers for `cc-theme` and `cc-consent`.

**Acceptance criteria:**
- [ ] Reading/writing `cc-theme`, `cc-consent`, and `cc-player-state` validates and clamps all fields (`volume` in `[0,1]`, `playbackRate` in `[1, 1.25, 1.5, 2]`, finite non-negative timestamps, `version === 1`).
- [ ] Simulated `SecurityError` (private browsing), `QuotaExceededError`, malformed JSON, and mismatched schema versions never throw and fall back gracefully to safe defaults / in-memory state.
- [ ] Unit tests achieve ≥ 95% branch coverage on `src/lib/storage.ts`.

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/storage.test.ts --coverage`
- [ ] Build succeeds: `npm run check && npm run lint`
- [ ] Manual check: Inspect exported TypeScript types against `SPEC.md` Section 4.1 for exact field/key parity.

**Dependencies:** Task 2

**Files likely touched:**
- `src/lib/storage.ts`
- `tests/unit/storage.test.ts`

**Estimated scope:** Small (2 files)

---

### Checkpoint 1: Foundation & Storage Contract (After Tasks 1–3)
- [ ] `npm run check && npm run lint && npm run test:unit && npm run build && npm run test:e2e` all pass
- [ ] Storage schema, error fallbacks, and test harness verified before building UI/content layers
- [ ] Review with human before proceeding to Phase 2

---

### Phase 2: i18n, BeatX Design Tokens, Base Shell & Content Schema

#### Task 4: Implement i18n dictionaries (`pt-BR` active, `en` scaffold) and locale helpers
**Description:** Create the typed localization layer supporting Brazilian Portuguese (`pt-BR`) at launch and English (`en`) in the future, including `showSwitcher = false`, `t(locale, key)`, localized route builders (`getEpisodePath`, `getPagePath`), and `Intl.DateTimeFormat` date formatting.

**Acceptance criteria:**
- [ ] `src/i18n/en.ts` is strictly typed against `typeof ptBr` so missing or mismatched keys fail `npm run check`.
- [ ] `getPagePath('pt-br', 'episodes')` resolves to `/episodios/` and `getPagePath('en', 'episodes')` resolves to `/en/episodes/`.
- [ ] `i18nConfig.showSwitcher` defaults to `false` for v1 launch.

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/i18n.test.ts`
- [ ] Build succeeds: `npm run check`
- [ ] Manual check: Verify all planned UI labels (nav, player controls, Audio/Video toggle, LGPD banner, empty/error states) exist in `pt-br.ts`.

**Dependencies:** Task 2

**Files likely touched:**
- `src/i18n/config.ts`
- `src/i18n/pt-br.ts`
- `src/i18n/en.ts`
- `src/i18n/utils.ts`
- `tests/unit/i18n.test.ts`

**Estimated scope:** Medium (5 files)

---

#### Task 5: Define BeatX-inspired Light-first and Dark design tokens and site data config
**Description:** Author semantic `--cc-*` CSS custom properties in `src/styles/tokens.css` (Light mode default modeled on BeatX's light podcast layout + Dark mode under `[data-theme="dark"]`), base typography/MDX prose styles in `src/styles/global.css`, and centralized show/host/platform metadata in `src/data/site.ts`.

**Acceptance criteria:**
- [ ] `:root` defines complete BeatX-inspired Light theme tokens (surfaces, text, muted text, borders, primary accent, waveform accent, player bar elevation) and `[data-theme="dark"]` defines matching Dark tokens with ≥ 4.5:1 text contrast.
- [ ] `src/styles/global.css` styles headings, focus-visible rings, responsive containers, and MDX show-notes prose without any Bootstrap/jQuery/Slick dependency.
- [ ] `src/data/site.ts` centralizes show title, tagline, RSS URL placeholder, YouTube channel placeholder, subscribe platform links, and host profile data.

**Verification:**
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Verify token contrast ratios for primary/secondary text on Light and Dark surfaces.

**Dependencies:** Task 1

**Files likely touched:**
- `src/styles/tokens.css`
- `src/styles/global.css`
- `src/data/site.ts`

**Estimated scope:** Small (3 files)

---

#### Task 6: Build `BaseLayout`, `Header`, `Footer`, and no-FOUC `ThemeToggle`
**Description:** Create the shared page shell (`BaseLayout.astro`) with Astro `<ClientRouter />` View Transitions, an inline pre-paint theme script reading `cc-theme` (defaulting to `'light'`), BeatX-inspired responsive `Header.astro` (with accessible mobile drawer and `aria-current="page"`), `ThemeToggle.astro` (synced with `cc-theme` and cross-tab `storage` events), and `Footer.astro` (with a "Gerenciar cookies" trigger).

**Acceptance criteria:**
- [ ] `<html lang="pt-BR">` and `data-theme="light" | "dark"` are set synchronously before first paint (zero flash on reload in Dark mode).
- [ ] `ThemeToggle` toggles between Light and Dark modes, updates `cc-theme` via `src/lib/storage.ts`, and updates accessible `aria-label`/`aria-pressed` state.
- [ ] Mobile navigation menu opens/closes cleanly via click and `Escape`, and all nav links use `src/i18n/` strings (locale switcher stays hidden while `showSwitcher === false`).

**Verification:**
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Run `npm run dev`, toggle Dark mode, hard-reload, and confirm zero white flash and working mobile menu at 375px width.

**Dependencies:** Task 3, Task 4, Task 5

**Files likely touched:**
- `src/layouts/BaseLayout.astro`
- `src/components/Header.astro`
- `src/components/Footer.astro`
- `src/components/ThemeToggle.astro`
- `public/favicon.svg`

**Estimated scope:** Medium (5 files)

---

#### Task 7: Define `episodes` Content Collection Zod schema and seed sample `pt-BR` episodes
**Description:** Configure `src/content/config.ts` with the strict Zod schema from `SPEC.md` (`WEBSITE.md` Section 6.1) and add 3 realistic sample `.mdx` episodes in `src/content/episodes/pt-br/` covering every UI permutation (audio+video+resources, audio-only without `youtubeId`, and a `draft: true` episode excluded from production).

**Acceptance criteria:**
- [ ] `src/content/config.ts` validates all episode frontmatter fields (`title`, `episodeNumber`, `season`, `pubDate`, `duration`, `durationSeconds`, `summary`, `coverImage`, `audioUrl`, `youtubeId`, `tags`, `platformLinks`, `resources`, `locale`, `translationKey`, `draft`).
- [ ] Sample episodes cover audio+video+resources, audio-only (no `youtubeId`), and `draft: true` (filtered out of public listings).
- [ ] Unit tests validate both valid episode frontmatter and rejection of malformed frontmatter (e.g., invalid `audioUrl` or missing `episodeNumber`).

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/content-schema.test.ts`
- [ ] Build succeeds: `npm run check && npm run build`
- [ ] Manual check: Verify `astro build` compiles all sample MDX files with zero schema warnings.

**Dependencies:** Task 1, Task 4

**Files likely touched:**
- `src/content/config.ts`
- `src/content/episodes/pt-br/ep-001-bem-vindo-ao-cloud-casters.mdx`
- `src/content/episodes/pt-br/ep-002-arquitetura-cloud-native.mdx`
- `src/content/episodes/pt-br/ep-003-rascunho-observabilidade.mdx`
- `tests/unit/content-schema.test.ts`

**Estimated scope:** Medium (5 files)

---

### Checkpoint 2: Shell, Theme, i18n & Content Schema (After Tasks 4–7)
- [ ] `npm run check && npm run lint && npm run test:unit && npm run build` all pass
- [ ] Light-first + Dark toggle verified with zero FOUC on reload
- [ ] i18n key parity (`pt-br.ts` ↔ `en.ts`) and Zod episode collection schema verified
- [ ] Review with human before proceeding to Phase 3

---

### Phase 3: Persistent Audio Player & Audio/Video Coordination (High-Risk Core)

#### Task 8: Implement reactive `playerStore` with resume, completion reset, and 200-entry LRU
**Description:** Create `src/lib/playerStore.ts` managing global playback state, backed by `src/lib/storage.ts`: loading/switching episodes, 5-second throttled timestamp persistence, immediate save on pause/seek/ratechange/ended/pagehide, 10-second completion reset, 200-entry LRU pruning by `updatedAt`, quartile milestone tracking (`25/50/75/100` once per episode session), and a lightweight pub/sub event bus for mutual Audio/Video pause coordination.

**Acceptance criteria:**
- [ ] Playing an episode with `completed: true` starts at `0s`; playing an in-progress episode resumes at the saved timestamp clamped safely below `durationSec - 2`.
- [ ] Inserting a 201st episode position evicts the entry with the oldest `updatedAt` timestamp, keeping `Object.keys(positions).length <= 200`.
- [ ] Emitting a `video-started` signal pauses audio playback; emitting `audio-started` signals any mounted video player to pause.

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/playerStore.test.ts --coverage` (≥ 90% branch coverage)
- [ ] Build succeeds: `npm run check`
- [ ] Manual check: Review store API surface to confirm both `PersistentPlayer` and `MediaToggle` consume clean typed methods.

**Dependencies:** Task 3

**Files likely touched:**
- `src/lib/playerStore.ts`
- `tests/unit/playerStore.test.ts`

**Estimated scope:** Small (2 files)

---

#### Task 9: Build `PersistentPlayer` Preact island mounted with `transition:persist`
**Description:** Implement the BeatX-inspired docked global audio player (`src/components/PersistentPlayer.tsx`) and mount it in `BaseLayout.astro` with `transition:persist="cc-audio-player"` so the HTML5 `<audio>` element stays alive across Astro View Transitions. Include all controls (`Play/Pause`, timeline scrubber, `-15s`/`+15s`, speed `1x/1.25x/1.5x/2x`, volume/mute, minimize/restore), buffering state (`aria-busy`), and inline `pt-BR` audio error state with Retry and platform fallback links.

**Acceptance criteria:**
- [ ] Hidden with zero visual footprint when `activeEpisode === null`; when active, adds safe bottom spacing so page footers are never obscured.
- [ ] Starting audio and navigating across Astro routes keeps the same `<audio>` instance playing uninterrupted without restarting from `0`.
- [ ] Reloading the page restores `activeEpisode`, `playbackRate`, `volume`, and resume position from `cc-player-state`; broken `audioUrl` shows inline `pt-BR` error message with working Retry button.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/player-persistence.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Play fixture audio, navigate between pages, change speed to `1.5x`, reload, and confirm state restoration in both Light and Dark modes.

**Dependencies:** Task 6, Task 8

**Files likely touched:**
- `src/components/PersistentPlayer.tsx`
- `src/layouts/BaseLayout.astro`
- `e2e/player-persistence.spec.ts`

**Estimated scope:** Medium (3 files)

---

#### Task 10: Build `MediaToggle` Preact island for Audio / YouTube Video switching
**Description:** Implement `src/components/MediaToggle.tsx` for Episode Detail pages: segmented `Ouvir (Áudio)` / `Assistir (Vídeo)` toggle, privacy-enhanced YouTube embed (`youtube-nocookie.com`) wired to the YouTube IFrame Player API for watch start/quartile milestone callbacks and mutual pause coordination with `playerStore`, plus a clean fallback link to YouTube if the embed script is blocked.

**Acceptance criteria:**
- [ ] Defaults to Audio mode (`Ouvir (Áudio)`) synced to `PersistentPlayer`; clicking `Assistir (Vídeo)` loads the responsive 16:9 YouTube embed.
- [ ] Starting YouTube video pauses `PersistentPlayer` within 200ms; starting `PersistentPlayer` pauses YouTube playback within 200ms.
- [ ] If the YouTube IFrame script fails or is blocked, renders a clear `pt-BR` fallback link directly to `https://www.youtube.com/watch?v=<youtubeId>`.

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/mediaToggle.test.ts && npm run build && npx playwright test e2e/media-toggle.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint`
- [ ] Manual check: Verify keyboard navigation (`Tab`, `Enter`/`Space`, arrow keys) on the Audio/Video segmented control.

**Dependencies:** Task 4, Task 8, Task 9

**Files likely touched:**
- `src/components/MediaToggle.tsx`
- `tests/unit/mediaToggle.test.ts`
- `e2e/media-toggle.spec.ts`

**Estimated scope:** Medium (3 files)

---

### Checkpoint 3: High-Risk Media Core (After Tasks 8–10)
- [ ] All unit tests and Playwright E2E tests for `PersistentPlayer` and `MediaToggle` pass
- [ ] Uninterrupted playback across Astro View Transitions and Audio/Video mutual pause verified in real browser
- [ ] Review with human before building out all 6 screens

---

### Phase 4: Core Screens (Vertical User-Facing Slices)

#### Task 11: Build `SubscribeBar`, `EpisodeCard`, and Home page (`/`)
**Description:** Build the BeatX-inspired Home page (`src/pages/index.astro`) along with reusable `SubscribeBar.astro` (with declarative `data-track-subscribe` attributes) and `EpisodeCard.astro` (cover art, metadata, excerpt, quick-play button synced live with `playerStore` playing indicator). Support populated, single-episode launch, and zero-episode empty states cleanly.

**Acceptance criteria:**
- [ ] Hero showcases the latest non-draft `pt-BR` episode with a primary quick-play button that starts playback in `PersistentPlayer` immediately, plus the `SubscribeBar`.
- [ ] Recent episodes grid renders up to 6 subsequent episodes, highlights the currently playing episode live, and hides gracefully in the single-episode state (and displays the friendly `pt-BR` coming-soon state when 0 episodes exist).
- [ ] Draft episodes (`draft: true`) never appear on `/`.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/home.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Inspect `/` in desktop (1440px) and mobile (375px) viewports in both Light and Dark modes against BeatX visual hierarchy.

**Dependencies:** Task 6, Task 7, Task 9

**Files likely touched:**
- `src/components/SubscribeBar.astro`
- `src/components/EpisodeCard.astro`
- `src/pages/index.astro`
- `e2e/home.spec.ts`

**Estimated scope:** Medium (4 files)

---

#### Task 12: Build Episodes Archive page (`/episodios/`) with tag and season filtering
**Description:** Build `src/pages/episodios/index.astro` rendering all non-draft `pt-BR` episodes in reverse-chronological order using `EpisodeCard.astro`, with progressive-enhancement tag/season filter chips, a filtered-empty state with a **"Limpar filtros"** reset button, and a zero-episode fallback state.

**Acceptance criteria:**
- [ ] Displays all non-draft episodes sorted newest-first; all episodes remain visible and playable even before client JS executes.
- [ ] Selecting a tag or season chip filters the visible episode cards accurately; when 0 cards match, renders the empty filter message with a working **"Limpar filtros"** button.
- [ ] Currently playing episode card reflects live playing/paused state from `playerStore`.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/episodes-archive.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Test filtering, clearing filters, and starting playback directly from an archive card.

**Dependencies:** Task 7, Task 11

**Files likely touched:**
- `src/pages/episodios/index.astro`
- `e2e/episodes-archive.spec.ts`

**Estimated scope:** Small (2 files)

---

#### Task 13: Build Episode Detail page (`/episodios/[slug]/`) with MDX show notes and resources
**Description:** Build `src/pages/episodios/[slug].astro` generating static pages for all non-draft `pt-BR` episodes with cover artwork, metadata, conditional `MediaToggle` (shown only when `youtubeId` exists; direct Audio hero otherwise), styled MDX show notes, conditional **"Links e Recursos"** section (with `data-track-resource` attributes), and previous/next episode navigation.

**Acceptance criteria:**
- [ ] Episodes with `youtubeId` render `MediaToggle` (Audio/Video toggle); audio-only episodes omit the toggle cleanly and render the Audio player trigger directly.
- [ ] MDX show notes render headings, lists, links, and code blocks cleanly in both Light and Dark themes; "Links e Recursos" renders only when `resources` is non-empty.
- [ ] Previous/Next episode links connect chronologically and omit Previous on episode #1 and Next on the latest episode.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/episode-detail.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Visit both an audio+video episode and an audio-only episode to verify conditional UI and MDX prose readability.

**Dependencies:** Task 7, Task 10, Task 11

**Files likely touched:**
- `src/pages/episodios/[slug].astro`
- `e2e/episode-detail.spec.ts`

**Estimated scope:** Small (2 files)

---

#### Task 14: Build About (`/sobre/`), Privacy (`/privacidade/`), and 404 (`/404`) pages
**Description:** Build the remaining lean core pages: `/sobre/` (show mission, host card(s) with avatar or monogram fallback, social links, `SubscribeBar`), `/privacidade/` (clear `pt-BR` LGPD notice explaining GA4 cookies and on-device `localStorage` keys, plus a mount slot for interactive cookie consent controls), and `/404` (branded recovery page linking back to `/` and `/episodios/`).

**Acceptance criteria:**
- [ ] `/sobre/` renders show mission, host bio(s) with graceful monogram fallback when no avatar image is configured, social links, and subscribe platforms.
- [ ] `/privacidade/` accurately documents GA4 analytics cookies and local-only `cc-theme`, `cc-consent`, and `cc-player-state` keys in `pt-BR`.
- [ ] Navigating to an unknown route serves the branded `/404` page with working links to `/` and `/episodios/`.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/static-pages.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Verify all 3 pages render cleanly in both Light and Dark modes on desktop and mobile.

**Dependencies:** Task 6, Task 11

**Files likely touched:**
- `src/pages/sobre.astro`
- `src/pages/privacidade.astro`
- `src/pages/404.astro`
- `e2e/static-pages.spec.ts`

**Estimated scope:** Medium (4 files)

---

### Checkpoint 4: All Core Screens Complete (After Tasks 11–14)
- [ ] All 6 core routes (`/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`) build and pass Playwright E2E checks
- [ ] Responsive layout and Light/Dark visual polish reviewed across desktop and mobile
- [ ] Review with human before proceeding to Phase 5 (Analytics, LGPD & RSS Import)

---

### Phase 5: Analytics, LGPD Consent & RSS/YouTube Publishing Workflow

#### Task 15: Implement typed GA4 analytics wrapper and Google Consent Mode v2 bootstrap
**Description:** Build `src/lib/analytics.ts` with the discriminated-union `AnalyticsEvent` type, `trackEvent()`, `setAnalyticsConsent()`, and View Transitions `astro:page-load` pageview tracking without double-counting, and add the default-denied Google Consent Mode v2 (`analytics_storage: 'denied'`) GA4 loader snippet to `BaseLayout.astro` gated on `PUBLIC_GA4_MEASUREMENT_ID`.

**Acceptance criteria:**
- [ ] On initial load with no stored `cc-consent`, Consent Mode v2 initializes `analytics_storage`, `ad_storage`, `ad_user_data`, and `ad_personalization` to `'denied'`.
- [ ] `trackEvent()` safely no-ops without throwing when `PUBLIC_GA4_MEASUREMENT_ID` is unset or `window.gtag` is blocked by an ad blocker.
- [ ] Astro View Transitions navigation fires exactly one pageview per route change (no duplicate initial pageview).

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/analytics.test.ts --coverage` (≥ 90% branch coverage)
- [ ] Build succeeds: `npm run check && npm run lint && npm run build`
- [ ] Manual check: Inspect rendered HTML in `dist/index.html` to verify Consent Mode v2 default-denied executes before the GA4 script tag.

**Dependencies:** Task 3, Task 6

**Files likely touched:**
- `src/lib/analytics.ts`
- `src/layouts/BaseLayout.astro`
- `tests/unit/analytics.test.ts`

**Estimated scope:** Small (3 files)

---

#### Task 16: Build `ConsentBanner` island and `/privacidade/` LGPD consent controls
**Description:** Create `src/components/ConsentBanner.tsx` (mounted in `BaseLayout.astro` and positioned cleanly above `PersistentPlayer` when active) allowing visitors to Accept or Reject GA4 analytics cookies under LGPD, persisting to `cc-consent`, syncing across tabs, and re-opening cleanly via the Footer **"Gerenciar cookies"** button and the interactive panel on `/privacidade/`.

**Acceptance criteria:**
- [ ] Fresh session shows the `pt-BR` LGPD banner and keeps `analytics_storage: 'denied'` until the visitor explicitly clicks **Aceitar**.
- [ ] Clicking **Aceitar** or **Recusar** persists `cc-consent` (`version: 1`), updates GA4 Consent Mode v2 immediately, and hides the banner on subsequent reloads.
- [ ] Clicking **"Gerenciar cookies"** in the footer or visiting `/privacidade/` displays current consent status (`Ativado`/`Desativado`/`Não definido`) and lets the user toggle/revoke consent immediately.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/lgpd-consent.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint`
- [ ] Manual check: Verify the banner never overlaps or hides `PersistentPlayer` controls on 375px mobile screens.

**Dependencies:** Task 14, Task 15

**Files likely touched:**
- `src/components/ConsentBanner.tsx`
- `src/layouts/BaseLayout.astro`
- `src/pages/privacidade.astro`
- `e2e/lgpd-consent.spec.ts`

**Estimated scope:** Medium (4 files)

---

#### Task 17: Wire custom GA4 telemetry events across player, video, outbound links, and theme toggle
**Description:** Connect all 10 custom events from `SPEC.md` (`audio_play`, `audio_pause`, `audio_progress`, `audio_speed_change`, `media_mode_toggle`, `video_watch_start`, `video_watch_progress`, `subscribe_click`, `resource_click`, `theme_toggle`) via `src/lib/analytics.ts`, using declarative `[data-track-subscribe]` / `[data-track-resource]` click delegation for static Astro links and direct calls from `playerStore`, `MediaToggle`, and `ThemeToggle`.

**Acceptance criteria:**
- [ ] Every audio, video, subscribe, resource, and theme interaction invokes `trackEvent()` with the exact event name and parameter keys defined in `SPEC.md` Section 7.
- [ ] `audio_progress` and `video_watch_progress` fire each milestone (`25`, `50`, `75`, `100`) at most once per episode playback session.
- [ ] Playwright E2E verifies recorded `gtag('event', ...)` calls across audio play/progress, video toggle/watch, subscribe click, resource click, and theme toggle.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/analytics-events.spec.ts`
- [ ] Build succeeds: `npm run check && npm run lint && npm run test:unit`
- [ ] Manual check: Inspect captured `dataLayer` payloads in browser DevTools to confirm zero PII is ever transmitted.

**Dependencies:** Task 9, Task 10, Task 11, Task 13, Task 15

**Files likely touched:**
- `src/lib/analytics.ts`
- `src/lib/playerStore.ts`
- `src/components/MediaToggle.tsx`
- `src/components/ThemeToggle.astro`
- `e2e/analytics-events.spec.ts`

**Estimated scope:** Medium (5 files)

---

#### Task 18: Build idempotent RSS and YouTube episode import script (`scripts/import-episodes.ts`)
**Description:** Implement `scripts/import-episodes.ts` (using `fast-xml-parser` and `tsx`) to fetch the configured podcast RSS feed and optional YouTube channel Atom/RSS feed, map metadata into valid Zod-compliant `.mdx` episode files in `src/content/episodes/pt-br/`, support `--dry-run`, and strictly skip any existing episode files without overwriting hand-edited show notes.

**Acceptance criteria:**
- [ ] Running against fixture RSS + YouTube XML generates valid `.mdx` files matching `src/content/config.ts` Zod schema with clean kebab-case slugs.
- [ ] Running the script twice is strictly idempotent (second run reports 0 files created and leaves existing files byte-for-byte untouched).
- [ ] `--dry-run` prints planned files without writing to disk; unit tests cover ≥ 90% of parser/writer branches.

**Verification:**
- [ ] Tests pass: `npx vitest run tests/scripts/import-episodes.test.ts --coverage`
- [ ] Build succeeds: `npm run check && npm run lint`
- [ ] Manual check: Run `npm run import:episodes:dry` against fixture input and inspect generated MDX frontmatter.

**Dependencies:** Task 7

**Files likely touched:**
- `scripts/import-episodes.ts`
- `tests/scripts/import-episodes.test.ts`
- `tests/scripts/fixtures/sample-rss.xml`
- `tests/scripts/fixtures/sample-yt.xml`

**Estimated scope:** Medium (4 files)

---

### Checkpoint 5: Analytics, LGPD & Publishing Helper (After Tasks 15–18)
- [ ] `npm run test:unit:coverage` confirms ≥ 90% coverage across `src/lib/` and `scripts/import-episodes.ts`
- [ ] Playwright confirms LGPD default-denied consent, consent toggle/revocation, and all 10 custom GA4 events
- [ ] Idempotent RSS/YouTube import helper verified against fixtures
- [ ] Review with human before proceeding to Phase 6 (SEO, A11y & CI/CD)

---

### Phase 6: SEO, Accessibility Gate & GitHub Pages CI/CD

#### Task 19: Add Podcast JSON-LD structured data, OpenGraph/Twitter meta, RSS alternate link, and `robots.txt`
**Description:** Build `src/components/SeoHead.astro` integrated into `BaseLayout.astro` emitting canonical URLs, localized OpenGraph (`og:locale="pt_BR"`) & Twitter cards, `<link rel="alternate" type="application/rss+xml">`, conditional `hreflang` alternates, and Schema.org `PodcastSeries` (site-wide) + `PodcastEpisode` (episode detail) JSON-LD, plus `public/robots.txt`.

**Acceptance criteria:**
- [ ] Every page emits valid `<title>`, `<meta name="description">`, canonical URL, OpenGraph tags, and external RSS `<link rel="alternate" type="application/rss+xml">`.
- [ ] Episode Detail pages emit valid Schema.org `PodcastEpisode` JSON-LD (including `associatedMedia` audio URL, `datePublished`, `timeRequired`, and `partOfSeries`).
- [ ] `dist/sitemap-index.xml` and `dist/robots.txt` are generated cleanly on `npm run build`.

**Verification:**
- [ ] Tests pass: `npx vitest run tests/unit/seo.test.ts && npm run build`
- [ ] Manual check: Inspect rendered JSON-LD in `dist/episodios/<sample>/index.html` and verify valid JSON + Schema.org fields.

**Dependencies:** Task 13, Task 14

**Files likely touched:**
- `src/components/SeoHead.astro`
- `src/layouts/BaseLayout.astro`
- `public/robots.txt`
- `tests/unit/seo.test.ts`

**Estimated scope:** Medium (4 files)

---

#### Task 20: Add automated WCAG AA accessibility and Light/Dark no-FOUC Playwright suite
**Description:** Add `e2e/a11y.spec.ts` (using `@axe-core/playwright`) and `e2e/theme.spec.ts` verifying zero critical/serious WCAG 2.1 AA violations across all 6 core routes in **both Light and Dark modes**, keyboard-only operability of the persistent player, `MediaToggle`, mobile menu, and `ConsentBanner`, plus Light-first default and zero-FOUC Dark persistence.

**Acceptance criteria:**
- [ ] `@axe-core/playwright` reports 0 critical and 0 serious accessibility violations on `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, and `/404` in both Light and Dark themes.
- [ ] Keyboard-only E2E journey can play/pause/skip in `PersistentPlayer`, toggle Audio/Video, and accept/reject LGPD cookies without a mouse.
- [ ] `e2e/theme.spec.ts` verifies Light-first default, Dark toggle persistence across reload, and cross-tab theme sync.

**Verification:**
- [ ] Tests pass: `npm run build && npx playwright test e2e/a11y.spec.ts e2e/theme.spec.ts`
- [ ] Build succeeds: `npm run test:all`
- [ ] Manual check: Run Lighthouse against `astro preview` on desktop & mobile and confirm Performance, Accessibility, Best Practices, and SEO ≥ 95 (LCP < 2.5s, CLS < 0.1).

**Dependencies:** Task 16, Task 17, Task 19

**Files likely touched:**
- `e2e/a11y.spec.ts`
- `e2e/theme.spec.ts`

**Estimated scope:** Small (2 files)

---

#### Task 21: Configure GitHub Actions CI, GitHub Pages deployment, and optional RSS sync PR workflow
**Description:** Create `.github/workflows/ci.yml` (PR quality gate running check, lint, unit tests, build, and Playwright E2E), `.github/workflows/deploy.yml` (official Astro GitHub Pages deployment on push to `main` passing `PUBLIC_GA4_MEASUREMENT_ID` from repository variables), and `.github/workflows/sync-episodes.yml` (manual `workflow_dispatch` + optional scheduled RSS check opening a non-destructive PR).

**Acceptance criteria:**
- [ ] `ci.yml` runs `npm ci`, `npm run check`, `npm run lint`, `npm run test:unit`, `npm run build`, and `npm run test:e2e` on every pull request and push to `main`.
- [ ] `deploy.yml` builds static Astro output with `PUBLIC_GA4_MEASUREMENT_ID` and deploys cleanly to GitHub Pages (`actions/deploy-pages@v4`) with minimal required permissions.
- [ ] `sync-episodes.yml` runs `npm run import:episodes` and opens a PR only if new episode `.mdx` files were scaffolded (never pushes directly to `main`).

**Verification:**
- [ ] Build succeeds: `npm run test:all`
- [ ] Manual check: Validate workflow YAML syntax and confirm zero secrets are hardcoded (only `${{ vars.PUBLIC_GA4_MEASUREMENT_ID }}` / `${{ secrets.GITHUB_TOKEN }}`).

**Dependencies:** Task 18, Task 20

**Files likely touched:**
- `.github/workflows/ci.yml`
- `.github/workflows/deploy.yml`
- `.github/workflows/sync-episodes.yml`

**Estimated scope:** Small (3 files)

---

### Final Checkpoint: Ship-Readiness Gate (After Tasks 19–21)
- [ ] `npm run test:all` passes end-to-end with zero errors or skipped tests
- [ ] Lighthouse scores ≥ 95 across Performance, Accessibility, Best Practices, and SEO (LCP < 2.5s, CLS < 0.1)
- [ ] All Section 1.3 Success Criteria from `SPEC.md` verified; zero Section 10 Non-Goals introduced
- [ ] Human review & approval before merging to `main` and connecting live RSS / YouTube / GA4 / brand assets

---

## 6. Parallelization Opportunities

Once foundational contracts are merged, several branches can execute in parallel without merge conflicts:

- **After Task 2:** Task 3 (`storage.ts`), Task 4 (`i18n`), and Task 5 (`tokens.css` + `site.ts`) can run in parallel.
- **After Task 7:** Task 18 (`scripts/import-episodes.ts`) is completely independent of the UI screens (Tasks 11–14) and can run in parallel.
- **After Task 11:** Task 12 (`/episodios/`), Task 13 (`/episodios/[slug]/`, once Task 10 lands), and Task 14 (`/sobre/`, `/privacidade/`, `/404`) can run in parallel.
- **Must stay sequential:** `Task 1 → Task 2 → Task 3 → Task 8 → Task 9 → Task 10` (the test/storage/player dependency spine) and `Task 15 → Task 16/17` (analytics contract before banner & event wiring).

---

## 7. Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| **Audio interrupts across Astro View Transitions** | High | Prove `<ClientRouter />` + `transition:persist` early in Task 9 with an automated Playwright test verifying the same `<audio>` instance stays playing across route transitions. |
| **YouTube IFrame API blocked by privacy extensions or missing in CI** | Medium | Load `youtube-nocookie.com` lazily on Video mode switch, provide a direct YouTube watch fallback link if the API fails to load, and stub the API deterministically in Playwright CI tests. |
| **GA4 fires cookies before LGPD opt-in** | High | Inline Consent Mode v2 default-denied (`analytics_storage: 'denied'`) before the GA4 script in `BaseLayout.astro`, and add a Playwright test asserting zero analytics consent grant prior to clicking **Aceitar**. |
| **BeatX Light-first vs. Dark theme contrast regressions or FOUC** | Medium | Use semantic `--cc-*` tokens, inline pre-paint theme script in `<head>`, and run `@axe-core/playwright` across all 6 routes in **both** Light and Dark modes (Task 20). |
| **Podcast host RSS XML quirks / overwriting manual show notes** | Medium | Use `fast-xml-parser` with defensive field fallbacks (iTunes + standard RSS namespaces) and enforce strict skip-if-exists behavior verified by idempotency tests (Task 18). |
| **Corrupted or restricted `localStorage` crashes player/theme** | Medium | Isolate all storage calls in `src/lib/storage.ts` with `try/catch`, runtime clamping/validation, 200-entry LRU pruning, and automatic in-memory fallback (Task 3). |

---

## 8. Open Questions (Non-Blocking for Phase 1–5 Scaffolding)

Tasks 1–21 can be fully built and tested using sample episodes and placeholder config; confirm these inputs before production launch:

1. **Podcast RSS Feed URL** (external podcast host feed for `<link rel="alternate">` and `scripts/import-episodes.ts`)
2. **YouTube Channel URL & real sample YouTube video IDs**
3. **Final Podcast Platform Subscribe URLs** (Spotify, Apple Podcasts, YouTube, Pocket Casts, etc.)
4. **Production GA4 Measurement ID** (`G-XXXXXXXXXX` to configure as GitHub Actions repo variable `PUBLIC_GA4_MEASUREMENT_ID`)
5. **Brand Assets & Host Details** (*Cloud Casters* SVG logo, podcast cover art, primary brand color preferences if overriding BeatX defaults, host bio(s)/avatar(s)/social links)
6. **Domain Confirmation** (`https://cloudcasters.github.io` vs. adding a custom domain via `public/CNAME`)
