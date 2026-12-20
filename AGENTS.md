# Cloud Casters (`cloudcasters.github.io`)

Static, dark-first podcast website for **Cloud Casters** (`pt-br` default, `en`-ready), deployed to GitHub Pages at `https://cloudcasters.org`.

## Tech Stack

- **Framework**: Astro 5 (`output: 'static'`, Content Layer API, `ClientRouter` View Transitions)
- **Islands**: Preact 10 (`@astrojs/preact`, `jsxImportSource: "preact"`)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) + `--cc-*` design tokens (`@fontsource/poppins` self-hosted)
- **Content**: MDX (`@astrojs/mdx`) validated with `astro/zod`
- **Tooling**: Node.js 22, TypeScript 5 (`strict`), ESLint 9 flat config, Prettier (`prettier-plugin-astro`)
- **Testing**: Vitest (`jsdom` + v8 coverage), Playwright (`desktop-chromium` & `mobile-chromium`) + `@axe-core/playwright`

## Project Structure

```
src/
├── assets/images/             # Brand SVG (`cloudcasters-logo.svg`) & build-optimized studio PNGs (`astro:assets`)
├── content.config.ts          # Astro Content Layer collection (`episodes`)
├── content/
│   ├── schema.ts              # Zod frontmatter schema + `getEpisodeSlugFromId()`
│   └── episodes/pt-br/        # Episode MDX files (`<category>-ep-NNN-slug.mdx`, plus drafts)
├── data/site.ts               # Site metadata, podcast categories, subscribe platforms, topics, FAQ, hosts
├── i18n/                      # `config.ts`, `utils.ts` (`t()`, paths/dates/durations), `pt-br.ts`, `en.ts`
├── layouts/BaseLayout.astro   # HTML shell, favicons, no-FOUC dark-first theme, LGPD Consent Mode v2, ClientRouter, persistent islands
├── components/                # `.astro` UI + 3 Preact islands (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`)
├── lib/                       # `storage.ts`, `playerStore.ts`, `analytics.ts`, `seo.ts`, `rss.ts`, `duration.ts`
├── pages/                     # `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`, `/rss.xml`, `/rss/[category].xml`, `/chapters/[slug].json`
└── styles/                    # `tokens.css` (Obsidian Slate-Blue dark default / Cool Cloud Paper light), `global.css` (Tailwind + `.cc-*`)
public/                        # Unprocessed static assets (`.nojekyll`, `robots.txt`, favicons, `images/podcast-cover.{png,svg}`, `images/podcast-cover-rss.png`)
scripts/                       # `seed-episodes.ts` (Spotify + R2/manifest -> MDX), `verify-audio-metadata.ts` (HTTP HEAD), `audio-head.ts`
tests/                         # Vitest unit (`tests/unit/`) & script (`tests/scripts/`) tests + `setup.ts`
e2e/                           # Playwright E2E, characterization, RSS, theme & WCAG AA specs (`e2e/helpers/catalog.ts`, `e2e/fixtures/silent.mp3`)
docs/                          # `SPEC.md`, `PLAN.md`, `WEBSITE.md`, `intents/`, `specs/` (load only relevant sections)
.github/workflows/             # `ci.yml`, `deploy.yml` (GitHub Pages)
```

## Commands

| Task                       | Command                                                         |
| -------------------------- | --------------------------------------------------------------- |
| Dev server                 | `npm run dev`                                                   |
| Static build / preview     | `npm run build` / `npm run preview`                             |
| Typecheck (Astro + TS)     | `npm run check`                                                 |
| Lint / auto-fix            | `npm run lint` / `npm run lint:fix`                             |
| Format check               | `npm run format:check`                                          |
| Unit + script tests        | `npm run test:unit` (`npm run test:unit:coverage` for coverage) |
| E2E + WCAG AA tests        | `npm run build && npm run test:e2e`                             |
| Full CI-equivalent suite   | `npm run format:check && npm run test:all`                      |
| Seed episodes (R2/Spotify) | `npm run seed:episodes:dry` / `npm run seed:episodes`           |
| Verify R2 audio metadata   | `npm run verify:audio` (`-- --update` to sync frontmatter)      |

## Conventions & Patterns

- **Static-first Astro + Preact islands**: Default to `.astro` components. Use `.tsx` (`client:load`) only for stateful islands (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`). Import hooks from `preact/hooks` and use `class` (not `className`).
- **Persistent islands & delegated actions**: `PersistentPlayer` (`transition:persist="cc-audio-player"`) and `ConsentBanner` (`transition:persist="cc-consent-banner"`) survive `ClientRouter` navigations. Static markup triggers island actions via delegated attributes: `data-play-episode`, `data-chapter-jump`, `data-open-consent`, `data-track-subscribe`, and `data-track-resource`.
- **State, storage & events**:
  - Persist browser state only through `src/lib/storage.ts` (`cc-theme`, `cc-consent`, `cc-player-state`), which validates schemas, caps stored episode positions at 200, and falls back to in-memory storage when `localStorage` is restricted.
  - Validate any parsed `ActiveEpisodeSnapshot` JSON from DOM `data-*` attributes with `parseActiveEpisodeSnapshot()` before passing it to `playerStore`.
  - Manage playback via `playerStore` (`src/lib/playerStore.ts`, including `playEpisodeAt()` for chapter jumps). Cross-island signals use `window` `CustomEvent`s prefixed with `cc:` (`cc:theme-change`, `cc:consent-change`, `cc:media-mode-toggle`, `cc:video-telemetry`).
  - Send GA4 events only through typed `trackEvent()` in `src/lib/analytics.ts` or delegated `data-track-*` attributes.
