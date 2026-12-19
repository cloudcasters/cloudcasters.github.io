# Intent: Cloud Casters Podcast UI Redesign (Velixa Studio Aesthetic)

- **Status**: Confirmed via `/grill-me` & verified via `source-driven-development`
- **Target Repo**: `cloudcasters.github.io`
- **Detected Stack Versions** (from `package.json` / `package-lock.json`):
  - `astro`: `5.18.2` (`sharp` installed for `astro:assets` `<Image />` optimization)
  - `tailwindcss` + `@tailwindcss/vite`: `4.3.5`
  - `preact`: `10.29.8` + `@astrojs/preact`: `4.1.3`
  - `@astrojs/mdx`: `4.3.14`
  - `@playwright/test`: `1.66.1` + `@axe-core/playwright` / `axe-core`: `4.14.1`
  - Proposed font package: `@fontsource/poppins` (`5.3.1` on npm)
- **Reference Template**: Astro "Podcast" Theme by VelixaThemes
  - Listing: https://astro.build/themes/details/podcast/
  - Live Demo: https://velixathemes.com/demo/podcast/preview.html (`https://velixathemes.com/demo/podcast/`)

---

## 1. Confirmed Statement of Intent

- **Outcome**: Redesign Cloud Casters into a flagship, studio-grade editorial podcast site modeled directly on the Velixa Astro "Podcast" template's layout, typography, stepped surface hierarchy, and audio-first craft — adapted authentically to Cloud Casters.
- **User**: Listeners discovering, browsing, and playing Cloud Casters episodes (`pt-BR` default, `en` dictionary parity maintained) on desktop and mobile, landing in Light mode by default with an optional Dark mode toggle.
- **Why now**: The current UI looks generic (unloaded webfont families falling back to system fonts, SaaS-indigo palette, noisy colored-dot subscribe pills, basic card layout) and breaks the expectation of a professional podcast website.
- **Success**: Every route (`/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`) delivers Velixa's unmistakable editorial podcast polish across both Light (default) and Dark studio modes while keeping 100% of existing audio, video, LGPD, analytics, SEO, i18n, and WCAG 2.1 AA guarantees passing.
- **Constraints**:
  - Preserve Astro 5 static output (`output: 'static'`), `ClientRouter` View Transitions, and `transition:persist` on `PersistentPlayer` and `ConsentBanner`.
  - Preserve lazy `youtube-nocookie.com` embeds with audio/video mutual pause, LGPD default-denied Google Consent Mode v2, all 10 GA4 custom events, 100% `pt-br`/`en` i18n key parity, and non-destructive `scripts/import-episodes.ts` compatibility.
  - Pass `npm run format:check && npm run test:all` with **zero critical or serious WCAG 2.1 AA axe-core violations** in both `light` and `dark` themes on `desktop-chromium` and `mobile-chromium`.
- **Out of scope**:
  - Fabricated listener ratings/reviews (e.g., "4.9 from 12,000+ reviews") and fake download stats.
  - Paid membership tiers (`Podcast Plus` `$6/mo`).
  - Blog / Journal section, sponsorship pages, or backend guest-application/contact forms.
  - Changing the `CNAME` / domain configuration.

---

## 2. Visual Design System & Tokens (`src/styles/tokens.css` & `src/styles/global.css`)

### 2.1 Theme Strategy

- **Light-first default** (`data-theme="light"`): Translates Velixa's warm studio editorial polish onto a warm alabaster/paper light palette (inspired by Velixa's own `--paper: #f6f4f1` surface language), avoiding cold blue-gray SaaS defaults.
- **Dark studio toggle** (`data-theme="dark"`): Preserves the existing `ThemeToggle` and no-FOUC inline `<head>` script (`cc-theme` in `localStorage`), rendering Velixa's exact obsidian studio palette (`#050505` canvas, `#121212` cards, `#242424` hairlines, warm amber radial studio lighting).
- **Tailwind CSS v4 CSS-First Wiring** (`src/styles/global.css`):
  - Declare `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));` so any `dark:*` utility targets `html[data-theme="dark"]` instead of `prefers-color-scheme`.
  - When exposing runtime-switched CSS variables (such as fonts or `--cc-*` color tokens) to Tailwind utilities, use **`@theme inline`** (not plain `@theme`) so Tailwind preserves `var(--...)` references at runtime instead of baking static values at compile time.

### 2.2 Color Palette (Warm Studio Amber/Orange)

All `--cc-*` tokens must maintain WCAG 2.1 AA contrast (`>= 4.5:1` normal text, `>= 3:1` large text & UI controls) in both themes:

