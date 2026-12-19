# Cloud Casters — Website Specification (`WEBSITE.md`)

This document captures the confirmed product, design, content, analytics, and engineering specification for the **Cloud Casters** podcast website (`cloudcasters.github.io`).

---

## 1. Confirmed Statement of Intent

- **Outcome:** A fast, polished **Astro** static website hosted on GitHub Pages (`cloudcasters.github.io`) for the *Cloud Casters* podcast, visually modeled after the **BeatX** template (Light-first with a Light/Dark toggle). It serves as a complete listening, watching, and show-notes hub with a persistent cross-page audio player, an Audio/Video toggle (YouTube), Markdown/MDX show notes, and GA4 click/listen/watch telemetry.
- **User:** Podcast listeners in Brazil (`pt-BR` at launch, with architecture prepared for English `en` in the future) who want to listen or watch directly, browse show notes/resources, and subscribe on podcast apps—plus the host(s) who publish episodes via git + an RSS/YouTube import helper and monitor engagement in GA4.
- **Why now:** Give *Cloud Casters* an owned, engaging web home that brings together external audio (RSS), video (YouTube), rich show notes, and first-party engagement metrics rather than relying solely on third-party platforms.
- **Success:**
  - Listeners can play an episode and navigate across pages without interrupting audio, with playback position and speed remembered.
  - Visitors can switch smoothly between listening (audio) and watching (YouTube) on episode pages, read show notes, and click through to resources or podcast platforms.
  - Reliable, LGPD-compliant GA4 event metrics are collected for clicks, audio plays/completion, and video watch activity.
  - Publishing a new episode requires minimal manual typing via Markdown/MDX paired with an automated RSS/YouTube import helper.
- **Binding Constraints:**
  - Framework: **Astro** (`output: 'static'`), deployed to **GitHub Pages** (`cloudcasters.github.io`).
  - Media hosting: **External** — audio hosted on an external podcast host (RSS enclosure URL) and video hosted on **YouTube** (no large media files stored in git).
  - Visual reference: **BeatX** template, adapted **Light-first** with a **Light/Dark toggle**.
  - Localization: Launches in **Brazilian Portuguese (`pt-BR`)**, with **i18n architecture ready for English (`en`)**.
  - Analytics & Privacy: **Google Analytics 4 (GA4)** behind a clean tracking wrapper with an **LGPD cookie consent banner**.
  - Scope discipline: Lean podcast core pages only for v1.

### Explicitly Out of Scope (v1)

To keep v1 focused, fast, and maintainable, the following are **not** included in v1:

- Habit/streak tracking or listener gamification features
- Self-hosting raw audio/video files or generating a primary audio-hosting CDN in this repository
- Full searchable episode transcripts
- Interactive/clickable chapter timestamp timelines
- Dedicated guest directory / standalone guest profile pages
- Newsletter signup forms or listener topic/guest submission forms
- Extra BeatX multipurpose sections: Blog/Articles, Sponsors/Media Kit, Donate, Testimonials, Music Albums/Playlists
- User accounts, login, or comment systems
- Writing and launching English (`en`) content at v1 launch (only the i18n architecture and scaffolding are built in v1)

---

## 2. Visual Direction & Design System

