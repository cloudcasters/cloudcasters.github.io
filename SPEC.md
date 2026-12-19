# Spec: Cloud Casters Website (`SPEC.md`)

> **Status:** Draft — Pending Human Review (Spec-Driven Development — Phase 1: Specify)  
> **Source Intent:** [WEBSITE.md](./WEBSITE.md)  
> **Target Repository / URL:** `cloudcasters.github.io` (`https://cloudcasters.github.io`)

---

## Assumptions

The following engineering assumptions are made for this specification. Correct any of these before advancing to Phase 2 (Plan):

1. **Runtime & Package Manager:** Node.js 22 LTS with `npm` (`package-lock.json` committed) for deterministic local development and GitHub Actions builds.
2. **Astro & Islands UI Library:** **Astro v5** (`output: 'static'`) with **Preact** (`@astrojs/preact`) for the lightweight interactive islands (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`), keeping client JS minimal while retaining typed TSX components.
3. **Styling:** Semantic CSS Custom Properties (`src/styles/tokens.css`) for BeatX Light-first and Dark mode theming, paired with **Tailwind CSS v4** for layout and responsive utility styling (zero legacy Bootstrap/jQuery/Slick dependencies).
4. **Browser Support:** Modern evergreen browsers only (latest 2 major versions of Chrome, Safari, Firefox, Edge on desktop and iOS/Android mobile). No IE11 support.
5. **External Media Capabilities:** Podcast RSS audio enclosure URLs support standard HTML5 `<audio>` playback and HTTP byte-range requests (for seeking), and YouTube videos allow embedding via `youtube-nocookie.com` / YouTube IFrame Player API.
6. **Testing Stack:** **Vitest** for unit and script/schema tests; **Playwright** (+ `@axe-core/playwright`) for end-to-end, View Transition persistence, LGPD consent, and WCAG AA accessibility verification.
7. **Single-Site Static Scope:** Although the site spans content, player, i18n, and analytics concerns, all modules compile into one static Astro bundle with clear internal module boundaries (`content`, `i18n`, `player`, `analytics`, `ui`) rather than separate deployables.

---

## 1. Objectives & Success Criteria

### 1.1 Objective
Build a fast, visually polished, high-engagement **Astro** static website on GitHub Pages for the **Cloud Casters** podcast, inspired by the **BeatX** podcast template (**Light-first** with a **Light/Dark toggle**). The site launches in **Brazilian Portuguese (`pt-BR`)** with an **i18n-ready architecture for English (`en`)** and serves as a complete listening, watching, and show-notes hub backed by external audio (RSS) and video (YouTube), instrumented with LGPD-compliant **GA4** click, listen, and watch analytics.

### 1.2 Primary User Stories
- **Listener (Audio):** As a listener, I can start an episode from the Home hero, Episodes archive, or Episode Detail page and keep listening uninterrupted while navigating across pages, with my playback speed and resume position remembered on my device.
- **Listener (Video):** As a visitor on an Episode Detail page that has a YouTube video, I can switch between **Ouvir (Áudio)** and **Assistir (Vídeo)** without overlapping audio streams.
- **Listener (Discovery & Show Notes):** As a listener, I can browse episodes, read Markdown/MDX show notes, click curated resource links, and subscribe on Spotify, Apple Podcasts, YouTube, or RSS.
- **Listener (Privacy & Theme):** As a visitor in Brazil, I can explicitly accept or reject analytics cookies under LGPD, revisit my preference anytime, and switch between Light (default) and Dark modes without flash on reload.
- **Host / Publisher:** As the podcast host, I can scaffold new Markdown/MDX episode files from my RSS feed (and optional YouTube metadata) without overwriting hand-edited show notes, push to `main` to deploy automatically, and measure clicks, audio plays/completion, and video watches in GA4.

### 1.3 Concrete, Testable Success Criteria
- **Playback Continuity:** Starting audio on `/` and navigating to `/episodios/` and `/episodios/[slug]/` keeps the `<audio>` element mounted and playing continuously (`transition:persist`) with zero reload gap.
- **Audio/Video Mutual Exclusion:** Starting YouTube playback pauses the persistent audio player within 200ms; starting the persistent audio player pauses YouTube playback within 200ms.
- **State Persistence:** Reloading the browser restores theme (`cc-theme`), LGPD consent (`cc-consent`), playback speed, volume, and per-episode resume timestamp (`cc-player-state`) accurately, and handles disabled/corrupted `localStorage` with zero uncaught errors.
- **LGPD Consent Enforcement:** On a fresh browser session with no prior consent, `analytics_storage` defaults to `'denied'` and no non-essential GA4 analytics cookies are set until the user clicks **Aceitar**.
- **Event Telemetry Coverage:** Every defined custom event (`audio_play`, `audio_pause`, `audio_progress`, `audio_speed_change`, `media_mode_toggle`, `video_watch_start`, `video_watch_progress`, `subscribe_click`, `resource_click`, `theme_toggle`) fires with its exact schema through `src/lib/analytics.ts`.
- **i18n Readiness:** Zero hardcoded user-facing strings in shared components; all UI copy resolves from `src/i18n/pt-br.ts` (with key-parity type checking against `src/i18n/en.ts`).
- **Performance & Accessibility:**
  - Lighthouse scores on desktop and mobile: Performance ≥ 95, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
  - LCP < 2.5s on simulated Fast 4G; CLS < 0.1 (including zero theme flash and stable player dock).
  - Zero critical/serious `axe-core` accessibility violations in both **Light** and **Dark** themes.
- **Publishing Reliability:** Running `npm run import:episodes` is idempotent — running it twice produces zero diff and never overwrites existing `.mdx` episode files.

---

## 2. Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Framework | **Astro 5.x** (`output: 'static'`, `<ClientRouter />`) | Static site generation, View Transitions, built-in i18n, Content Collections |
| Language | **TypeScript 5.x** (`strict: true`) | End-to-end type safety for schemas, i18n keys, storage, analytics, and scripts |
| Islands UI | **Preact 10.x** (`@astrojs/preact`) | Lightweight interactive islands (player, audio/video toggle, consent banner) |
| Styling | **CSS Custom Properties** + **Tailwind CSS 4.x** | BeatX-inspired Light-first + Dark design tokens and responsive layout |
| Content | **Astro Content Collections** + `@astrojs/mdx` + `zod` | Validated Markdown/MDX episodes and show notes |
| RSS Import | `fast-xml-parser` (dev script dependency) | Parsing podcast RSS & YouTube feeds in `scripts/import-episodes.ts` |
| SEO | `@astrojs/sitemap` + JSON-LD | Sitemap generation, `PodcastSeries` / `PodcastEpisode` structured data, OG tags |
| Analytics | **GA4** + Google Consent Mode v2 | Click, listen, and watch telemetry via `src/lib/analytics.ts` |
| Testing | **Vitest**, **Playwright**, **@axe-core/playwright** | Unit, integration, E2E, persistence, and accessibility tests |
| Code Quality | **ESLint**, **Prettier**, `astro check` | Linting, formatting, and Astro/TS type checking |
| Hosting / CI | **GitHub Pages** + **GitHub Actions** | Automated build & deploy on push to `main` |

---

## 3. Commands

All scripts live in `package.json` and must be runnable locally and in CI:

```bash
# Development server (http://localhost:4321)
npm run dev

# Production static build (outputs to dist/)
npm run build

# Preview production build locally
npm run preview

# Static type checking (Astro + TypeScript)
npm run check                  # astro check && tsc --noEmit

# Linting & formatting
npm run lint                   # eslint .
npm run lint:fix               # eslint . --fix
npm run format:check           # prettier --check .

# Episode RSS/YouTube import helper (scaffolds new MDX files only)
npm run import:episodes        # tsx scripts/import-episodes.ts
npm run import:episodes:dry    # tsx scripts/import-episodes.ts --dry-run

# Testing
npm run test:unit              # vitest run
npm run test:unit:coverage     # vitest run --coverage
npm run test:e2e               # playwright test
npm run test:all               # npm run check && npm run lint && npm run test:unit && npm run build && npm run test:e2e
```

---

## 4. `localStorage` Data Model

All client-side state stays strictly on the user's device in `localStorage` using a versioned `cc-*` key namespace. No personally identifiable information (PII) is ever stored in `localStorage`.

### 4.1 Key Inventory & Schemas

#### 1. Theme Preference — `cc-theme`
- **Type:** `'light' | 'dark'` (plain string for fastest possible pre-paint `<script is:inline>` read without JSON parsing).
- **Default:** `'light'` (BeatX light-first layout; does **not** override explicit Light-first default unless the user toggles, or optional system check only if explicitly enabled—per spec, default is `'light'`).
- **Mutation:** Written immediately when the user activates `ThemeToggle`.

#### 2. LGPD Cookie Consent — `cc-consent`
- **Type:** JSON string matching `ConsentRecord`:
```ts
export interface ConsentRecord {
  version: 1;                     // Bump to re-prompt if privacy policy materially changes
  analytics: 'granted' | 'denied';
  updatedAt: string;              // ISO-8601 UTC timestamp, e.g. "2026-12-19T15:30:00.000Z"
}
```
- **Default (key absent):** Treated as `undecided` → GA4 Consent Mode v2 runs with `analytics_storage: 'denied'`, and the LGPD Consent Banner is displayed.
- **Invalid/old version behavior:** If JSON is corrupted or `version !== 1`, safely discard and treat as `undecided` (re-show banner, keep `analytics_storage: 'denied'`).

#### 3. Persistent Audio Player State — `cc-player-state`
- **Type:** JSON string matching `PlayerPersistedState`:
```ts
export interface EpisodePlaybackProgress {
  currentTimeSec: number;         // Non-negative finite seconds
  durationSec: number;            // Non-negative finite seconds (0 if unknown)
  completed: boolean;             // true once currentTimeSec >= durationSec - 10 (when durationSec > 0)
  updatedAt: string;              // ISO-8601 UTC timestamp (used for LRU pruning)
}

export interface ActiveEpisodeSnapshot {
  slug: string;                   // Episode slug, e.g. "ep-001-bem-vindo-ao-cloud-casters"
  episodeNumber: number;
  title: string;
  audioUrl: string;
  coverImage: string;
  episodePath: string;            // Localized path, e.g. "/episodios/ep-001-bem-vindo-ao-cloud-casters/"
}

export interface PlayerPersistedState {
  version: 1;
  activeEpisode: ActiveEpisodeSnapshot | null;
  playbackRate: 1 | 1.25 | 1.5 | 2;
  volume: number;                 // Clamped [0, 1]
  muted: boolean;
  isMinimized: boolean;
  positions: Record<string, EpisodePlaybackProgress>; // Keyed by episode slug
}
```
- **Defaults:**
  - `activeEpisode: null`
  - `playbackRate: 1`
  - `volume: 1`
  - `muted: false`
  - `isMinimized: false`
  - `positions: {}`

### 4.2 Persistence Rules, Guardrails & Edge Cases
1. **Safe Storage Wrapper (`src/lib/storage.ts`):**
   - Every `localStorage` read/write is wrapped in `try/catch` to survive Safari Private Browsing, disabled storage policies (`SecurityError`), and storage limits (`QuotaExceededError`).
   - When `localStorage` is unavailable, the app falls back seamlessly to in-memory state for the active session without throwing errors or blocking playback.
2. **Throttled Position Writes:**
   - During playback, `cc-player-state` is saved at most once every **5 seconds** (`timeupdate` throttle), plus immediately on `pause`, `seeked`, `ratechange`, `ended`, episode switch, and `pagehide`.
3. **Completion & Resume Semantics:**
   - An episode is marked `completed: true` when `durationSec > 0 && currentTimeSec >= durationSec - 10` (or on `ended`).
   - When the user plays an episode whose saved entry has `completed: true`, playback restarts from `0` seconds instead of immediately hitting the end.
   - Otherwise, playback seeks to `Math.min(saved.currentTimeSec, Math.max(0, durationSec - 2))` once metadata loads.
4. **LRU Pruning (Quota Protection):**
   - `positions` retains at most **200 episode entries**. When inserting entry #201, the entry with the oldest `updatedAt` timestamp is evicted.
5. **Runtime Validation:**
   - All parsed JSON objects are validated/sanitized (clamping `volume` to `[0, 1]`, checking `playbackRate` against `[1, 1.25, 1.5, 2]`, rejecting `NaN`/`Infinity` timestamps). Corrupt fields reset to safe defaults instead of breaking the UI.
6. **Cross-Tab Sync:**
   - Listening to `window` `'storage'` events syncs `cc-theme` and `cc-consent` across open tabs automatically. Player playback remains independent per tab to prevent unexpected remote audio interruptions.

---

## 5. Core Screens & States

### 5.1 Screen Map & Routes

| Screen | Launch Route (`pt-BR`) | Future Route (`en`) | Primary Purpose |
| --- | --- | --- | --- |
| **Home** | `/` | `/en/` | Hero + featured latest episode, subscribe platforms bar, recent episodes grid, show intro |
| **Episodes Archive** | `/episodios/` | `/en/episodes/` | Full episode catalog with tag/season filtering and direct quick-play |
| **Episode Detail** | `/episodios/[slug]/` | `/en/episodes/[slug]/` | Episode playback (Audio / YouTube Video toggle), MDX show notes, curated resources, prev/next nav |
| **About / Hosts** | `/sobre/` | `/en/about/` | Show mission, host bios & social links, subscribe links |
| **Privacy & Cookies** | `/privacidade/` | `/en/privacy/` | LGPD cookie/analytics disclosure + interactive consent management |
| **404 Not Found** | `/404` | `/en/404` | Branded recovery page linking to Home and Episodes |

### 5.2 Global Chrome & Persistent Overlays

#### Header & Navigation
- **Default state:** Brand logo/wordmark (*Cloud Casters*), navigation links (`Início`, `Episódios`, `Sobre`), `ThemeToggle` (Light/Dark), mobile hamburger menu (< 768px). Locale switcher is structurally supported and hidden while `i18n.showSwitcher === false`.
- **Active route state:** Current top-level route highlighted with `aria-current="page"`.
- **Mobile menu open state:** Accessible drawer/overlay with focus management and `Escape` to close.

#### Persistent Docked Audio Player (`transition:persist`)
- **Hidden / Idle state:** Not rendered (or collapsed with zero visual footprint) when `activeEpisode === null` so first-time visitors see an unobstructed BeatX layout.
- **Loading / Buffering state:** Triggered when an episode is selected; play button shows subtle spinner/loading label (`aria-busy="true"`), controls remain keyboard-focusable.
- **Playing state:** Shows cover thumbnail, linked episode title, Pause button, live scrubber + elapsed/remaining time, `-15s` / `+15s` skip buttons, speed button (`1x`→`1.25x`→`1.5x`→`2x`), volume/mute (desktop), minimize/close controls. Adds bottom padding to `<main>` so page footer is never hidden behind the dock.
- **Paused state:** Preserves current episode and timestamp, shows Play button.
- **Minimized state:** Compact pill/bar at bottom-right showing episode mini-art, Play/Pause, and Expand button.
- **Audio Error state:** If the external MP3 URL fails to load (network offline, 404, broken enclosure), displays a clear inline message in `pt-BR` (*"Não foi possível carregar o áudio."*) with a **Tentar novamente** button and a link to open the episode page / external podcast platforms.

#### LGPD Cookie Consent Banner
- **Undecided state (`cc-consent` absent/invalid):** Anchored non-blocking banner (positioned cleanly above the docked player if active) explaining GA4 analytics cookies in `pt-BR`, with **Aceitar**, **Recusar**, and link to `/privacidade/`.
- **Decided state (`granted` or `denied`):** Banner hidden.
- **Re-opened Preferences state:** Clicking **"Gerenciar cookies"** in the footer or on `/privacidade/` re-opens the consent controls showing the visitor's current status (`Ativados` / `Desativados`) and letting them toggle immediately.

### 5.3 Per-Screen States

#### 1. Home (`/`)
- **Populated (Normal) state:**
  - BeatX-inspired **Hero** featuring the latest non-draft episode (cover art, episode number/date/duration, title, short summary, primary **Ouvir agora** button synced to the persistent player, secondary link to episode page).
  - **Subscribe Platforms Bar** (Spotify, Apple Podcasts, YouTube, RSS) with outbound click tracking (`subscribe_click`).
  - **Recent Episodes Grid** showing the next 6 episodes (card artwork, metadata, quick-play button, playing indicator if this episode is currently active in the global player, link to detail).
  - **CTA strip** linking to `/episodios/` (*"Ver todos os episódios"*) and `/sobre/`.
- **Single-Episode Launch state:** If only 1 episode exists, Hero showcases it and the "Recent Episodes" section hides gracefully instead of rendering an empty grid.
- **Zero-Episode (Empty) state:** Hero displays the *Cloud Casters* show introduction, cover art, subscribe platform links, and a friendly `pt-BR` notice (*"Novos episódios em breve."*).

#### 2. Episodes Archive (`/episodios/`)
- **Populated state:** Reverse-chronological grid/list of all non-draft episodes for the active locale, with tag/season filter chips (client-side progressive enhancement; all episodes visible by default without JS).
- **Active Playing Highlight state:** The card matching `activeEpisode.slug` displays an active visual indicator (waveform/pause icon) synced live with the persistent player.
- **Filtered Empty state:** When a selected tag/season yields 0 episodes, displays a clean empty message with a **"Limpar filtros"** button.
- **Zero-Episode state:** Displays a friendly coming-soon state linking to external subscribe platforms.

#### 3. Episode Detail (`/episodios/[slug]/`)
- **Audio + Video Available (`youtubeId` present):**
  - Renders segmented toggle: **Ouvir (Áudio)** (default) | **Assistir (Vídeo)**.
  - **Audio mode active:** Shows episode hero card with artwork, Play/Pause button synced to global player, duration, and quick subscribe links.
  - **Video mode active:** Renders responsive 16:9 privacy-enhanced YouTube embed (`youtube-nocookie.com` with YouTube IFrame API enabled for watch milestones and mutual audio/video pause).
  - **Video load fallback:** If YouTube script is blocked by browser privacy extensions, displays a fallback link to watch directly on YouTube (`https://www.youtube.com/watch?v=...`).
- **Audio-Only (`youtubeId` omitted):** Segmented toggle is omitted cleanly; renders Audio mode directly.
- **Show Notes & Resources:**
  - Renders styled MDX prose (headings, lists, blockquotes, links, syntax-highlighted code snippets).
  - If `resources` frontmatter is non-empty, renders a dedicated **"Links e Recursos"** section where each outbound link fires `resource_click`. If empty, omits the section cleanly.
- **Navigation Footer:** Previous and Next episode cards (omitting Previous on episode #1 and Next on the latest episode).

#### 4. About / Hosts (`/sobre/`)
- **Populated state:** *Cloud Casters* overview, mission, host card(s) with avatar (or monogram fallback if no photo yet), bio, and social links, plus subscribe platform links.

#### 5. Privacy & Cookies (`/privacidade/`)
- **Default state:** Clear `pt-BR` LGPD policy covering what GA4 collects, what stays strictly in `localStorage` (`cc-theme`, `cc-consent`, `cc-player-state`), and an interactive **Consent Control Panel** showing current analytics status (`Ativado` / `Desativado` / `Não definido`) with one-click **Aceitar** / **Recusar** buttons.

#### 6. 404 Not Found (`/404`)
- **Default state:** Clean BeatX-styled error state in `pt-BR` (*"Página não encontrada"*) with primary button back to `/` and link to `/episodios/`.

---

## 6. Project Structure

```text
cloudcasters.github.io/
├── .github/
│   └── workflows/
│       ├── ci.yml                 # Lint, typecheck, unit tests, build, E2E on PRs
│       ├── deploy.yml             # Build Astro & deploy to GitHub Pages on push to main
│       └── sync-episodes.yml      # Optional scheduled RSS check -> opens PR
├── public/
│   ├── CNAME                      # Optional custom domain (when configured)
│   ├── favicon.svg
│   ├── robots.txt
│   └── images/                    # Brand logo, default cover, OG image, host avatars
├── scripts/
│   └── import-episodes.ts         # Idempotent RSS (+ YouTube) -> MDX scaffold helper
├── src/
│   ├── components/
│   │   ├── Header.astro           # Nav, logo, ThemeToggle, gated LocaleSwitcher
│   │   ├── Footer.astro           # Links, copyright, "Gerenciar cookies" trigger
│   │   ├── ThemeToggle.astro      # Light/Dark toggle with localStorage + analytics
│   │   ├── SubscribeBar.astro     # Podcast platform links with tracked outbound clicks
│   │   ├── EpisodeCard.astro      # BeatX-inspired episode card with quick-play trigger
│   │   ├── PersistentPlayer.tsx   # Preact island (transition:persist) global audio player
│   │   ├── MediaToggle.tsx        # Preact island: Audio/Video switcher + YT IFrame API
│   │   └── ConsentBanner.tsx      # Preact island: LGPD banner & preferences modal/panel
│   ├── content/
│   │   ├── config.ts              # Zod schema for `episodes` content collection
│   │   └── episodes/
│   │       └── pt-br/             # Brazilian Portuguese episodes (.mdx)
│   ├── data/
│   │   └── site.ts                # Show metadata, hosts, platform URLs, RSS/YT config
│   ├── i18n/
│   │   ├── config.ts              # Locales (`pt-br`, `en`), defaultLocale, showSwitcher
│   │   ├── pt-br.ts               # Portuguese UI dictionary
│   │   ├── en.ts                  # English UI dictionary scaffold (key-matched via TS)
│   │   └── utils.ts               # `t(locale, key)`, `getEpisodePath()`, date formatters
│   ├── layouts/
│   │   └── BaseLayout.astro       # <head>, pre-paint theme script, ClientRouter, GA4, Player
│   ├── lib/
│   │   ├── storage.ts             # Safe typed localStorage wrapper (cc-theme/consent/player)
│   │   ├── playerStore.ts         # Reactive player state, resume/LRU logic, YT coordination
│   │   └── analytics.ts           # Typed trackEvent() + GA4 Consent Mode v2 wrapper
│   ├── pages/
│   │   ├── index.astro            # Home (pt-BR)
│   │   ├── episodios/
│   │   │   ├── index.astro        # Episodes Archive (pt-BR)
│   │   │   └── [slug].astro       # Episode Detail (pt-BR)
│   │   ├── sobre.astro            # About / Hosts (pt-BR)
│   │   ├── privacidade.astro      # LGPD Privacy & Cookies (pt-BR)
│   │   └── 404.astro              # 404 page
│   └── styles/
│       ├── tokens.css             # BeatX Light-first & Dark theme CSS custom properties
│       └── global.css             # Base typography, prose show-notes, utility styles
├── tests/
│   ├── unit/                      # Vitest unit tests (storage, playerStore, analytics, i18n)
│   └── scripts/                   # Vitest tests for RSS/YouTube import helper & schemas
├── e2e/                           # Playwright E2E, View Transitions, LGPD & a11y specs
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── WEBSITE.md
└── SPEC.md
```

---

## 7. Code Style & Conventions

### Key Conventions
- **TypeScript Strictness:** `strict: true`, no implicit `any`, explicit discriminated unions for analytics events and storage states.
- **Naming:**
  - Components: `PascalCase` (`EpisodeCard.astro`, `PersistentPlayer.tsx`)
  - Utilities / stores / i18n: `camelCase` (`playerStore.ts`, `analytics.ts`)
  - CSS custom properties: semantic `--cc-*` tokens (`--cc-bg-surface`, `--cc-text-primary`, `--cc-accent-primary`)
  - `localStorage` keys: `cc-theme`, `cc-consent`, `cc-player-state`
  - Episode slugs: lowercase kebab-case (`ep-001-arquitetura-cloud-native.mdx`)
- **Zero Direct Third-Party Coupling:** Components never read `localStorage` directly (always via `src/lib/storage.ts`) and never invoke `window.gtag` directly (always via `src/lib/analytics.ts`).
- **Zero Hardcoded UI Copy:** Every visible label in components must come from `t(locale, '...')` so English support requires zero component edits.

### Representative Code Example (`src/lib/analytics.ts`)

```ts
export type AnalyticsEvent =
  | {
      name: 'audio_play';
      params: {
        episode_slug: string;
        episode_number: number;
        source_surface: 'hero' | 'card' | 'detail' | 'player';
      };
    }
  | {
      name: 'audio_progress';
      params: {
        episode_slug: string;
        milestone: 25 | 50 | 75 | 100;
      };
    }
  | {
      name: 'video_watch_progress';
      params: {
        episode_slug: string;
        youtube_id: string;
        milestone: 25 | 50 | 75 | 100;
      };
    }
  | {
      name: 'subscribe_click';
      params: {
        platform: 'spotify' | 'apple' | 'youtube' | 'pocket_casts' | 'rss';
        placement: 'hero' | 'header' | 'episode' | 'footer';
      };
    }
  | {
      name: 'resource_click';
      params: {
        episode_slug: string;
        link_url: string;
        link_title: string;
      };
    };

export function trackEvent<T extends AnalyticsEvent>(
  name: T['name'],
  params: T['params'],
): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return;
  }
  window.gtag('event', name, params);
}
```

---

## 8. Testing Strategy

### 8.1 Test Pyramid & Ownership

| Level | Tooling | Location | Scope & What It Verifies |
| --- | --- | --- | --- |
| **Static Checks** | `astro check`, `tsc --noEmit`, `eslint` | Entire repo | Type safety, Astro template props, Content Collection Zod schema integrity, `pt-br.ts` / `en.ts` i18n key parity |
| **Unit Tests** | **Vitest** (`jsdom`) | `tests/unit/*.test.ts` | `storage.ts` (corrupted JSON, `QuotaExceededError`, `SecurityError`, schema sanitization), `playerStore.ts` (resume logic, completion reset within 10s, 200-entry LRU pruning, milestone deduplication), `analytics.ts` (consent gating, payload formatting), `i18n/utils.ts` (lookup & date/duration formatting) |
| **Script & Schema Tests** | **Vitest** | `tests/scripts/*.test.ts` | `scripts/import-episodes.ts` against fixture RSS/YouTube XML feeds: slug generation, metadata extraction, idempotency, and non-overwrite protection for existing `.mdx` files |
| **E2E & Browser Integration** | **Playwright** (Chromium + Mobile viewport) | `e2e/*.spec.ts` | Built static site (`astro preview`): Home/Archive/Detail/About/Privacy/404 flows, **persistent audio continuity across View Transitions**, `localStorage` reload restoration, Audio/Video toggle mutual pause (with mocked YT/audio fixtures), Light/Dark toggle without reload flash, LGPD banner accept/reject/revoke & `gtag` consent verification |
| **Accessibility** | **Playwright + `@axe-core/playwright`** | `e2e/a11y.spec.ts` | Automated WCAG 2.1 AA checks across all core routes in **both Light and Dark modes**, plus keyboard navigation of player controls, Audio/Video toggle, and LGPD banner |
| **Build & Performance Gate** | `astro build` + Lighthouse check | CI / Pre-release | Clean static output in `dist/`, valid sitemap & JSON-LD, Lighthouse ≥ 95 across all four categories |

### 8.2 Coverage Expectations
- **`src/lib/` (`storage.ts`, `playerStore.ts`, `analytics.ts`) & `scripts/import-episodes.ts`:** ≥ 90% line & branch coverage in Vitest.
- **`src/i18n/`:** 100% key-parity verification between `pt-br.ts` and `en.ts` via TypeScript types + unit tests.
- **Core user journeys:** 100% of Section 1.3 Success Criteria covered by automated Playwright tests running against the production static build (`dist/`).

### 8.3 Deterministic Media Testing in E2E
- Playwright tests must **not** depend on live third-party podcast hosts or live YouTube network availability in CI:
  - Fixture episodes use a tiny local silent `.mp3` / `.wav` test asset (or Playwright route interception) so `<audio>` play, seek, progress milestones, and View Transition continuity run deterministically and fast.
  - YouTube IFrame API interactions are tested with a lightweight deterministic stub route in Playwright to verify `media_mode_toggle`, mutual pause coordination, and `video_watch_*` events without flakiness.

---

## 9. Boundaries

### Always Do
- Run `npm run check`, `npm run lint`, and `npm run test:unit` before committing changes.
- Route all client persistence through `src/lib/storage.ts` and all telemetry through `src/lib/analytics.ts`.
- Keep all UI copy externalized in `src/i18n/pt-br.ts` (and keep `src/i18n/en.ts` type-compatible).
- Verify both **Light** (default) and **Dark** themes visually and via contrast/a11y checks whenever adding or modifying UI components.
- Preserve LGPD default-denied consent behavior (`analytics_storage: 'denied'` before explicit opt-in).
- Keep `SPEC.md` updated whenever a schema, `localStorage` contract, or scope boundary changes.

### Ask First
- Adding new runtime npm dependencies (especially anything increasing client-side JS bundle size).
- Changing any `localStorage` key name or schema version (`cc-theme`, `cc-consent`, `cc-player-state`).
- Modifying the `episodes` Content Collection frontmatter schema in a breaking way.
- Changing GitHub Actions deployment workflows (`deploy.yml`, `sync-episodes.yml`) or configuring a custom domain (`CNAME`).
- Enabling the English locale switcher (`i18n.showSwitcher = true`) or introducing any item from Section 10 (Explicit Non-Goals).

### Never Do
- Commit secrets, API keys, private tokens, or raw audio/video media binaries (`.mp3`, `.mp4`, `.mov`, `.wav` episodes) into the git repository (tiny < 5KB audio fixture strictly inside `e2e/fixtures/` for CI is the sole exception).
- Port legacy jQuery, Bootstrap JS, or Slick Slider scripts from the BeatX HTML template.
- Load or fire non-essential GA4 cookies before LGPD opt-in consent.
- Store PII (names, emails, IPs, user IDs) in `localStorage`.
- Overwrite hand-edited `.mdx` episode files in `scripts/import-episodes.ts`.
- Delete or skip failing tests to make CI pass.

---

## 10. Explicit Non-Goals (v1)

The following capabilities are **explicitly excluded from v1** and must not be implemented unless scope is formally revised:

1. **No Habit / Streak Tracker:** Zero habit lists, daily/weekly goals, streak counters, or missed-day mechanics (confirmed template leftover).
2. **No Self-Hosted Media / CDN:** Episodes are never uploaded to or streamed from GitHub Pages; audio lives on the external podcast host (RSS) and video lives on YouTube.
3. **No Full Episode Transcripts:** No transcript ingestion, rendering, or full-text transcript search in v1.
4. **No Clickable Chapter Timelines:** No chapter marker parsing or timeline jump UI in v1.
5. **No Dedicated Guest Directory:** No standalone `/convidados/` pages or guest entity collection in v1 (guests can simply be mentioned inside MDX show notes).
6. **No Forms / Lead Capture:** No newsletter signup forms, contact forms, or listener topic/guest submission backends in v1.
7. **No Extra BeatX Multipurpose Sections:** No Blog/Articles, Sponsors/Media Kit, Donate, Testimonials, or Music Albums/Playlists pages in v1.
8. **No Accounts, Auth, or Comments:** No user login, profiles, cloud sync across devices, or comment widgets.
9. **No English Copy at Launch:** v1 ships exclusively in `pt-BR`; English (`en`) support in v1 is strictly architectural scaffolding (Astro i18n config, typed `en.ts` dictionary stub, locale-namespaced content folders, gated switcher).

---

## 11. Open Questions & Inputs Needed Before Implementation

These inputs do not block Phase 2 (Plan) or scaffolding with sample episodes, but are needed before production launch:

1. **Podcast RSS Feed URL:** URL of the external podcast host's RSS feed (for `<link rel="alternate">`, subscribe links, and `scripts/import-episodes.ts`).
2. **YouTube Channel & Sample Video IDs:** Channel URL and sample episode YouTube IDs to validate the Audio/Video toggle end-to-end.
3. **Platform Subscribe URLs:** Final links for Spotify, Apple Podcasts, YouTube, Pocket Casts (or whichever subset to display).
4. **GA4 Measurement ID:** Production `PUBLIC_GA4_MEASUREMENT_ID` (`G-XXXXXXXXXX`) to configure in GitHub Actions repository variables.
5. **Brand Assets & Host Details:** *Cloud Casters* logo (SVG preferred), podcast cover artwork, primary brand accent color preferences (if overriding BeatX defaults), and host bio(s)/avatar(s)/social links for `/sobre/`.
6. **Domain Confirmation:** Confirm deploying to `https://cloudcasters.github.io` vs. attaching a custom domain via `public/CNAME`.