- **Styling & theming**: Use `--cc-*` tokens from `src/styles/tokens.css` (ocean-blue brand palette `#0C7598` / `#0198DB` / `#91D9F8`) and `.cc-*` primitives from `src/styles/global.css` (`@custom-variant dark` binds `dark:*` to `html[data-theme="dark"]`). Never hardcode light-only or dark-only colors.
- **Content & i18n**: Query published episodes with `getCollection('episodes', ({ data }) => data.locale === locale && !data.draft)`, sort with `compareEpisodesNewestFirst()` from `src/lib/rss.ts` (`pubDate` desc, `episodeNumber` desc, `slug` asc), and derive slugs with `getEpisodeSlugFromId(entry.id)`. Route all UI copy through `t(locale, key)` (`src/i18n/utils.ts`).
- **Code style**: Prettier enforces `singleQuote: true`, `semi: true`, `trailingComma: 'all'`, `printWidth: 100`. Prefix intentionally unused vars/params with `_`.

Example — delegated play trigger + View Transition-safe Astro script:

```astro
<button
  type="button"
  class="cc-circle-play-btn"
  data-play-episode={JSON.stringify(snapshot)}
  data-play-episode-slug={slug}
  data-play-surface="card"
  data-label-play={t(locale, 'episodes.playEpisode')}
  data-label-pause={t(locale, 'episodes.pauseEpisode')}
  data-playing="false"
  aria-pressed="false"
>
  <span class="sr-only" data-play-label>{t(locale, 'episodes.playEpisode')}</span>
</button>

<script>
  declare global {
    interface Window {
      __ccWidgetBound?: boolean;
    }
  }

  function bindWidget(): void {
    const el = document.querySelector<HTMLElement>('[data-my-widget]');
    if (!el || el.dataset.bound === 'true') return;
    el.dataset.bound = 'true';
    // attach element listeners...
  }

  if (!window.__ccWidgetBound) {
    window.__ccWidgetBound = true;
    document.addEventListener('astro:page-load', bindWidget);
  }
  bindWidget();
</script>
```

## Gotchas (What Newcomers Get Wrong)