| Role                                                 | Light Mode (Default — Warm Paper)                                                                                 | Dark Mode (Velixa Obsidian Studio)                                                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Page canvas (`--cc-bg-canvas`)                       | `#faf9f7`                                                                                                         | `#050505`                                                                                                         |
| Alternating soft band (`--cc-bg-surface-subtle`)     | `#f3efe9`                                                                                                         | `#0c0c0c`                                                                                                         |
| Primary card surface (`--cc-bg-surface`)             | `#ffffff`                                                                                                         | `#121212`                                                                                                         |
| Elevated / hover card (`--cc-bg-surface-elevated`)   | `#f6f4f1`                                                                                                         | `#171717`                                                                                                         |
| Sticky header / docked player backdrop               | `rgba(250, 249, 247, 0.84)` (`blur(14px)`)                                                                        | `rgba(5, 5, 5, 0.72)` (`blur(14px)`)                                                                              |
| Hairline border (`--cc-border-subtle`)               | `#e5dfd7`                                                                                                         | `#242424`                                                                                                         |
| Strong / hover border (`--cc-border-strong`)         | `#cfc6ba`                                                                                                         | `#3a3a3a`                                                                                                         |
| Primary text (`--cc-text-primary`)                   | `#161616`                                                                                                         | `#f5f5f5`                                                                                                         |
| Secondary text (`--cc-text-secondary`)               | `#4a4642`                                                                                                         | `#d4d4d4`                                                                                                         |
| Muted body / captions (`--cc-text-muted`)            | `#5f5a54`                                                                                                         | `#a3a3a3`                                                                                                         |
| Dim / copyright (`--cc-text-dim`)                    | `#6f6962`                                                                                                         | `#8a8a8a`                                                                                                         |
| Brand accent primary (`--cc-accent-primary`)         | `#c2410c` (burnt studio orange)                                                                                   | `#f2872e`                                                                                                         |
| Brand accent hover (`--cc-accent-primary-hover`)     | `#9a3412`                                                                                                         | `#cc611a`                                                                                                         |
| Accessible accent text/links (`--cc-accent-text`)    | `#9a3412` (`#8a3e0b` high-contrast ink)                                                                           | `#ffb15c`                                                                                                         |
| Accent translucent tint (`--cc-accent-soft`)         | `rgba(234, 88, 12, 0.10)`                                                                                         | `rgba(242, 135, 46, 0.12)`                                                                                        |
| Accent hairline border (`--cc-accent-border`)        | `rgba(194, 65, 12, 0.28)`                                                                                         | `rgba(242, 135, 46, 0.25)` (`0.30` on focal cards)                                                                |
| Headline italic accent gradient (`--cc-grad-accent`) | `linear-gradient(90deg, #b45309 0%, #c2410c 50%, #9a3412 100%)`                                                   | `linear-gradient(90deg, #ffb15c 0%, #f2872e 50%, #e2661a 100%)`                                                   |
| Primary CTA button gradient (`--cc-grad-btn`)        | `linear-gradient(180deg, #c2410c 0%, #9a3412 100%)` + solid fallback `#b4430c` (`5.18:1`–`7.31:1` with `#ffffff`) | `linear-gradient(180deg, #c2410c 0%, #9a3412 100%)` + solid fallback `#b4430c` (`5.18:1`–`7.31:1` with `#ffffff`) |
| Focal card / player gradient (`--cc-bg-focal`)       | `linear-gradient(180deg, #fff6ed 0%, #ffffff 55%)`                                                                | `linear-gradient(180deg, #1a120b 0%, #121212 55%)`                                                                |
| Hero ambient radial spotlight (`::before`)           | `radial-gradient(rgba(242, 135, 46, 0.18) 0%, rgba(251, 177, 92, 0.08) 42%, transparent 72%)`                     | `radial-gradient(#f2872e73 0%, #c45a122e 40%, #0000 70%)`                                                         |
| High-contrast header CTA (`.cc-btn-contrast`)        | `#161616` bg / `#ffffff` text                                                                                     | `#ffffff` bg / `#111111` text                                                                                     |
| Focus outline (`:focus-visible`)                     | `2px solid #c2410c` (`outline-offset: 3px`)                                                                       | `2px solid #ffb15c` (`outline-offset: 3px`)                                                                       |

### 2.3 Typography (Self-Hosted Poppins)

- **Font Family (Stable Self-Hosted Path)**: Install `@fontsource/poppins` (`5.3.1`) and import only the 5 required subsets in `src/layouts/BaseLayout.astro`:
  - `@fontsource/poppins/300.css`, `@fontsource/poppins/400.css`, `@fontsource/poppins/500.css`, `@fontsource/poppins/500-italic.css`, `@fontsource/poppins/600.css`.
  - _(Reconciled choice)_: Chosen over Astro 5.7+'s `experimental.fonts` (`fontProviders.fontsource()`) to keep builds 100% deterministic/offline-safe in CI and avoid relying on an `experimental` API flag. Keep monospace fallback for MDX code blocks and `tabular-nums` for durations/timestamps.
