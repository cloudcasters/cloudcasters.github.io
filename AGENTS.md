# Cloud Casters (`cloudcasters.github.io`)

Static podcast website for **Cloud Casters** (`pt-br` default, `en`-ready), deployed to GitHub Pages.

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
│   └── episodes/pt-br/        # Episode MDX files (`ep-NNN-slug.mdx`)
├── data/site.ts               # Site metadata, subscribe platforms, topics bento, FAQ, hosts
├── i18n/                      # `config.ts`, `utils.ts` (`t()`, paths/dates/durations), `pt-br.ts`, `en.ts`
├── layouts/BaseLayout.astro   # HTML shell, favicons, no-FOUC theme script, LGPD Consent Mode v2, ClientRouter, persistent islands
├── components/                # `.astro` UI + 3 Preact islands (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`)
├── lib/                       # `storage.ts`, `playerStore.ts`, `analytics.ts`, `seo.ts`, `rss.ts`, `duration.ts`
├── pages/                     # `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`, `/rss.xml`, `/rss/[category].xml`, `/chapters/[slug].json`
└── styles/                    # `tokens.css` (Cool Cloud Paper light / Obsidian Slate-Blue dark), `global.css` (Tailwind + `.cc-*`)
public/                        # Unprocessed static assets (`favicon*`, `apple-touch-icon.png`, `images/podcast-cover.{png,svg}`, `images/podcast-cover-rss.png`)
scripts/                       # `seed-episodes.ts` (Spotify + R2 / manifest -> MDX), `verify-audio-metadata.ts` (HTTP HEAD), `audio-head.ts`
tests/                         # Vitest unit (`tests/unit/`) & script (`tests/scripts/`) tests + `setup.ts`
e2e/                           # Playwright E2E, characterization, RSS, theme, and WCAG 2.1 AA specs (`e2e/helpers/catalog.ts`, `e2e/fixtures/silent.mp3`)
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
  - Persist browser state only through `src/lib/storage.ts` (`cc-theme`, `cc-consent`, `cc-player-state`), which validates schemas, caps saved episode positions at 200, and falls back to in-memory storage when `localStorage` is restricted.
  - Validate any parsed `ActiveEpisodeSnapshot` JSON from DOM `data-*` attributes with `parseActiveEpisodeSnapshot()` before passing it to `playerStore`.
  - Manage playback via `playerStore` (`src/lib/playerStore.ts`, including `playEpisodeAt()` for chapter jumps). Cross-island signals use `window` `CustomEvent`s prefixed with `cc:` (`cc:theme-change`, `cc:consent-change`, `cc:media-mode-toggle`, `cc:video-telemetry`).
  - Send GA4 events only through typed `trackEvent()` in `src/lib/analytics.ts` or delegated `data-track-*` attributes.
- **Styling & theming**: Use `--cc-*` tokens from `src/styles/tokens.css` (ocean-blue brand palette `#0C7598` / `#0198DB` / `#91D9F8`) and `.cc-*` primitives from `src/styles/global.css` (`@custom-variant dark` binds `dark:*` to `html[data-theme="dark"]`). Never hardcode light-only colors.
- **Content & i18n**: Query episodes with `getCollection('episodes', ({ data }) => data.locale === locale && !data.draft)` and derive slugs with `getEpisodeSlugFromId(entry.id)`. Route all UI copy through `t(locale, key)` (`src/i18n/utils.ts`).
- **Code style**: Prettier enforces `singleQuote: true`, `semi: true`, `trailingComma: 'all'`, `printWidth: 100`. Prefix intentionally unused vars/params with `_`.

Example pattern — delegated play trigger + View Transition-safe Astro script:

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