1. **`test:e2e` tests `dist/` and `test:all` skips formatting**: Playwright's `webServer` runs `astro preview` on `:4322`, so always run `npm run build` before `npm run test:e2e`. CI runs `npm run format:check` first, which `npm run test:all` omits—run both before pushing.
2. **Dark-first default & WCAG 2.1 AA contrast contracts**: `data-theme="dark"` is the default (`BaseLayout.astro`, `tokens.css`, `storage.ts`). `e2e/theme.spec.ts` pins `--cc-bg-canvas`, `--cc-accent-primary`, and `--cc-accent-text` hex values in both themes (`#050505`/`#0c7598`/`#91d9f8` dark; `#f7fafc`/`#0c7598`/`#095f7d` light), and `e2e/a11y.spec.ts` fails on serious/critical axe violations across every route in both modes. Always use `--cc-accent-text` (not `--cc-accent-primary` or `--cc-accent-glow`) for accent text/links.
3. **Astro View Transitions drop naive listeners**: `<ClientRouter />` swaps the DOM on navigation. Re-bind element listeners on `astro:page-load` with `dataset.bound = 'true'`, guard `document`/`window` listeners with a `window.__cc*Bound` flag, and keep the inline `<head>` theme (`astro:before-swap`) and consent scripts in `BaseLayout.astro` intact.
4. **Strict-mode E2E & offline catalog contracts**: `e2e/characterization.spec.ts` asserts unique DOM hooks per route (`[data-theme-toggle]`, `[data-open-consent]`, `[data-hero-play]` on `/`, single `[data-track-subscribe="spotify"]` on `/` and `/sobre/`), zero duplicate DOM `id`s, zero horizontal overflow (use `overflow-x: clip`—never `overflow: hidden`—on `.cc-hero-shell`), inline `CloudCastersLogo` SVGs (`44x32` header / `39x28` footer, `aria-hidden="true"`), and HTTP 200 favicons/covers. In E2E specs, use `loadPtBrCatalog()` and `stubR2Audio()` from `e2e/helpers/catalog.ts` instead of hardcoding episode slugs or hitting live R2 audio.
5. **Strict i18n key parity**: `src/i18n/en.ts` is typed against `TranslationKey` from `src/i18n/pt-br.ts` and verified by `tests/unit/i18n.test.ts` (including ocean-blue lighting copy in `home.heroImageAlt`). Adding a key to only one locale breaks `npm run check` and `npm run test:unit`. Keep `i18nConfig.showSwitcher` as `false` in v1 (`pt-br` routes are unprefixed).
6. **LGPD Consent Mode v2 is default-denied**: `BaseLayout.astro` sets `analytics_storage: 'denied'` before loading GA4 (`PUBLIC_GA4_MEASUREMENT_ID`). Never default consent to granted or hardcode a measurement ID. `ConsentBanner` renders in both `mode="banner"` (`BaseLayout.astro`) and `mode="inline"` (`/privacidade/`).
7. **Episode-scoped `MediaToggle` & lazy YouTube**: `MediaToggle.tsx` isolates inline playback to its own episode, mounts `youtube-nocookie.com` lazily only on the Video tab, and mutually pauses audio/video via `playerStore.notifyVideoStarted()` / `playerStore.onAudioStarted()`. Audio-only episodes omit the tablist and render `[data-audio-only-card]` + `[data-detail-audio-play]`.
8. **Shared singletons & `localStorage` spies in unit tests**: `tests/setup.ts` polyfills `localStorage` for Node 25+ with a WebIDL-compatible `Proxy` matching jsdom 29's `Storage` on Node 22 CI. Always spy on `Object.getPrototypeOf(window.localStorage) as Storage` (never `window.localStorage` directly, where `defineProperty` writes a named storage key) and restore spies in `afterEach(() => vi.restoreAllMocks())`. Reset singletons in `beforeEach` (`localStorage.clear()`, `resetMemoryStorageFallback()`, `playerStore.close()`, `resetAnalyticsForTests()`, `resetYoutubeApiLoaderForTests()`).
9. **Schema, RSS & script security boundaries**: `src/content/schema.ts` caps lengths/arrays (`title` 300, `summary` 4000, `tags` 20, `resources` 50, `takeaways` 20, `chapters` 100 clock-validated, `guests` 10), requires `audioLength` (`1..1 GiB`) on published episodes (optional on `draft: true`), and rejects whitespace or `//` URLs. `SeoHead.astro` escapes `<` as `\u003c` in JSON-LD. `src/lib/rss.ts` strips XML 1.0 illegal control chars/lone surrogates via char-code loop (ESLint `no-control-regex`-safe) and rejects invalid `pubDate` or duplicate `guid`/`audioUrl`. `scripts/audio-head.ts` enforces `assertPublicHttpsAudioUrl()` (rejecting non-`https:`, embedded credentials, and private/loopback hosts), and `scripts/seed-episodes.ts` escapes MDX body chars (`<`, `>`, `{`, `}`).
10. **Canonical domain, artwork & GitHub Pages source**: Canonical URLs are unified on `https://cloudcasters.org`. Keep `public/images/podcast-cover.png` (`800×800`, web/OG) and `public/images/podcast-cover-rss.png` (`1400×1400` opaque RGB PNG, `<itunes:image>`). GitHub Pages must deploy `./dist` via GitHub Actions (`.github/workflows/deploy.yml`, guarded by `tests/unit/pages-deploy.test.ts`): keep `public/.nojekyll` and **never** add a root `.nojekyll` (which masks branch-deploy misconfiguration).

## Boundaries

- Never commit `.env*` files, secrets, or build/test outputs (`dist/`, `.astro/`, `coverage/`, `playwright-report/`, `test-results/`).
- Never bypass `src/content/schema.ts`, `parseActiveEpisodeSnapshot()`, or `assertPublicHttpsAudioUrl()` validation, or add unverified third-party scripts.
- Run `npm run format:check && npm run test:all` before finishing changes to source, styles, or content.