### Reference Template
- **Primary Visual Reference:** [BeatX — Multipurpose Audio Podcast & Music HTML Template](https://demo.bytelabx.com/html/beatx-multipurpose-audio-podcast-music-html-template/?storefront=envato-elements)
- **Implementation Approach:** Translate BeatX's podcast-focused visual hierarchy, typography rhythm, hero featured-episode layout, episode card grid, audio waveform accents, and clean media controls into modern **Astro components + CSS custom properties (design tokens)** (with optional Tailwind CSS v4). Do **not** port legacy Bootstrap/jQuery/Slick Slider dependencies.

### Theme Polarity & Switching
- **Default Theme:** **Light mode** (matching BeatX's light podcast layout — crisp light canvas, elevated cards, strong typographic contrast, bold brand accent colors).
- **Theme Toggle:** Accessible **Light / Dark mode toggle** in the site header.
  - Persists user choice in `localStorage` (`cc-theme`: `'light' | 'dark'`).
  - Uses an inline blocking `<script is:inline>` in `<head>` to apply `data-theme="light" | "dark"` before first paint, preventing flash of wrong theme (FOUC).
  - Meets WCAG AA color contrast in both Light and Dark themes.

### Core Visual Patterns Adapted from BeatX
1. **Hero + Featured Latest Episode:** High-impact top banner highlighting *Cloud Casters*, quick-play button for the latest episode, short show tagline, and prominent "Listen On" platform badges (Spotify, Apple Podcasts, YouTube, RSS).
2. **Docked Persistent Audio Player:** Clean bottom audio bar (inspired by BeatX's integrated media player) anchored across page transitions without obstructing content.
3. **Episode Cards:** Cover artwork, episode number & date, duration pill, title, concise excerpt, quick-play trigger (starts playback immediately in the persistent player), and link to the episode page.
4. **Responsive Layout:** Mobile-first grid adapting cleanly across mobile, tablet, and desktop viewports.

---

## 3. Information Architecture & Pages (v1 Lean Core)

Routes launch in `pt-BR` at the root path (no `/pt-br` prefix), while keeping clean locale-ready route structure for future `/en/...` expansion.

| Page | `pt-BR` Route (Launch) | Future `en` Route | Purpose & Key Sections |
| --- | --- | --- | --- |
| **Home** | `/` | `/en/` | Hero with featured/latest episode quick-play, podcast subscribe platform bar, recent episodes grid (e.g., latest 6), brief show overview + CTA to full archive |
| **Episodes Archive** | `/episodios/` | `/en/episodes/` | Full reverse-chronological list/grid of episodes, lightweight client-side filter by season/tag (driven by frontmatter), direct play buttons |
| **Episode Detail** | `/episodios/[slug]/` | `/en/episodes/[slug]/` | Episode cover & metadata (number, date, duration, tags), **Audio / Video (YouTube) mode toggle**, sync with persistent audio player, rich Markdown/MDX show notes, curated episode links/resources, previous/next episode navigation |
| **About / Hosts** | `/sobre/` | `/en/about/` | Story and mission of *Cloud Casters*, host bio(s) with avatars and social links, podcast subscribe links |
| **Privacy & Cookies (LGPD)** | `/privacidade/` | `/en/privacy/` | Clear `pt-BR` LGPD notice detailing GA4 analytics cookies, data usage, and an interactive button to update/revoke cookie consent |
| **404 Not Found** | `/404` | `/en/404` | Branded error page with quick link back to Home and latest episodes |

---

## 4. Core Interactive Experience

### 4.1 Persistent Cross-Page Audio Player
- Built using **Astro View Transitions** (`<ClientRouter />`) with `transition:persist` on the docked player island so playback continues seamlessly as the listener browses between Home, Episodes, Episode Detail, and About.
- **Controls & Behavior:**
  - Play / Pause toggle
  - Interactive timeline scrubber with elapsed & total duration
  - Skip backward `-15s` and skip forward `+15s`
  - Playback speed selector (`1x`, `1.25x`, `1.5x`, `2x`)
  - Volume slider & mute toggle (desktop)
  - Currently playing episode thumbnail, title (linked back to `/episodios/[slug]/`), and dismiss/minimize control
- **Local State Persistence (`localStorage`):**
  - Remembers last played episode metadata, preferred playback speed, volume, and per-episode resume position (`cc-player-state`).
  - Resuming an episode seeks back to the saved timestamp (unless completed within the last ~10 seconds).

### 4.2 Audio / Video Toggle (Episode Detail Page)
- On episodes with a `youtubeId`, the Episode Detail page displays a prominent **Ouvir (Áudio)** / **Assistir (Vídeo)** segmented toggle:
  - **Audio Mode (Default):** Plays the external RSS `audioUrl` through the global persistent audio player so the user can keep listening while reading show notes or browsing other pages.
  - **Video Mode:** Renders a responsive 16:9 YouTube embed (`youtube-nocookie.com` / YouTube IFrame Player API) for watching the episode inline.
- **Playback Coordination:**
  - Starting the YouTube video automatically pauses the persistent audio player so two streams never overlap.
  - Starting the persistent audio player while video is playing automatically pauses the YouTube embed.
- Episodes without a `youtubeId` cleanly hide the toggle and present the Audio experience only.

---

## 5. Internationalization (i18n) Architecture

The site launches solely in **Brazilian Portuguese (`pt-BR`)**, with zero architectural rework required when **English (`en`)** is added later.

- **Astro i18n Configuration (`astro.config.mjs`):**
  - `defaultLocale: 'pt-br'`
  - `locales: ['pt-br', 'en']`
  - `routing: { prefixDefaultLocale: false }`
- **UI String Dictionaries:**
  - All interface text lives in typed dictionary files (`src/i18n/pt-br.ts`, `src/i18n/en.ts`) accessed via a helper `t(locale, key)` — no hardcoded Portuguese strings inside reusable components.
  - Locale switcher component exists in the header design but is gated by a build-time config flag (`i18n.showSwitcher = false` for v1 launch; flip to `true` once English pages/episodes are ready).
- **Content Collection Organization:**
  - Episode content is namespaced by locale (e.g., `src/content/episodes/pt-br/ep-001-...mdx`, and later `src/content/episodes/en/...`), with an optional `translationKey` field to link equivalent episodes across languages.
- **Localized Metadata:**
  - Dynamic `<html lang="pt-BR">` (or `en`), localized date/duration formatting (`Intl.DateTimeFormat`), localized OpenGraph `og:locale`, and conditional `<link rel="alternate" hreflang="...">` when a translated equivalent exists.

---

## 6. Content Model & Episode Publishing Workflow

### 6.1 Astro Content Collection Schema (`episodes`)
Each episode is a Markdown/MDX file validated with Zod:

```ts
{
  title: string,              // Episode title
  episodeNumber: number,      // e.g., 12
  season?: number,            // Optional season number
  pubDate: Date,              // Publication date
  duration: string,           // Formatted duration, e.g. "48:20"
  durationSeconds?: number,   // Numeric duration for structured data & player
  summary: string,            // Short card/SEO summary
  coverImage: string,         // Local asset path or external artwork URL
  audioUrl: string,           // Direct MP3/M4A enclosure URL from podcast host RSS
  youtubeId?: string,         // Optional YouTube video ID for Audio/Video toggle
  tags: string[],             // Topic tags (e.g., ["aws", "kubernetes", "arquitetura"])
  platformLinks?: {
    spotify?: string,
    apple?: string,
    youtube?: string,
    pocketCasts?: string,
  },
  resources?: Array<{
    title: string,
    url: string,
    description?: string,
  }>,
  locale: 'pt-br' | 'en',
  translationKey?: string,
  draft?: boolean,            // Exclude from production build when true
}
```

The MDX body below the frontmatter holds the rich **show notes** (headings, bullet points, links, code blocks, callouts).

### 6.2 Publishing Workflow (Markdown/MDX + RSS/YouTube Import Helper)
1. **Publish Media Externally:** Upload audio to the podcast hosting platform (updates RSS feed) and upload video to YouTube.
2. **Run Import Helper (`npm run import:episodes`):**
   - A Node/TypeScript script (`scripts/import-episodes.ts`) fetches the configured Podcast RSS feed (and optionally matches YouTube channel RSS/metadata).
   - For any new episode not yet present in `src/content/episodes/pt-br/`, it scaffolds a clean `.mdx` file prefilled with `title`, `episodeNumber`, `pubDate`, `duration`, `audioUrl`, `coverImage`, `summary`, and `youtubeId`.
   - **Non-destructive by default:** Existing `.mdx` files are never overwritten, preserving hand-crafted show notes and curated `resources`.
   - Optionally runs on a scheduled GitHub Action that opens a Pull Request whenever a new episode appears in the RSS feed.
3. **Enrich & Publish:** Edit/add show notes, resource links, and tags if desired, commit to `main`, and GitHub Actions automatically builds and deploys the updated static site to GitHub Pages.

---

## 7. Analytics, Metrics & LGPD Compliance

### 7.1 Architecture
- **Provider:** **Google Analytics 4 (GA4)** configured via `PUBLIC_GA4_MEASUREMENT_ID`.
- **Tracking Wrapper (`src/lib/analytics.ts`):**
  - All UI components call a single typed helper: `trackEvent(eventName, params)`.
  - Components never invoke `window.gtag` directly—keeping instrumentation clean, testable, and easy to extend or swap providers in the future.
  - Handles Astro View Transitions pageviews accurately (`astro:page-load`) without double-counting initial loads.

### 7.2 LGPD Cookie Consent (Google Consent Mode v2)
- Because *Cloud Casters* launches in Brazil (`pt-BR`), analytics respects **LGPD** out of the box:
  - Initializes Google Consent Mode v2 with `analytics_storage: 'denied'`, `ad_storage: 'denied'`, `ad_user_data: 'denied'`, and `ad_personalization: 'denied'` by default before user interaction.
  - Displays a non-intrusive, BeatX-styled **LGPD Cookie Banner** on first visit (`Aceitar cookies de análise` / `Recusar` + link to `/privacidade/`).
  - Persists user decision in `localStorage` (`cc-consent`) and updates `gtag('consent', 'update', ...)` immediately upon acceptance.
  - Footer and `/privacidade/` include a **"Gerenciar cookies"** button so visitors can change or revoke consent at any time.

### 7.3 Custom Event Taxonomy

| Category | Event Name | Key Parameters | Trigger |
| --- | --- | --- | --- |
| **Audio** | `audio_play` | `episode_slug`, `episode_number`, `source_surface` (`hero`, `card`, `detail`, `player`) | User starts or resumes audio playback |
| **Audio** | `audio_pause` | `episode_slug`, `current_time_sec`, `percent_complete` | User pauses audio |
| **Audio** | `audio_progress` | `episode_slug`, `milestone` (`25`, `50`, `75`, `100`) | Playback crosses each quartile once per session/episode |
| **Audio** | `audio_speed_change` | `episode_slug`, `playback_rate` | User changes playback speed |
| **Video** | `media_mode_toggle` | `episode_slug`, `mode` (`audio`, `video`) | User switches between Audio and Video on episode page |
| **Video** | `video_watch_start` | `episode_slug`, `youtube_id` | YouTube IFrame transitions to playing |
| **Video** | `video_watch_progress` | `episode_slug`, `youtube_id`, `milestone` (`25`, `50`, `75`, `100`) | YouTube watch playback crosses quartile milestones |
| **Outbound & Clicks** | `subscribe_click` | `platform` (`spotify`, `apple`, `youtube`, `rss`, etc.), `placement` (`hero`, `header`, `episode`, `footer`) | User clicks a podcast platform link |
| **Outbound & Clicks** | `resource_click` | `episode_slug`, `link_url`, `link_title` | User clicks a show-notes or resource card link |
| **UI** | `theme_toggle` | `theme` (`light`, `dark`) | User toggles Light/Dark mode |

---

## 8. Technical Architecture & Deployment

### Tech Stack
- **Framework:** Astro (latest stable, `output: 'static'`, `<ClientRouter />` View Transitions)
- **Language:** TypeScript (strict mode)
- **Styling:** Semantic CSS Custom Properties (Light/Dark tokens matching BeatX) + Tailwind CSS v4 (or pure scoped CSS)
- **Client Interactivity (Islands):** Minimal vanilla TypeScript / Preact islands strictly for the persistent audio player, YouTube video switcher, theme toggle, and LGPD consent banner
- **Content:** Astro Content Collections (`@astrojs/mdx`)
- **SEO & Feeds:** `@astrojs/sitemap`, JSON-LD (`PodcastSeries` + `PodcastEpisode`), OpenGraph & Twitter Card meta tags, `<link rel="alternate" type="application/rss+xml">` pointing to the podcast's external RSS feed

### Proposed Project Structure
```text
cloudcasters.github.io/
├── .github/workflows/
│   ├── deploy.yml               # Build Astro & deploy to GitHub Pages
│   └── sync-episodes.yml        # Optional scheduled RSS check -> opens PR
├── public/
│   ├── CNAME                    # Optional custom domain (if added later)
│   ├── favicon.svg
│   └── images/                  # Brand artwork, host avatars, default OG image
├── scripts/
│   └── import-episodes.ts       # RSS + YouTube -> Markdown/MDX scaffold helper
├── src/
│   ├── components/
│   │   ├── Header.astro
│   │   ├── Footer.astro
│   │   ├── ThemeToggle.astro
│   │   ├── EpisodeCard.astro
│   │   ├── SubscribeBar.astro
│   │   ├── PersistentPlayer.tsx # transition:persist docked audio player
│   │   ├── MediaToggle.tsx      # Audio/Video (YouTube) episode switcher
│   │   └── ConsentBanner.tsx    # LGPD cookie banner
│   ├── content/
│   │   ├── config.ts            # Zod schema for episodes collection
│   │   └── episodes/
│   │       └── pt-br/           # Launch episodes (MDX)
│   ├── i18n/
│   │   ├── config.ts            # Locales, defaultLocale, showSwitcher flag
│   │   ├── pt-br.ts             # Portuguese UI strings
│   │   ├── en.ts                # English UI strings scaffold
│   │   └── utils.ts             # t(), localized route helpers
│   ├── layouts/
│   │   └── BaseLayout.astro     # Head, theme script, ClientRouter, GA4, Player
│   ├── lib/
│   │   ├── analytics.ts         # trackEvent() + Consent Mode v2 wrapper
│   │   └── playerStore.ts       # Shared player state + localStorage sync
│   ├── pages/
│   │   ├── index.astro
│   │   ├── episodios/
│   │   │   ├── index.astro
│   │   │   └── [slug].astro
│   │   ├── sobre.astro
│   │   ├── privacidade.astro
│   │   └── 404.astro
│   └── styles/
│       ├── tokens.css           # BeatX-inspired Light & Dark design tokens
│       └── global.css
├── astro.config.mjs
├── package.json
└── WEBSITE.md
```

### Hosting & CI/CD
- **Target:** GitHub Pages (`https://cloudcasters.github.io`), compatible with a future custom domain via `public/CNAME` and `site` in `astro.config.mjs`.
- **Deployment:** Official Astro GitHub Actions workflow (`withastro/action` + `actions/deploy-pages`) triggered on push to `main`.
- **Quality Targets:**
  - Lighthouse Performance, Accessibility, Best Practices, and SEO ≥ 95 on desktop & mobile.
  - Full keyboard navigation for the persistent audio player, Audio/Video toggle, and LGPD banner.

---

## 9. Implementation Roadmap & Inputs Needed

### Suggested Build Phases
1. **Phase 1 — Foundation & Design System:** Initialize Astro + TypeScript + i18n scaffolding (`pt-BR` active, `en` ready), implement BeatX-inspired Light-first + Dark theme tokens, `BaseLayout`, Header, Footer, and `ThemeToggle`.
2. **Phase 2 — Content & Core Pages:** Define `episodes` Content Collection schema, build `Home`, `Episodes`, `Episode Detail`, `About/Hosts`, `Privacy/LGPD`, and `404` pages with sample episodes, plus `scripts/import-episodes.ts` for RSS/YouTube scaffolding.
3. **Phase 3 — Persistent Player & Audio/Video Toggle:** Build the `transition:persist` global audio player (`localStorage` resume/speed/volume) and Episode Detail Audio/Video YouTube toggle with mutual pause coordination.
4. **Phase 4 — GA4 Analytics, LGPD & Deployment:** Implement `src/lib/analytics.ts`, Consent Mode v2 + LGPD banner, custom event hooks (audio, video, clicks), SEO/JSON-LD metadata, and GitHub Actions deployment to GitHub Pages.

### Inputs to Provide Before / During Build
- [ ] **Podcast RSS feed URL** (from your external podcast host)
- [ ] **YouTube channel URL** (and sample episode YouTube video IDs)
- [ ] **Subscribe platform URLs** (Spotify, Apple Podcasts, YouTube, Pocket Casts, etc.)
- [ ] **GA4 Measurement ID** (`G-XXXXXXXXXX`)
- [ ] **Brand assets:** *Cloud Casters* logo, podcast cover art, brand color overrides (if any), and host bio(s)/photo(s)/social links
- [ ] **Domain choice:** Stay on `https://cloudcasters.github.io` or configure a custom domain
