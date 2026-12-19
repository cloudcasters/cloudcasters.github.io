# Cloud Casters (`cloudcasters.github.io`)

Static podcast website for **Cloud Casters** (pt-BR default, EN-ready), deployed to GitHub Pages.

## Tech Stack

- **Framework**: Astro 5 (`output: 'static'`, Content Layer API, `ClientRouter` View Transitions)
- **Interactive Islands**: Preact 10 (`@astrojs/preact`, `jsxImportSource: "preact"`)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) + `--cc-*` CSS custom property design tokens
- **Content**: MDX (`@astrojs/mdx`) validated with `astro/zod`
- **Tooling**: Node.js 22, TypeScript 5 (`strict`), ESLint 9 flat config, Prettier (`prettier-plugin-astro`)
- **Testing**: Vitest (`jsdom` + v8 coverage), Playwright (`desktop-chromium` & `mobile-chromium`) + `@axe-core/playwright`

## Project Map

```
src/
├── content.config.ts          # Astro Content Layer collection (`episodes`)
├── content/
│   ├── schema.ts              # Zod frontmatter schema + `getEpisodeSlugFromId()`
│   └── episodes/pt-br/        # Episode MDX files (`ep-NNN-slug.mdx`)
├── data/site.ts               # Site metadata, subscribe platforms, host profiles
├── i18n/                      # `config.ts`, `utils.ts` (`t()`, path/date/duration), `pt-br.ts`, `en.ts`
├── layouts/BaseLayout.astro   # HTML shell, no-FOUC theme script, LGPD Consent Mode v2, ClientRouter, persistent islands
├── components/                # `.astro` static UI + 3 Preact islands (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`)
├── lib/                       # `storage.ts`, `playerStore.ts`, `analytics.ts`, `seo.ts`
├── pages/                     # `/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`
└── styles/                    # `tokens.css` (light/dark `--cc-*` vars), `global.css` (Tailwind + `.cc-*` primitives)
scripts/import-episodes.ts     # Idempotent RSS + YouTube -> MDX episode scaffolder
tests/                         # Vitest unit (`tests/unit/`) & script (`tests/scripts/`) tests + `setup.ts`
e2e/                           # Playwright E2E + WCAG 2.1 AA specs (`e2e/fixtures/silent.mp3`)
.github/workflows/             # `ci.yml`, `deploy.yml` (GitHub Pages), `sync-episodes.yml` (weekly RSS -> PR)
```

> Reference docs (`SPEC.md`, `PLAN.md`, `WEBSITE.md`) live in the repo root—read only the relevant section for a task; do not load them wholesale.

## Commands

| Task                         | Command                                                         |
| ---------------------------- | --------------------------------------------------------------- |
| Dev server                   | `npm run dev`                                                   |
| Static build                 | `npm run build`                                                 |
| Preview built site (`dist/`) | `npm run preview`                                               |
| Typecheck (Astro + TS)       | `npm run check`                                                 |
| Lint / auto-fix              | `npm run lint` / `npm run lint:fix`                             |
| Format check                 | `npm run format:check`                                          |
| Unit + script tests          | `npm run test:unit` (`npm run test:unit:coverage` for coverage) |
| E2E + WCAG AA tests          | `npm run build && npm run test:e2e`                             |
| Full local suite             | `npm run format:check && npm run test:all`                      |
| Import episodes from RSS     | `npm run import:episodes:dry` / `npm run import:episodes`       |

## Conventions & Patterns

- **Static-first Astro + Preact islands**: Default to `.astro` components. Use `.tsx` (`client:load`) only for stateful client islands (`PersistentPlayer`, `MediaToggle`, `ConsentBanner`). Import hooks from `preact/hooks` and use `class` (not `className`).
- **Persistent islands & delegated actions**: `PersistentPlayer` (`transition:persist="cc-audio-player"`) and `ConsentBanner` (`transition:persist="cc-consent-banner"`) survive `ClientRouter` navigations. Static pages trigger playback via delegated `data-play-episode` buttons (see `src/components/EpisodeCard.astro`) and consent modal via `data-open-consent`.
- **State, storage & events**:
  - Persist browser state only through `src/lib/storage.ts` (`cc-theme`, `cc-consent`, `cc-player-state`), which validates schemas and falls back to in-memory storage when `localStorage` is restricted.
  - Manage audio state via `playerStore` (`src/lib/playerStore.ts`). Cross-island signals use `window` `CustomEvent`s prefixed with `cc:` (`cc:theme-change`, `cc:consent-change`, `cc:media-mode-toggle`, `cc:video-telemetry`).
  - Send GA4 events only via typed `trackEvent()` in `src/lib/analytics.ts` or delegated `data-track-subscribe` / `data-track-resource` attributes.
- **Styling & theming**: Prefer `--cc-*` tokens from `src/styles/tokens.css` and `.cc-*` primitives from `src/styles/global.css`. Never hardcode light-only colors; verify contrast in both `data-theme="light"` and `data-theme="dark"`.
- **Content & i18n**: Query episodes with `getCollection('episodes', ({ data }) => data.locale === locale && !data.draft)` and derive slugs with `getEpisodeSlugFromId(entry.id)`. Route every UI string through `t(locale, key)` (`src/i18n/utils.ts`).
- **Code style**: Prettier enforces `singleQuote: true`, `semi: true`, `trailingComma: 'all'`, `printWidth: 100`. Prefix intentionally unused parameters/variables with `_`.

Example pattern — delegated play button + View Transition-safe Astro script:

```astro
<button
  type="button"
  class="cc-btn-primary"
  data-play-episode={JSON.stringify(snapshot)}
  data-play-episode-slug={slug}
  data-play-surface="card"
  data-label-play={t(locale, 'episodes.playEpisode')}
  data-label-pause={t(locale, 'episodes.pauseEpisode')}
  aria-pressed="false"