1. **`test:e2e` tests `dist/`, not live source**: Playwright's `webServer` runs `astro preview`, so always run `npm run build` before `npm run test:e2e`.
2. **CI checks formatting, `test:all` does not**: `npm run test:all` skips `npm run format:check`, which CI runs first. Always run both before pushing.
3. **Astro View Transitions drop naive listeners**: `<ClientRouter />` swaps the DOM on navigation. Re-bind element listeners on `astro:page-load` with a `dataset.bound = 'true'` guard, and guard `document`/`window` listeners with a `window.__cc*Bound` flag. Keep the inline `<head>` theme (`astro:before-swap`) and consent scripts in `BaseLayout.astro` intact.
4. **Strict-mode E2E & brand chrome contracts**: `e2e/characterization.spec.ts` asserts unique DOM hooks per route (`[data-theme-toggle]`, `[data-open-consent]`, `[data-hero-play]` on `/`, single `[data-track-subscribe="spotify"]` on `/` and `/sobre/`), zero duplicate DOM `id`s, zero horizontal overflow (use `overflow-x: clip`—never `overflow: hidden`—on `.cc-hero-shell`), inline `CloudCastersLogo` SVGs (`44x32` header / `39x28` footer, `aria-hidden="true"`), and HTTP 200 for static favicons and default covers.
5. **Theme token & WCAG 2.1 AA contrast contracts**: `e2e/a11y.spec.ts` runs axe-core across every route in both `light` and `dark` modes and fails on serious/critical violations; `e2e/theme.spec.ts` pins `--cc-bg-canvas`, `--cc-accent-primary`, and `--cc-accent-text` hex values in both themes. Always use `--cc-accent-text` (not `--cc-accent-primary` or `--cc-accent-glow`) for accent text/links so contrast stays ≥ 4.5:1.
6. **Strict i18n key parity**: `src/i18n/en.ts` is typed against `TranslationKey` from `src/i18n/pt-br.ts` and verified by `tests/unit/i18n.test.ts` (including ocean-blue lighting copy in `home.heroImageAlt`). Adding a key to only one locale breaks `npm run check` and `npm run test:unit`. Keep `i18nConfig.showSwitcher` as `false` in v1 (`pt-br` routes are unprefixed).
7. **LGPD Consent Mode v2 is default-denied**: `BaseLayout.astro` sets `analytics_storage: 'denied'` before loading GA4 (`PUBLIC_GA4_MEASUREMENT_ID`). Never default consent to granted or hardcode a measurement ID. `ConsentBanner` renders in both `mode="banner"` (`BaseLayout.astro`) and `mode="inline"` (`/privacidade/`).
8. **Episode-scoped `MediaToggle` & lazy YouTube**: `MediaToggle.tsx` isolates inline playback to its own episode, mounts `youtube-nocookie.com` lazily only on the Video tab, and mutually pauses audio/video via `playerStore.notifyVideoStarted()` / `playerStore.onAudioStarted()`. Audio-only episodes omit the tablist and render `[data-audio-only-card]` + `[data-detail-audio-play]`.
9. **Shared singletons & `localStorage` spies in unit tests**: `tests/setup.ts` polyfills `localStorage` for Node 25+ with a WebIDL-compatible `Proxy` matching jsdom 29's `Storage` on Node 22 CI. Always spy on `Object.getPrototypeOf(window.localStorage) as Storage` (never `window.localStorage` directly, where `defineProperty` writes a named storage key) and restore spies in `afterEach(() => vi.restoreAllMocks())`. Reset singletons in `beforeEach` (`localStorage.clear()`, `resetMemoryStorageFallback()`, `playerStore.close()`, `resetAnalyticsForTests()`, `resetYoutubeApiLoaderForTests()`).
10. **Schema limits, JSON-LD escaping & offline-safe RSS**: `src/content/schema.ts` caps `takeaways` (20), `chapters` (100, clock-validated), `guests` (10), and `audioLength` (required `1..1 GiB` on published, optional on `draft: true`), and rejects whitespace or protocol-relative `//` URLs. `SeoHead.astro` escapes `<` as `\u003c` in JSON-LD. `src/lib/rss.ts` strips XML 1.0 illegal control chars via char-code loop (ESLint `no-control-regex`-safe) and rejects duplicate `guid`/`audioUrl` at build time.
11. **Canonical domain, artwork & GitHub Pages source**: Canonical URLs across `astro.config.mjs`, `src/data/site.ts`, `public/robots.txt`, JSON-LD, and RSS feeds are unified on `https://cloudcasters.org`. Keep `public/images/podcast-cover.png` at `800×800` for web thumbnails/OG and `public/images/podcast-cover-rss.png` at `1400×1400` opaque RGB PNG for `<itunes:image>`. GitHub Pages must be configured with **Settings → Pages → Source = GitHub Actions** (so `.github/workflows/deploy.yml` deploys `./dist`, which includes `public/.nojekyll`); never leave Pages on "Deploy from a branch" (Jekyll fails on `src/pages/*.astro` frontmatter) and never add a root `.nojekyll` (which would silently serve raw source files instead of `dist/`).

## Boundaries

- Never commit `.env*` files, secrets, or build/test outputs (`dist/`, `.astro/`, `coverage/`, `playwright-report/`, `test-results/`).
- Never bypass `src/content/schema.ts` or `parseActiveEpisodeSnapshot()` URL/schema validation, or add unverified third-party scripts.
- Run `npm run format:check && npm run test:all` before finishing changes to source, styles, or content.