- **Type Scale & Tracking**:
  - **Homepage Hero H1**: `clamp(2.375rem, 6vw, 4.25rem)` (`38px` -> `68px`), weight `600`, `line-height: 1.08`, `letter-spacing: -0.03em`, `text-wrap: balance`, `max-width: 820px`.
  - **Inner Page Hero H1**: `clamp(2.125rem, 5vw, 3.5rem)` (`34px` -> `56px`), weight `600`, `line-height: 1.1`, `letter-spacing: -0.03em`.
  - **Episode Detail H1**: `clamp(1.875rem, 4.4vw, 3.125rem)` (`30px` -> `50px`), weight `600`, `line-height: 1.1`, `letter-spacing: -0.03em`, left-aligned.
  - **Section H2**: `clamp(1.875rem, 4vw, 2.75rem)` (`30px` -> `44px`), weight `600`, `line-height: 1.15`, `letter-spacing: -0.02em`, `text-wrap: balance`.
  - **Episode Row H3**: `1rem` (`16px`), weight `500`, `line-height: 1.35`.
  - **Lead Copy**: `1.0625rem` (`17px`), muted text.
  - **Body Copy**: `0.9375rem` (`15px`), weight `400`, `line-height: 1.65` (`1.0625rem` / `1.75` inside `.cc-prose` show notes).
  - **Nav / Buttons**: `0.875rem` (`14px`), weight `500`.
  - **Meta / Small**: `0.8125rem` (`13px`).
  - **Eyebrow**: `0.78125rem` (`12.5px`), weight `500`, `--cc-accent-text`, `letter-spacing: 0.02em`, prefixed with a `6px x 6px` circular amber dot (`--cc-accent-primary`).
- **Signature Accent Span (`.cc-accent-italic`)**: `font-style: italic`, `font-weight: 500`, solid accessible fallback `color: var(--cc-accent-text)` first, with gradient clipping scoped inside `@supports (background-clip: text) or (-webkit-background-clip: text)` (`background: var(--cc-grad-accent); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: 4px;`). Include `@media (forced-colors: active) { background: none; color: inherit; }` so Windows High Contrast mode never renders invisible transparent text.

### 2.4 Layout, Geometry & Motion

- **Container Max-Width**: `1180px` (`--cc-container-max`); narrow reading/FAQ container `780px` (`--cc-container-narrow`).
- **Horizontal Gutter**: `24px` desktop, `18px` mobile (`<= 600px`).
- **Section Vertical Rhythm**: `110px` desktop (`> 960px`), `80px` tablet (`<= 960px`), `68px` mobile (`<= 600px`); hero override `80px 0 60px` desktop, `56px 0 44px` mobile.
- **Border Radii**:
  - `--cc-radius-lg: 22px` (hero studio media card, bento cards, host card, spotlight sidebar card, inline audio player, vertical featured episode cards)
  - `--cc-radius-md: 14px` (horizontal episode rows, FAQ items, takeaway cards, chapter rows)
  - `--cc-radius-sm: 10px` (buttons, badges, `88x88` row thumbnails)
  - `--cc-radius-pill: 999px` (pills, audience chips, episode overlay badges)
- **Shadows & Transitions**:
  - Primary CTA shadow: `0 10px 30px -10px rgba(242, 135, 46, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.25)` with subtle `-2px` hover lift.
  - Focal player/spotlight shadow: `0 30px 80px -40px rgba(242, 135, 46, 0.35)` (dark) / soft warm elevation shadow in light mode.
  - Easing: `cubic-bezier(0.2, 0.7, 0.2, 1)` (`0.2s` fast / `0.35s` standard); respects `prefers-reduced-motion: reduce`.

---

## 3. Shared Components & Shell

### 3.1 Sticky Header (`src/components/Header.astro`)

- `height: 76px`, sticky translucent backdrop (`-webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);` with high-opacity fallback background when unsupported), subtle bottom border.
- **Left**: `34x34px` circular brand mark (high-contrast circle with minimalist studio mic/wave icon) + `19px` semibold `Cloud Casters` wordmark.
- **Center**: Horizontal nav (`Início`, `Episódios`, `Sobre`), `14px` weight `500`; active link uses `--cc-accent-text` with a `2px` bottom amber gradient indicator bar.
- **Right**: Existing `ThemeToggle` icon button (matching `42x42px` / `8px`–pill hairline button craft) + high-contrast `Assinar` CTA button (`.cc-btn-contrast`, scrolls/navigates to `#subscribe` platforms strip).
- **Mobile**: Collapses nav + CTA into the accessible drawer menu (`aria-expanded`, Escape close, `astro:page-load` re-bind guard).

### 3.2 Structured 4-Column Footer (`src/components/Footer.astro`)

- `border-top: 1px solid var(--cc-border-subtle)`, `padding: 56px 0 30px`.
- **Top Grid (`1.4fr 1fr 1fr 1.4fr`, `gap: 40px`)**:
  1. Brand mark + concise show tagline + circular `38x38px` bordered social buttons (GitHub, YouTube, etc.).
  2. **O Podcast**: `Início`, `Episódios`, `Sobre`.
  3. **Ouça agora**: Spotify, Apple Podcasts, YouTube, Pocket Casts, RSS (preserving `data-track-subscribe` + `data-track-placement="footer"`).
  4. **Privacidade & Legal**: `Política de Privacidade` (`/privacidade/`) + `Gerenciar cookies` (`data-open-consent`).