>
  <span data-play-label>{t(locale, 'episodes.playEpisode')}</span>
</button>

<script>
  function bindWidget(): void {
    const el = document.querySelector<HTMLElement>('[data-my-widget]');
    if (!el || el.dataset.bound === 'true') return;
    el.dataset.bound = 'true';
    // attach listeners...
  }
  document.addEventListener('astro:page-load', bindWidget);
  bindWidget();
</script>
```

## Gotchas (What Newcomers Get Wrong)

1. **`test:e2e` tests `dist/`, not live source**: Playwright's `webServer` runs `astro preview`, so you **must** run `npm run build` before `npm run test:e2e`.
2. **CI checks formatting, `test:all` does not**: `npm run test:all` omits `npm run format:check`, which CI runs first and fails on. Always run both before pushing.
3. **Astro View Transitions drop naive event listeners**: Because `BaseLayout.astro` enables `<ClientRouter />`, scripts in `.astro` files must re-bind on `astro:page-load` with an idempotency guard (`dataset.bound = 'true'`). Do not remove the inline `<head>` theme/consent scripts (`astro:before-swap` prevents dark-mode FOUC) or `transition:persist` on the player/banner.
4. **Strict i18n key parity**: `src/i18n/en.ts` is typed against `TranslationKey` from `src/i18n/pt-br.ts` and asserted by `tests/unit/i18n.test.ts`. Adding a key to one file without the other breaks both `npm run check` and `npm run test:unit`. Also note `i18nConfig.showSwitcher` is intentionally `false` in v1 (`pt-br` routes are unprefixed).
5. **Dark-mode WCAG AA contrast**: `e2e/a11y.spec.ts` runs axe-core across every route in both `light` and `dark` modes and fails on any serious/critical violation. Use `--cc-accent-text` (not `--cc-accent-primary`) for indigo text/links so contrast stays ≥ 4.5:1 in dark mode.
6. **LGPD Consent Mode v2 is default-denied**: `BaseLayout.astro` initializes `gtag('consent', 'default', { analytics_storage: 'denied', ... })` before loading GA4 (`PUBLIC_GA4_MEASUREMENT_ID`). Never load analytics granted by default or hardcode a measurement ID.
7. **Audio/Video mutual pause & lazy YouTube**: `MediaToggle.tsx` mounts the `youtube-nocookie.com` iframe lazily only when the Video tab is selected and pauses audio via `playerStore.notifyVideoStarted()` (and vice versa via `playerStore.onAudioStarted()`). Don't render YouTube iframes eagerly.
8. **Shared singletons in unit tests**: `tests/setup.ts` polyfills `localStorage` for Node 25+. Any test touching storage, player state, or analytics must reset singletons in `beforeEach` (`localStorage.clear()`, `resetMemoryStorageFallback()`, `playerStore.close()`, `resetAnalyticsForTests()`).
9. **RSS importer is intentionally non-destructive**: `scripts/import-episodes.ts` skips existing files matching either slug or `episodeNumber` so manual show notes aren't overwritten.
10. **Domain config split**: `CNAME` is set to `cloudcasters.org`, while `astro.config.mjs` (`site`) and `src/data/site.ts` (`SITE.siteUrl`) currently use `https://cloudcasters.github.io`. Keep canonical/sitemap/JSON-LD URLs consistent if updating the domain.

## Boundaries

- Never commit `.env*` files, secrets, or generated output (`dist/`, `.astro/`, `coverage/`, `playwright-report/`, `test-results/`).
- Never bypass `src/content/schema.ts` validation (`http(s)` URLs, `MM:SS`/`H:MM:SS` duration format, `youtubeId` regex) or commit unverified third-party scripts.
- Run `npm run format:check && npm run test:all` before finishing changes that touch source, styles, or content.