- **Bottom Bar**: `13px` dim text — copyright on left, privacy & RSS feed links on right.

### 3.3 Monochrome Listening Platforms Strip (`src/components/SubscribeBar.astro`)

- Replaces the current colored-dot pills with Velixa's **clean monochrome SVG platform links** (Spotify, Apple Podcasts, YouTube, Pocket Casts, RSS) in two layout variants:
  - `strip`: centered horizontal bar with muted caption (`"Ouça grátis na sua plataforma favorita"`), used on Homepage, Archive, and About.
  - `grid`: compact `2x3` bordered button grid inside the sticky Episode Detail `"Ouça em"` sidebar card.
- Preserves `data-track-subscribe={platform.id}` and `data-track-placement={placement}` for GA4 `subscribe_click` telemetry.

### 3.4 Dual Episode Card System (`src/components/EpisodeCard.astro`)

- **Horizontal Compact Row (`variant="row"`, default for lists & archives)**:
  - `14px` radius, hairline border, `1px` hover border elevation.
  - Left: `88x88px` square episode artwork (`10px` radius, `object-fit: cover`, subtle hover zoom).
  - Middle: single-line accent metadata (`Episódio #N · DD mmm AAAA · MM:SS`, plus subtle `YouTube` badge if `youtubeId` exists), `16px` medium title linking to `/episodios/[slug]/`, muted 2-line summary.
  - Right: circular bordered play/pause button wired to delegated `data-play-episode` attributes (`aria-pressed`, play/pause state sync with `PersistentPlayer`).
- **Vertical Featured Card (`variant="card"`, for featured/related grids)**:
  - `22px` radius, hairline border.
  - Top artwork frame with floating dark-glass `Episódio #N` pill (top-left) and subtle bottom dark scrim with clock icon + duration (bottom-right).
  - Body: accent tag/date metadata, bold title, 3-line summary, hairline divider, footer row with guest/host attribution on left and circular play button on right.

### 3.5 Persistent Islands (`PersistentPlayer.tsx` & `ConsentBanner.tsx`)

- Restyle both `transition:persist` islands to use the new warm paper / obsidian amber design tokens, Poppins typography, and `22px` / `14px` / `999px` radii.
- Keep `transition:persist` **without** `transition:persist-props` so both islands preserve internal DOM/audio state across `ClientRouter` navigations while still accepting updated `locale` props if routes change language in the future.
- Keep `PersistentPlayer` docked at bottom (and minimized pill mode), syncing `data-player-active` body padding and `ConsentBanner` dynamic bottom offset (`bottom-4` / `bottom-20` / `bottom-36` / `bottom-48`).

---

## 4. Page-by-Page Architecture

### 4.1 Homepage (`src/pages/index.astro`) — Authentic Editorial Showcase

Top-to-bottom section sequence (no fake ratings, fake download stats, paid membership, blog, or backend guest forms):

1. **Centered Editorial Hero**:
   - Warm radial amber spotlight (`::before`) centered behind the hero.
   - Dot-prefixed eyebrow (`• Podcast de Engenharia Cloud & Arquitetura`).
   - Centered `68px` balanced H1 with signature italic amber-gradient middle phrase.
   - Centered muted tagline (`max-width: 600px`).
   - Dual CTA row: primary glowing amber gradient button (`▶ Ouvir último episódio` triggering `data-play-episode` on latest episode) + subtle hairline ghost button (`Explorar episódios` linking to `/episodios/`).
   - **Featured Latest Episode Studio Card** (`22px` radius, `16:9` / widescreen): displays the bespoke studio condenser microphone visual (or episode artwork), centered high-contrast circular play button surrounded by translucent concentric pulse rings (wired to play the latest episode), and a dark glass bottom overlay bar showing `Episódio #N · Novo`, episode title, and duration — with a link to show notes. Gracefully falls back to an editorial empty state if zero published episodes exist.
2. **Monochrome Listening Platforms Strip (`#subscribe`)**:
   - Centered caption + clean monochrome SVG platform bar (`placement="hero"`).
3. **Topics Bento Grid ("O que _discutimos_")**:
   - Centered H2 with italic amber accent + subtitle.
   - Asymmetric 5-card bento (`22px` radius, hairline borders):
     - **Row 1 (2 wide 50/50 cards)**:
       - Card 1 (_Arquitetura Cloud & Sistemas Distribuídos_): amber-tinted rounded-square icon badge, title, description, plus a recessed panel displaying a stylized **amber vertical-bar audio waveform graphic**.
       - Card 2 (_Engenharia & Produção_): icon badge, title, description, plus a recessed panel embedding **up to 2 clickable mini episode previews** pulled dynamically from published episodes (`44x44` thumb + title + `Ep. #N · duration`).
     - **Row 2 (3 equal cards)**: e.g., _Cloud Native & Kubernetes_, _DevOps, SRE & Observabilidade_, _Carreira & Liderança Técnica_ — each with amber icon badge, description, and link into `/episodios/` (pre-filtering by tag where matching).
4. **Latest Episodes + Sticky Spotlight Split (~62% / 38%)**:
   - Centered H2 (`Últimos *episódios*`) + subtitle.
   - **Left column**: Stack of up to 5 **horizontal compact episode rows** (`variant="row"`) + `"Ver todos os episódios →"` link.
   - **Right column (`position: sticky; top: 100px`)**: Warm-lit focal card (`--cc-bg-focal`, `--cc-accent-border`, `22px` radius) serving as **"Acompanhe o Cloud Casters"** (Subscribe / Watch on YouTube spotlight card: cadence/value bullets with amber checkmarks + primary CTA to YouTube/Spotify/RSS — replacing Velixa's paid `Podcast Plus` card authentically).
5. **Meet Your Host ("Quem faz o _podcast_")**:
   - Full-width horizontal split card (`22px` radius, hairline border): left portrait frame (drop-in slot for real host photo with editorial fallback) | right amber-dot role eyebrow, host name, bio, circular `38x38px` social buttons, and `Sobre o podcast →` link to `/sobre/`. Supports alternating zigzag layout automatically if additional hosts are added to `SITE.hosts`.
6. **Audience Pill Cloud ("Para quem é _este podcast_")**:
   - Centered H2 + wrapping cloud of dark/paper hairline pills (`999px` radius), each prefixed with a tiny glowing amber dot (e.g., `Arquitetos Cloud`, `Engenheiros de Software`, `SREs & DevOps`, `Tech Leads & Staff Engineers`, `Quem constrói sistemas em produção`) + centered CTA button.
7. **FAQ Accordion ("Perguntas _frequentes_")**:
   - Centered H2 + narrow (`780px`) vertical stack of hairline-bordered native `<details name="cc-faq">` elements (`14px` radius, amber `+`/`×` toggle, first item `open` by default) covering real podcast questions (cadência, onde ouvir, áudio vs. vídeo no YouTube, como sugerir temas). Native `name` grouping delivers an exclusive accordion across modern browsers with zero JS and zero View Transition listener re-binding risk (degrading gracefully to independent disclosures on older browsers).
8. **Atmospheric Final CTA Banner**:
   - Full-width warm-lit editorial closer with ambient amber glow, H2 with italic accent phrase, concise pitch, and primary glowing `"▶ Começar a ouvir"` / `"Explorar episódios"` CTA.

### 4.2 Episodes Archive (`src/pages/episodios/index.astro`)

1. **Centered Page Hero**: Warm radial spotlight glow, breadcrumb (`Início / Episódios`), `56px` H1 (`Todos os *episódios*`), episode count & subtitle.
2. **Filter & Search Bar**: Clean Velixa-style toolbar combining keyword search input (matches title, summary, tags) + Season & Tag filter controls + live visible count (`Mostrando X de Y episódios`) + clear filters button. Bound safely via `astro:page-load` with `dataset.bound = 'true'`.
3. **Episodes List**: Full-width stack of **horizontal compact episode rows** (`variant="row"`), with empty-filter and empty-catalog graceful states.
4. **Bottom Strip**: Monochrome Listening Platforms strip.

### 4.3 Episode Detail (`src/pages/episodios/[slug].astro`)

1. **Split Episode Hero**:
   - Warm radial spotlight glow.
   - **Left**: Large `1:1` square episode cover (`22px` radius) with dark-glass bottom-left overlay pill (`Temporada S · Episódio #N` or `Episódio #N`).
   - **Right**: Breadcrumb (`Início / Episódios / Episódio #N`), amber-dot primary tag eyebrow, `50px` left-aligned H1, muted summary lead, **Host/Guest lockup** (avatars/initials + names & roles), and inline icon metadata bar (Episode #, Date, Duration, Video badge if `youtubeId` exists).
2. **2-Column Content + Sticky Sidebar (~65% / 35%)**:
   - **Left Column**:
     - **Upgraded Warm-Lit Inline Player / `MediaToggle` Card (`src/components/MediaToggle.tsx`)**:
       - Warm focal gradient (`--cc-bg-focal`), `--cc-accent-border`, `22px` radius, ambient shadow.
       - When `youtubeId` is present: WAI-ARIA APG compliant `tablist` (`role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls`, roving `tabIndex`, `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard support); lazy-mounts `youtube-nocookie.com` iframe only on Video tab selection with mutual pause via `playerStore`.
       - **Audio tab (and Audio-only episodes)**: Full Velixa-inspired inline audio player synced bidirectionally with `playerStore` (circular play/pause button, episode label & title, `-15s` / `+15s` skip buttons, seek scrubber with elapsed & total duration, mute/volume control, and `1x`–`2x` playback speed cycler) — keeping the persistent bottom `PersistentPlayer` dock seamlessly synchronized across navigation. Per Preact v10 native DOM event semantics, bind range sliders with **`onInput`** (not `onChange`) and use **`class`** (not `className`).
     - **Show Notes Prose**: `.cc-prose` inside a refined surface card with amber links, amber-accented blockquotes, and dark code blocks.
     - **Key Takeaways** _(rendered when `data.takeaways` is non-empty)_: Section heading + vertical stack of hairline-bordered `14px` cards, each with a square amber-tinted numbered badge (`1`, `2`, `3`...).
     - **Clickable Chapters / Timestamps** _(rendered when `data.chapters` is non-empty)_: Interactive chapter rows (`00:00`, `05:30`, etc.) with tabular-nums timestamp badges that seek the episode via `playerStore` (starting playback if not yet active on that episode).
     - **About the Guest(s)** _(rendered when `data.guests` is non-empty)_: Velixa-style bio card(s) with portrait/initials, name, role, bio, and optional link.
     - **Curated Resources** _(when `data.resources` is non-empty)_: 2-column hairline resource cards preserving `data-track-resource`, `data-episode-slug`, `data-link-title`, `data-link-url`.
     - **Tags & Previous / Next Episode Navigation**: 2-column prev/next cards.
   - **Right Sticky Sidebar (`position: sticky; top: 100px`)**:
     - **"Ouça em" Card**: `22px` radius card containing `SubscribeBar` in `grid` (`2x3`) monochrome layout with episode-specific `platformOverrides` (`placement="episode"`).
     - **Show / YouTube Spotlight Card**: Compact warm-lit companion card linking to the full catalog or YouTube channel.

### 4.4 About (`src/pages/sobre.astro`), Privacy (`src/pages/privacidade.astro`) & 404 (`src/pages/404.astro`)

- **`/sobre/`**: Centered glowing page hero → 2-column **Origin Story** split (bespoke studio booth visual on left + dot-eyebrow, H2 with italic accent, narrative copy on right) → 4-column **Philosophy** cards (`Sem jargão vazio`, `Profundidade prática`, `Notas úteis`, `Áudio e vídeo`) with amber-tinted icon badges → **Host Showcase** card → **Audience Pills** → **Monochrome Platforms Strip**.
- **`/privacidade/` & `/404`**: Updated to the warm paper / obsidian studio design tokens and Poppins editorial headers; `/privacidade/` keeps `ConsentBanner mode="inline"` and `localStorage` key transparency list intact.

---

## 5. Content Schema & Data Extensions

### 5.1 Backwards-Compatible MDX Frontmatter (`src/content/schema.ts`)

Extend `episodeSchema` (continuing to import `{ z } from 'astro/zod'`, Astro 5's recommended aligned Zod entrypoint) with strictly **optional** fields (defaulting to `[]`) so existing episodes and `scripts/import-episodes.ts` continue working with zero breaking changes:

- `takeaways`: `z.array(z.string().trim().min(1)).default([])`
- `chapters`: `z.array(z.object({ time: z.string().trim().regex(durationPattern), title: z.string().trim().min(1) })).default([])` (helper converts `MM:SS` / `H:MM:SS` to seconds for `playerStore.seekTo()`)
- `guests`: `z.array(z.object({ name: z.string().trim().min(1), role: z.string().trim().optional(), bio: z.string().trim().optional(), avatarUrl: z.string().trim().min(1).optional(), url: safeHttpUrl.optional() })).default([])`

Enrich existing sample episodes (`ep-001`, `ep-002`) with real `takeaways` and `chapters` so the new Episode Detail components are exercised visually and in E2E tests.

### 5.2 Site Data & i18n (`src/data/site.ts`, `src/i18n/pt-br.ts`, `src/i18n/en.ts`)

- Add structured data in `src/data/site.ts` for Topics Bento items, Audience pills, FAQ items, and About Philosophy pillars (localized `Record<Locale, ...>`).
- Add all new UI strings to **both** `src/i18n/pt-br.ts` and `src/i18n/en.ts`, preserving 100% key parity enforced by TypeScript and `tests/unit/i18n.test.ts`.

---

## 6. Visual Assets & Drop-In Strategy

Split assets according to Astro 5's official image pipeline (`src/assets/` for optimized build-time layout imagery via `astro:assets` `<Image />` + `sharp`; `public/images/` for static string URLs shared across OG/Twitter meta, JSON-LD, Preact islands, and RSS imports):

1. **Hero Studio Visual** (`src/assets/images/studio-hero.png` rendered via `<Image />` from `astro:assets`): Warm amber-lit widescreen condenser broadcast microphone in a refined studio setting — automatically converted to WebP with static `width`/`height` for zero CLS.
2. **About Studio Booth Visual** (`src/assets/images/studio-about.png` rendered via `<Image />` from `astro:assets`): Editorial studio desk / microphone booth image for the `/sobre/` Origin Story split — automatically optimized at build time.
3. **Cloud Casters Cover Art** (`public/images/podcast-cover.png`, keeping `public/images/podcast-cover.svg` fallback if referenced): Crisp square (`1:1`) editorial podcast cover matching the warm obsidian & amber studio identity — kept in `public/images/` so absolute string URLs work seamlessly in `episodeSchema`, OpenGraph/Twitter `<meta>`, JSON-LD, `PersistentPlayer`, and `scripts/import-episodes.ts` (rendered with explicit `width` and `height` attributes).
4. **Host Portrait Drop-In Slot**: Keep `SITE.hosts[0].avatarUrl` cleanly wired so dropping a photo into `public/images/host-fabricio.jpg` (or setting `avatarUrl`) swaps in immediately; render a refined warm-studio editorial portrait/monogram frame when `avatarUrl` is unset.

---

## 7. Verification & Quality Gates

Before considering implementation complete:

1. Visual inspection in Light mode (default) and Dark mode on desktop (`1440px`) and mobile (`390px`) across `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, and `/404`.
2. Verify all interactive flows:
   - Hero play button, horizontal row play button, inline Episode Detail player controls, and clickable chapter timestamps all drive `playerStore` and stay synced with the docked `PersistentPlayer` across Astro View Transitions.
   - `MediaToggle` lazy-loads `youtube-nocookie.com` only on Video tab selection and enforces audio/video mutual pause.
   - Theme toggle switches cleanly with zero FOUC on reload and View Transitions.
   - LGPD `ConsentBanner` remains default-denied and avoids overlapping the docked/minimized/error player states.
   - Archive search + season/tag filters work after client-side View Transition navigation.
3. Run full automated suite and confirm 100% pass:
   ```bash
   npm run format:check && npm run test:all
   ```
   (Prettier format check, `astro check && tsc --noEmit`, ESLint, Vitest unit & script tests, static Astro build, Playwright E2E + `@axe-core/playwright` WCAG 2.1 AA in both Light & Dark modes across desktop & mobile).

---

## 8. Source-Driven Verification, Reconciliations & Unverified Items

### 8.1 Reconciliations Applied from Official Documentation

1. **WCAG 2.1 AA Contrast Fix on Primary CTA Button Gradient**:
   - _Finding_: Calculating exact WCAG 2.1 relative luminance (SC 1.4.3) showed the original top gradient stops (`#d95d18` at `3.80:1` in Light and Velixa's `#cc611a` at `3.97:1` in Dark) fail the `>= 4.5:1` requirement for `14px` white button text.
   - _Reconciliation_: Darkened the primary button gradient to `#c2410c` (`5.18:1`) → `#9a3412` (`7.31:1`) with a solid fallback `background-color: #b4430c` (`5.60:1`). All other planned text/surface pairs verified `>= 4.73:1` (up to `18.69:1`).
   - _Source_: https://www.w3.org/TR/WCAG21/#contrast-minimum
2. **Tailwind CSS v4 Data-Attribute Dark Mode & Dynamic CSS Variables**:
   - _Finding_: Tailwind CSS v4 defaults `dark:` to `prefers-color-scheme` and evaluates plain `@theme` entries statically at build time.
   - _Reconciliation_: Add `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));` in `src/styles/global.css`, and use **`@theme inline`** whenever mapping runtime-switched `--cc-*` variables or `--font-sans` to Tailwind theme tokens.
   - _Sources_: https://tailwindcss.com/docs/dark-mode , https://tailwindcss.com/docs/theme
3. **Astro 5 Local Images (`src/assets/` + `<Image />`) vs. `public/images/`**:
   - _Finding_: Astro 5 copies `public/` files verbatim without WebP/AVIF optimization or static dimension analysis, whereas `src/assets/` + `<Image />` from `astro:assets` (powered by `sharp`, already installed in `node_modules`) optimizes images automatically and prevents CLS.
   - _Reconciliation_: Place static editorial layout visuals (`studio-hero`, `studio-about`) in `src/assets/images/` and render via `<Image />`. Keep `podcast-cover.png` and host/episode drop-in paths in `public/images/` because string URLs are required for OG/Twitter meta tags, JSON-LD, `ActiveEpisodeSnapshot` inside Preact's `PersistentPlayer`, and `scripts/import-episodes.ts`.
   - _Source_: https://docs.astro.build/en/guides/images/
4. **Self-Hosted Poppins: Stable `@fontsource/poppins` vs. Astro 5 `experimental.fonts`**:
   - _Finding_: Installed `astro@5.18.2` exports `fontProviders` (`experimental.fonts` introduced in Astro 5.7+), while `@fontsource/poppins@5.3.1` provides explicit static weight + italic CSS imports (`300.css`, `400.css`, `500.css`, `500-italic.css`, `600.css`) with zero experimental flag and zero build-time network fetches.
   - _Reconciliation_: Standardize on `@fontsource/poppins` imported in `src/layouts/BaseLayout.astro` for deterministic offline/CI builds and stability.
   - _Sources_: https://docs.astro.build/en/guides/fonts/ , https://docs.astro.build/en/reference/experimental-flags/fonts/ , https://fontsource.org/fonts/poppins/install
5. **Astro 5 View Transitions (`ClientRouter`, `transition:persist`, `astro:before-swap`, `astro:page-load`) & `astro/zod`**:
   - _Finding_: Confirmed `<ClientRouter />` (replacing deprecated `<ViewTransitions />`), `astro:before-swap` for mutating `event.newDocument` before paint (preventing theme FOUC), `astro:page-load` for script re-binding, `transition:persist` (keeping state while still permitting prop updates, unlike `transition:persist-props`), and `import { z } from 'astro/zod'` (keeping Zod aligned with Astro 5's internal copy).
   - _Sources_: https://docs.astro.build/en/guides/view-transitions/ , https://docs.astro.build/en/guides/content-collections/
6. **Preact 10 Native Events & JSX Attributes**:
   - _Finding_: Raw Preact (without `preact/compat`) attaches standard DOM event listeners rather than React's synthetic `onChange`.
   - _Reconciliation_: Use `onInput` for continuous `<input type="range">` scrubbing/volume sliders in `MediaToggle.tsx` and `PersistentPlayer.tsx`, and keep standard HTML `class` attributes.
   - _Source_: https://preactjs.com/guide/v10/differences-to-react/
7. **Web Standards: Exclusive `<details name="...">`, WAI-ARIA Tabs, `background-clip: text`, `forced-colors`, `backdrop-filter`, `text-wrap: balance`**:
   - _Findings & Reconciliations_:
     - `<details name="cc-faq">` is Baseline (Chrome/Edge 120+, Safari 17.2+, Firefox 130+) — zero JS, immune to View Transition listener loss, degrades cleanly.
     - `MediaToggle` tablist follows WAI-ARIA APG Tabs (`role="tablist"`, `role="tab"`, `role="tabpanel"`, roving `tabIndex`, `ArrowLeft`/`ArrowRight`/`Home`/`End`).
     - `.cc-accent-italic` scopes `background-clip: text` + `-webkit-background-clip: text` + `color: transparent` inside `@supports`, sets an accessible solid `color: var(--cc-accent-text)` fallback, and resets under `@media (forced-colors: active)`.
     - Sticky translucent surfaces pair `-webkit-backdrop-filter: blur(14px)` with `backdrop-filter: blur(14px)` and a solid/high-opacity fallback background.
     - `text-wrap: balance` is Baseline and best limited to short headings (`<= 6` lines).
   - _Sources_:
     - https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details
     - https://developer.mozilla.org/en-US/docs/Web/CSS/background-clip
     - https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors
     - https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter
     - https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap
     - https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
     - https://www.w3.org/WAI/ARIA/apg/patterns/accordion/

### 8.2 Explicitly Flagged Unverified Items

- **UNVERIFIED — `axe-core@4.14.1` handling of `background-clip: text; color: transparent;` on `<h1>`/`<h2>` in Chromium**:
  - Official Deque `axe-core` rule documentation for the exact interaction between `axe-core@4.14.1`'s `color-contrast` check and `background-clip: text` + `color: transparent` could not be directly confirmed from a primary Deque spec page. Community/GitHub reports indicate `axe-core` typically marks gradient-clipped transparent text as `incomplete` rather than a hard `violation`, _unless_ the fallback or computed color trips a false positive.
  - **Mitigation**: Keep the solid accessible fallback `color: var(--cc-accent-text)` before `@supports`, ensure every gradient stop in both Light (`#b45309`–`#9a3412` on `#faf9f7` = `4.77:1`–`6.94:1`) and Dark (`#ffb15c`–`#e2661a` on `#050505` = `5.97:1`–`11.35:1`) independently exceeds WCAG AA, and verify empirically via `npm run build && npm run test:e2e` (`e2e/a11y.spec.ts`) during implementation. If `axe-core@4.14.1` flags a false-positive violation on `.cc-accent-italic`, switch `.cc-accent-italic` to solid `--cc-accent-text` or `-webkit-text-fill-color: transparent` with solid `color: var(--cc-accent-text)` (which satisfies both visual gradient rendering and computed `color` checks).
- **UNVERIFIED — Exact CSS file paths inside `@fontsource/poppins@5.3.1` until installed**:
  - Verified that `@fontsource/poppins` latest version is `5.3.1` and Fontsource documents per-weight/italic CSS imports (`300.css`, `400.css`, `500.css`, `500-italic.css`, `600.css`), but the exact file list inside `node_modules/@fontsource/poppins/` has not yet been inspected locally because the package is not installed yet. Confirm those exact 5 file paths immediately after `npm install @fontsource/poppins`.
