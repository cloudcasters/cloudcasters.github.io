# Spec: Self-Hosted Podcast RSS Feed, Multi-Category Feeds & Real Catalog Migration

- **Spec ID**: `spec-podcast-rss-feed`
- **Status**: Reconciled & Verified across 3 `doubt-driven-development` cycles — Ready for Human Approval (Spec-Driven Development — Phase 1: Specify)
- **Scope**: Scoped architecture, schema, static feed endpoint, catalog migration, light category UI, and CLI tooling change inside the existing `cloudcasters.github.io` static Astro 5 system (single cohesive publisher capability; Phase 0 multi-module decomposition not required)
- **Source Intent**: [docs/intents/intent-podcast-rss-feed.md](../intents/intent-podcast-rss-feed.md)
- **Project Rules**: [AGENTS.md](../../AGENTS.md)

---

## Assumptions

The following engineering assumptions govern this specification. Flag any correction before advancing to planning or implementation:

1. **Zero new runtime npm dependencies (one explicit `devDependency`)**: No packages are added to `dependencies` in `package.json`. RSS 2.0 / iTunes / Atom / Content / Podcasting 2.0 XML generation uses a dedicated pure TypeScript builder (`src/lib/rss.ts`) wired into Astro `5.18.2` native static file endpoints (`APIRoute` + `GetStaticPaths`), Podcasting 2.0 `<podcast:guid>` UUIDv5 uses Node.js 22's built-in `node:crypto`, and CLI scripts load optional local `.env` files via Node 22's built-in `process.loadEnvFile('.env')` strictly inside their direct-run CLI entrypoint (guarded by `existsSync`, zero `dotenv` dependency). Add **`yaml`** as a single typed `devDependency` in `package.json` so `scripts/verify-audio-metadata.ts` (full YAML frontmatter re-validation against `episodeSchema`) and `e2e/helpers/catalog.ts` (reading nested MDX frontmatter arrays/objects) parse YAML cleanly without importing undeclared transitive packages. For local CLI S3 listing of Cloudflare R2, prefer zero-dep SigV4 `fetch` with `node:crypto` (**Ask First** before adding any other `devDependency` such as `@aws-sdk/client-s3`).
2. **Separate `1400×1400` RSS artwork preserves web LCP budget**: `public/images/podcast-cover.png` stays at `800×800` (`< 120 KB`) for fast web UI thumbnails and OpenGraph cards (preserving the performance budget from [spec-official-brand-theme-and-logo.md](./spec-official-brand-theme-and-logo.md)), while a dedicated opaque 3-channel RGB PNG at `public/images/podcast-cover-rss.png` (`1400×1400`, `< 250 KB`) serves `<itunes:image>` in all RSS feeds to satisfy Apple Podcasts and Spotify's `1400×1400`–`3000×3000` requirement. Because `sharp@0.34.5` is a transitive dependency of `astro@5.18.2` (not in `package.json`), it is used strictly as a one-time offline asset-generation step (with `{ density: 144 }` + `.resize(1400, 1400).flatten({ background: '#050505' }).removeAlpha()`) and never imported from `src/`.
3. **Centralized R2 public media base URL**: Episode audio initially streams from Cloudflare R2's public URL `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/<category>/<file>`, referenced via a centralized `SITE.mediaBaseUrl` constant in `src/data/site.ts` (and validated absolute `https://` `audioUrl` in frontmatter) so migrating to a production R2 Custom Domain (e.g., `https://media.cloudcasters.org`) later is a mechanical base-URL swap.
4. **`pt-br` launch scope for RSS feeds**: Feeds serialize published `pt-br` episodes (`data.locale === 'pt-br' && !data.draft`). `i18nConfig.showSwitcher` remains `false`; `src/lib/rss.ts` accepts `locale: Locale` and routes all localized strings through `t(locale, ...)` and `LOCALE_BCP47[locale]` so future `en` feeds (`/en/rss.xml`) work without code changes.
5. **Confirmed podcast metadata & seeding inputs**: Verified public Spotify JSON-LD (`https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`) reports show name `Cloud Casters`, author/publisher `Fabricio Sanchez e Evilazaro Alves`, and tagline `Seu podcast sobre cloud computing e transformação digital`. User-confirmed inputs pin `SITE.mediaBaseUrl` to `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev` and `<itunes:owner>` / `<podcast:locked>` email to `cloud.casters@outlook.com`. Because Spotify's unauthenticated SSR HTML exposes only the latest 12 episodes and `r2.dev` does not serve public directory listings, catalog seeding defaults to `--from-manifest` (JSON) built from the full Spotify list + R2 object list.
6. **Offline-safe builds & tests**: `astro build`, `npm run test:unit`, and `npm run test:e2e` MUST execute 100% offline with zero live network calls to Cloudflare R2, Spotify, or YouTube.
7. **GitHub Pages custom domain binding**: Because `.github/workflows/deploy.yml` uses `actions/deploy-pages@v4` (which ignores standalone repo `/CNAME` files), `cloudcasters.org` and **Enforce HTTPS** are assumed to be configured directly in GitHub **Repository Settings → Pages → Custom domain**.
8. **Host profile scope trade-off**: RSS `<itunes:author>` and `<itunes:owner><itunes:name>` emit `'Fabricio Sanchez e Evilazaro Alves'` to match Spotify, while `SITE.hosts` in `src/data/site.ts` remains unchanged (`Fabricio Sanchez`) during this spec to preserve existing `/sobre/` characterization assertions (`e2e/characterization.spec.ts`, `e2e/static-pages.spec.ts`); adding Evilazaro Alves as a second About-page host card is a separate optional follow-up.

---

## 1. Objective

Transition `cloudcasters.github.io` + Cloudflare R2 (`cloudcasters-episodes` bucket) into the **canonical self-hosted podcast publisher** for Cloud Casters:

1. Unify canonical site URLs on `https://cloudcasters.org` (resolving the `CNAME` vs. `cloudcasters.github.io` split) and link `SITE.platforms` to the real Spotify show (`https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`).
2. Replace the 3 placeholder MDX files (`ep-001`–`ep-003` with `cdn.cloudcasters.example`) with the real published Cloud Casters catalog matching Spotify + R2 (`cloudcasters/` and `xp/` folders) — with immutable frontmatter `<guid>`, exact `<enclosure>` byte sizes (`audioLength`), curated topic tags keeping Homepage Bento filters live, plus one schema-compliant `draft: true` sentinel episode (valid `category` & `guid`, omitted `audioLength`, zero `cdn.cloudcasters.example` URLs) for draft-exclusion verification.
3. Unify episode sorting across both the website and RSS feeds on **`pubDate` newest-first** so multi-category episodes (`cloudcasters` and `xp`) never collide or invert order between Home, Archive, prev/next navigation, and RSS.
4. Generate build-time static, standards-compliant RSS 2.0 + Apple Podcasts + Spotify + Atom + `<content:encoded>` + Podcasting 2.0 feeds:
   - Master feed: `https://cloudcasters.org/rss.xml` (all published episodes, tagged per item with their podcast group)
   - Per-category feeds: `https://cloudcasters.org/rss/<category>.xml` (starting with `/rss/cloudcasters.xml` and `/rss/xp.xml`, automatically scaling to any new R2 category folder)
   - JSON Chapters `1.2.0`: `https://cloudcasters.org/chapters/<slug>.json` for published episodes with chapters
5. Add light, purposeful UI support for podcast categories (badge on cards/detail/hero, category filter + search indexing on `/episodios/`, per-category RSS discovery links) without breaking layout, accessibility, or strict-mode E2E contracts.
6. Retire `.github/workflows/sync-episodes.yml` and legacy `scripts/import-episodes.ts` (plus orphaned sample XML fixtures) and pivot `scripts/` into a non-destructive R2 + Spotify catalog seeding and HTTP `HEAD` audio-metadata verification toolkit.

### Tech Stack (Verified Installed Versions from `node_modules/*/package.json`)

- **Framework**: `astro@5.18.2` (`output: 'static'`, `ClientRouter`, Content Layer API, `astro/zod` backed by `zod@3.25.76`, native `APIRoute` & `GetStaticPaths`)
- **Islands**: `preact@10.29.8` + `@astrojs/preact@4.1.3`
- **Content & Assets**: `@astrojs/mdx@4.3.14`, `@astrojs/sitemap@3.7.8`, `sharp@0.34.5` _(transitive via `astro`; offline artwork generation only)_
- **Tooling & Testing**: Node.js 22 (`node:crypto`, `process.loadEnvFile`, native `fetch`), TypeScript `5.9.3` (`strict`), `tsx@4.23.16`, `fast-xml-parser@5.12.1` _(devDependency)_, `vitest@4.1.12` (`jsdom`), `@playwright/test@1.66.1`, `@axe-core/playwright@4.14.1`

---

## 2. Where It Hooks In (System Integration Map)

### 2.1 File-Level Hook Points

| Layer                          | File(s)                                                                                                                                                                                    | Action           | Exact Hook / Integration Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Astro Config & Crawlers**    | `astro.config.mjs`, `public/robots.txt`                                                                                                                                                    | Modify           | Unify `site: 'https://cloudcasters.org'` and `Sitemap: https://cloudcasters.org/sitemap-index.xml`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Site & Podcast Config**      | `src/data/site.ts`                                                                                                                                                                         | Modify           | Update `siteUrl` & `rssFeedUrl` to `https://cloudcasters.org`, update Spotify platform URL to `https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`, add `mediaBaseUrl`, `rssCoverImage`, `podcast` show metadata (`author`, `ownerName`, `ownerEmail`, `copyrightHolder`, `primaryCategory`, `explicit`, `type`, `locked`), `categories` registry (`cloudcasters`, `xp`), and `getPodcastCategoryMeta()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Episode Content Schema**     | `src/content/schema.ts`                                                                                                                                                                    | Modify           | Extend `episodeSchema` with `category`, `guid`, `audioLength` (optional on `draft: true`, required `1..1_073_741_824` on published via `superRefine`), `audioMimeType`, `explicit`, `episodeType`; enforce `isValidClockDuration` on `duration`; tighten `safeMediaOrImageUrl` to reject whitespace and validate `http(s)` URLs via `new URL(...)`; export `isValidCategorySlug()`. Keep zero `astro:content` imports.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **RSS & Chapters Builder**     | `src/lib/rss.ts`                                                                                                                                                                           | **New**          | Pure TypeScript, zero-dependency RSS 2.0 + iTunes + Atom + Content + Podcasting 2.0 XML builder, `validateFeedEpisodes()`, `computePodcastGuid()` (UUIDv5 via `node:crypto`), char-code XML/CDATA sanitizer (ESLint `no-control-regex`-safe), localized HTML show-notes builder, and JSON Chapters `1.2.0` serializer. Decoupled from `astro:content` via plain `RssEpisodeInput` interface for clean Vitest unit testing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **JSON-LD Alignment**          | `src/lib/seo.ts`                                                                                                                                                                           | Modify           | Accept optional `audioMimeType` (default `'audio/mpeg'`) in `EpisodeSeoInput` so `associatedMedia.encodingFormat` reflects episode frontmatter; `buildPodcastSeriesJsonLd` automatically picks up `https://cloudcasters.org` from `SITE`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Master RSS Endpoint**        | `src/pages/rss.xml.ts`                                                                                                                                                                     | **New**          | Astro 5 static `APIRoute` (`GET`) querying `getCollection('episodes', ({ data }) => data.locale === 'pt-br' && !data.draft)`, mapping entries to `RssEpisodeInput[]`, calling `validateFeedEpisodes()`, and returning `buildMasterRssXml(...)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Per-Category RSS Endpoints** | `src/pages/rss/[category].xml.ts`                                                                                                                                                          | **New**          | Astro 5 dynamic static endpoint (`getStaticPaths` + `GET`) discovering every distinct `data.category` among published `pt-br` episodes and emitting `/rss/<category>.xml` with category-scoped channel metadata and items.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **JSON Chapters Endpoints**    | `src/pages/chapters/[slug].json.ts`                                                                                                                                                        | **New**          | Astro 5 dynamic static endpoint (`getStaticPaths` + `GET`) emitting Podcasting 2.0 JSON Chapters `1.2.0` for every published episode with `data.chapters.length > 0`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **RSS Artwork Asset**          | `public/images/podcast-cover-rss.png`                                                                                                                                                      | **New**          | Opaque 3-channel RGB `1400×1400` PNG (`< 250 KB`) rasterized offline from `public/images/podcast-cover.svg` via `sharp` (`{ density: 144 }` + `.resize(1400, 1400).flatten({ background: '#050505' }).removeAlpha()`) for `<itunes:image>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Real Episode Catalog**       | `src/content/episodes/pt-br/*.mdx`                                                                                                                                                         | Replace          | Replace all 3 placeholder files (`ep-001`–`ep-003` with `cdn.cloudcasters.example`) with real published Cloud Casters episodes from Spotify (`3XJYNQuk6nEacOjI3dhN3G`) + R2 (`cloudcasters/` and `xp/`) stored flat in `pt-br/` (zero subfolders), keeping curated `tags` aligned with `SITE.topicsBento`, plus a schema-compliant `draft: true` sentinel MDX (valid `category` & `guid`, omitted `audioLength` exercising the draft-optional `superRefine` branch, and a `SITE.mediaBaseUrl` draft path — zero `cdn.cloudcasters.example` URLs).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Episode Ordering & UI**      | `src/components/EpisodeCard.astro`, `src/pages/index.astro`, `src/pages/episodios/index.astro`, `src/pages/episodios/[slug].astro`                                                         | Modify           | 1) Unify sorting to `pubDate` newest-first across `index.astro` and `episodios/index.astro`, and exact oldest-first inverse (`.slice().reverse()` of the newest-first comparator) in `[slug].astro` so `prevEpisode` (`index - 1`) is older and `nextEpisode` (`index + 1`) is newer. 2) Pass `audioMimeType: data.audioMimeType` into `episodeSeo` in `[slug].astro`. 3) Render category badge in `EpisodeCard` (`row` & `card`), `[slug].astro` header meta, and `index.astro` hero featured overlay (styled for the dark `#0c0c0c` scrim using `#91d9f8` text matching `.cc-hero-new-pill`, never `--cc-accent-text`, so Light-mode WCAG AA contrast stays `>= 9:1`). 4) On `/episodios/`: add category chip group (`data-filter-category`, optional `?category=` param), include category slug & label in `data-search-text`, reset `selectedCategory = 'all'` in `[data-clear-filters]`, guard `astro:page-load` with `window.__ccArchiveFiltersBound`, and render visible per-category RSS links (without `data-track-subscribe="rss"` on `/`). |
| **i18n Dictionaries**          | `src/i18n/pt-br.ts`, `src/i18n/en.ts`                                                                                                                                                      | Modify           | Add matched keys for category filter labels, category badge aria-labels, and per-category RSS discovery links (strict 100% key parity; reuse existing `episode.takeawaysTitle` and `episode.resourcesTitle` in `src/lib/rss.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **CLI Publishing Toolkit**     | `scripts/seed-episodes.ts`, `scripts/verify-audio-metadata.ts`, `package.json`                                                                                                             | **New** / Modify | Replace `scripts/import-episodes.ts` and update `package.json` scripts (`seed:episodes`, `seed:episodes:dry`, `verify:audio`) with non-destructive Spotify + R2 seeder (`--dry-run`, `--from-manifest <json>`) and staged HTTP `HEAD` R2 verifier (`--update`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Legacy Sync Retirement**     | `.github/workflows/sync-episodes.yml`, `scripts/import-episodes.ts`, `tests/scripts/import-episodes.test.ts`, `tests/scripts/fixtures/*`                                                   | Retire / Replace | Remove obsolete external-RSS-to-PR workflow, legacy importer, and orphaned `sample-rss.xml` / `sample-yt.xml` fixtures; replace with `tests/scripts/seed-episodes.test.ts` and `tests/scripts/verify-audio-metadata.test.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Tests & Project Rules**      | `tests/unit/rss.test.ts` _(new)_, `tests/unit/content-schema.test.ts`, `tests/unit/seo.test.ts`, `e2e/helpers/catalog.ts` _(new)_, `e2e/rss.spec.ts` _(new)_, `e2e/*.spec.ts`, `AGENTS.md` | Add / Modify     | Add unit tests for RSS/chapters/schema/SEO/CLI; add `e2e/rss.spec.ts` and `e2e/characterization.spec.ts` check for `/images/podcast-cover-rss.png`; migrate E2E specs to shared `e2e/helpers/catalog.ts` (resolving real episodes + audio route interception on `SITE.mediaBaseUrl`); update `AGENTS.md` to reflect new scripts, retired `sync-episodes.yml`, and unified `cloudcasters.org` domain.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### 2.2 Automatic Downstream Propagation (Zero Edits Needed)

The following modules require **zero** code changes and MUST remain untouched:

- Preact islands: `src/components/PersistentPlayer.tsx`, `src/components/MediaToggle.tsx`, `src/components/ConsentBanner.tsx`
- Chrome & layout: `src/layouts/BaseLayout.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/ThemeToggle.astro`, `src/components/SeoHead.astro`, `src/components/SubscribeBar.astro`
- Core client libs: `src/lib/storage.ts`, `src/lib/playerStore.ts`, `src/lib/analytics.ts`, `src/lib/duration.ts`
- Static pages: `src/pages/sobre.astro`, `src/pages/privacidade.astro`, `src/pages/404.astro`
- Styles & brand assets: `src/styles/tokens.css`, `src/styles/global.css`, `src/assets/images/*`, `public/favicon*`, `public/apple-touch-icon.png`, `public/images/podcast-cover.png`, `public/images/podcast-cover.svg`

### 2.3 Build-Time vs. Local CLI Boundary

```
[Local / Manual Authoring Only — Network Allowed, .env via process.loadEnvFile()]
  Cloudflare R2 S3 API (ListObjectsV2 / HeadObject, local .env)
    + Spotify Web API (GET /v1/shows/{id}/episodes?market=BR) OR --from-manifest <file.json>
      └──► scripts/seed-episodes.ts / scripts/verify-audio-metadata.ts
             └──► Writes/verifies src/content/episodes/pt-br/*.mdx (committed to Git)

[Deterministic CI & Static Build — 100% Offline, Zero Network]
  src/content/episodes/pt-br/*.mdx + src/data/site.ts
      └──► astro build (src/lib/rss.ts)
             ├──► dist/rss.xml
             ├──► dist/rss/cloudcasters.xml, dist/rss/xp.xml, ...
             ├──► dist/chapters/<slug>.json
             └──► dist/index.html, dist/episodios/** (HTML + JSON-LD + sitemap)
```

---

## 3. Configuration, Contracts & Interfaces

### 3.1 Site & Podcast Category Configuration (`src/data/site.ts`)

Add strongly typed podcast and category definitions to `src/data/site.ts`:

```ts
export interface PodcastCategoryConfig {
  readonly slug: string; // Matches Cloudflare R2 folder name (e.g., 'cloudcasters', 'xp')
  readonly name: Record<Locale, string>;
  readonly description: Record<Locale, string>;
  readonly rssImage?: string; // Optional override; defaults to SITE.rssCoverImage
}

export interface PodcastRssConfig {
  readonly author: string;
  readonly ownerName: string;
  readonly ownerEmail: string; // Public email required by Apple Podcasts & Spotify
  readonly copyrightHolder: string;
  readonly primaryCategory: 'Technology'; // Self-closing; Technology has no Apple subcategories
  readonly secondaryCategory?: string; // Optional valid Apple top-level category
  readonly explicit: boolean; // Emits lowercase 'true' | 'false'
  readonly type: 'episodic' | 'serial';
  readonly locked: boolean; // Emits <podcast:locked owner="...">yes|no</podcast:locked>
}
```

- **Canonical URL & Podcast fields in `SITE`**:
  - `siteUrl: 'https://cloudcasters.org'`
  - `rssFeedUrl: 'https://cloudcasters.org/rss.xml'`
  - `rssCoverImage: '/images/podcast-cover-rss.png'`
  - `defaultCoverImage: '/images/podcast-cover.png'` _(unchanged for web UI & OG cards)_
  - `mediaBaseUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev'` _(centralized R2 public base URL; single swap point when migrating to a custom domain)_
  - `podcast`:
    - `author: 'Fabricio Sanchez e Evilazaro Alves'` (matching Spotify show JSON-LD)
    - `ownerName: 'Fabricio Sanchez e Evilazaro Alves'`
    - `ownerEmail: 'cloud.casters@outlook.com'`
    - `copyrightHolder: 'Cloud Casters'`
    - `primaryCategory: 'Technology'`
    - `explicit: false`, `type: 'episodic'`, `locked: true`
  - `categories` (initial registry; descriptions refined against the full Spotify episode list during seeding):
    - `cloudcasters`: `Cloud Casters` (`pt-br`: `'Seu podcast sobre cloud computing e transformação digital'`, `en`: `'Your podcast about cloud computing and digital transformation'`)
    - `xp`: `Cloud Casters XP` (`pt-br` / `en` descriptions aligned with the XP episodes read from Spotify `3XJYNQuk6nEacOjI3dhN3G`)
  - `platforms`: Spotify `url` updated to `'https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G'`; RSS `url` updated to `'https://cloudcasters.org/rss.xml'`.
- **Category helper (`getPodcastCategoryMeta(slug, locale)`)**: Looks up `SITE.categories` by `slug`. If an episode uses a new R2 folder slug not yet registered in `SITE.categories`, gracefully derives a title-cased display name (e.g., `'deep-dive'` → `'Deep Dive'`) and falls back to `SITE.description[locale]` + `SITE.rssCoverImage` so adding a new R2 category never breaks builds.

### 3.2 Episode Frontmatter Schema Contract (`src/content/schema.ts`)

Extend `episodeSchema` without breaking existing fields, keeping `src/content/schema.ts` free of any `astro:content` imports:

| Field                     | Zod Type                                                                                                                          | Default        | Notes                                                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `category`                | `z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(40)`                                                                   | _(required)_   | Lowercase R2 folder slug (e.g., `'cloudcasters'`, `'xp'`).                                                                              |
| `guid`                    | `z.string().trim().min(1).max(200)`                                                                                               | _(required)_   | Immutable `<guid isPermaLink="false">` value (e.g., `cloudcasters:xp:ep-001`). Never mutate once published.                             |
| `audioLength`             | `z.number().int().positive().max(1_073_741_824).optional()`                                                                       | `undefined`    | **Required (`1..1_073_741_824`) on published (`draft: false`) episodes via `superRefine`**; optional on `draft: true` work-in-progress. |
| `audioMimeType`           | `z.enum(['audio/mpeg', 'audio/x-m4a', 'audio/mp4', 'audio/ogg', 'audio/wav'])`                                                    | `'audio/mpeg'` | Valid podcast enclosure MIME type; also feeds `MediaObject.encodingFormat` in JSON-LD via `[slug].astro`.                               |
| `explicit`                | `z.boolean()`                                                                                                                     | `false`        | Emits lowercase `true` or `false` in `<itunes:explicit>`.                                                                               |
| `episodeType`             | `z.enum(['full', 'trailer', 'bonus'])`                                                                                            | `'full'`       | Emits `<itunes:episodeType>`; `<itunes:episode>` is omitted on `'trailer'` / `'bonus'` items.                                           |
| `duration`                | Existing `durationPattern` + `.refine(isValidClockDuration)`                                                                      | _(required)_   | Rejects out-of-range clock strings like `'99:99'` (matching `episodeChapterSchema.time`).                                               |
| `audioUrl` / `coverImage` | `safeMediaOrImageUrl` tightened to reject internal whitespace (`!/\s/.test(url)`) and validate `http(s)` URLs with `new URL(url)` | _(required)_   | Published RSS enclosures additionally require `https:` protocol inside `validateFeedEpisodes()`.                                        |

- **Flat MDX filename invariant**: All `pt-br` episodes MUST live directly under `src/content/episodes/pt-br/<slug>.mdx` (no nested `<category>/` subfolders) because `getEpisodeSlugFromId()` only strips `^(pt-br|en)/` and Astro's `/episodios/[slug]` route is single-segment. Recommended filename convention: `<category>-ep-NNN-<title-slug>.mdx` (or `ep-NNN-<title-slug>.mdx` when globally numbered) so filenames never collide across categories.
- **Cross-episode build-time validation (`validateFeedEpisodes(episodes)` in `src/lib/rss.ts`)**: `RssEpisodeInput` includes `draft?: boolean`; both `validateFeedEpisodes()` and the RSS/chapters builders defensively filter `draft !== true` first (so passing mixed draft + published arrays in unit tests excludes drafts cleanly without failing on optional draft `audioLength`). Among all remaining published episodes in the feed, validate that:
  1. No two published episodes share the same `guid` (Apple Podcasts rejects duplicate GUIDs).
  2. No two published episodes share the same `audioUrl` (Apple Podcasts silently ignores duplicate enclosure URLs).
  3. Every published episode has `audioLength` in `1..1_073_741_824` and a valid `https:` `audioUrl` (parsed via `new URL()`, zero whitespace).

### 3.3 RSS 2.0 + Apple + Spotify + Podcasting 2.0 XML & Chapters Contracts (`src/lib/rss.ts`)

1. **XML Declaration & Root Element**:
   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <rss version="2.0"
     xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:podcast="https://podcastindex.org/namespace/1.0">
   ```
2. **Sanitization & URL Normalization Helpers**:
   - `stripIllegalXmlChars(input)`: Remove XML 1.0 illegal control characters (`U+0000`–`U+0008`, `U+000B`, `U+000C`, `U+000E`–`U+001F`), noncharacters (`U+FFFE`, `U+FFFF`), and lone UTF-16 surrogates using a **character-code loop** (`charCodeAt`), NOT a control-character regex literal (preserving ESLint `no-control-regex` compliance).
   - `escapeXml(input)` / `escapeHtml(input)`: Apply `stripIllegalXmlChars`, then escape `&`, `<`, `>`, `"`, `'`.
   - `wrapCdata(html)`: Apply `stripIllegalXmlChars` and replace every `]]>` with `]]]]><![CDATA[>`.
   - `truncateUnicode(text, maxCodePoints = 4000)`: Slice by Unicode code points (`Array.from(text)`) so truncation never splits surrogate pairs/emoji mid-character.
   - Normalize `siteUrl` with `.replace(/\/+$/, '')` (using `resolveAbsoluteUrl`) so Astro's `context.site.toString()` trailing slash never produces double slashes (`//rss.xml`).
3. **Channel Elements** (emitted for `/rss.xml` and each `/rss/<category>.xml`):
   - `<title>`, `<link>`, `<description>` (code-point-truncated `<= 4,000`), `<language>` (`LOCALE_BCP47[locale].toLowerCase()`, i.e. `pt-br` / `en-us`)
   - `<copyright>` — `© ${copyrightYear} ${SITE.podcast.copyrightHolder}` where `copyrightYear` is derived deterministically from the newest episode's `pubDate.getUTCFullYear()` (fallback `2026` when empty) so builds stay byte-identical across calendar years.
   - `<lastBuildDate>` — RFC 2822 UTC (`new Date(latestPubDate).toUTCString()`) when `episodes.length > 0`; **omitted** when `episodes.length === 0` (avoids `"Invalid Date"` while remaining valid RSS 2.0 and deterministic).
   - `<atom:link href="<canonicalSelfUrl>" rel="self" type="application/rss+xml" />`
   - `<itunes:author>`, `<itunes:type>`, `<itunes:explicit>` (`true` | `false`), `<itunes:image href="<absoluteRssCoverUrl>" />`
   - `<itunes:owner><itunes:name>...</itunes:name><itunes:email>...</itunes:email></itunes:owner>`
   - `<itunes:category text="Technology" />` _(self-closing; no invalid subcategories; `<itunes:summary>` intentionally omitted as deprecated by Apple)_
   - `<podcast:locked owner="<ownerEmail>">yes|no</podcast:locked>`
   - `<podcast:guid><uuidv5></podcast:guid>` — computed via `computePodcastGuid(feedUrl)`:
     - Normalize `feedUrl`: trim, strip leading `^https?:\/\/` (case-insensitive), strip trailing `/+$`.
     - Compute RFC 4122 / RFC 9562 UUIDv5 (SHA-1) using Node `node:crypto` and fixed Podcasting 2.0 namespace UUID `ead4c236-bf58-58c6-a2c6-a6b28d128cb6`.
     - Spec vector check: `computePodcastGuid('https://podnews.net/rss/') === '9b024349-ccf0-5f69-a609-6b82873eab3c'`.
4. **Item Ordering & Item Elements**:
   - Filter out any `draft === true` entries defensively, then sort published items newest-first: `b.pubDate.getTime() - a.pubDate.getTime() || b.episodeNumber - a.episodeNumber || a.slug.localeCompare(b.slug)` (matching website sorting in `index.astro` and `episodios/index.astro`; `[slug].astro` computes oldest-first as the exact `.slice().reverse()` of this sort so `prevEpisode`/`nextEpisode` stay strictly aligned even on tie-breakers).
   - Required tags per `<item>`:
     - `<title>`, `<link>` (`https://cloudcasters.org/episodios/<slug>/`), `<guid isPermaLink="false">`, `<pubDate>` (RFC 2822)
     - `<description>` (plain-text `summary`, XML-escaped, code-point-truncated to `<= 4,000` chars)
     - `<content:encoded><![CDATA[...]]></content:encoded>` — sanitized HTML show notes composed from structured frontmatter: HTML-escaped `<p>` summary, optional `<h3>${escapeHtml(t(locale, 'episode.takeawaysTitle'))}</h3><ul>...</ul>` (every takeaway HTML-escaped), optional `<h3>${escapeHtml(t(locale, 'episode.resourcesTitle'))}</h3><ul>...</ul>` (skipping any `resource.url` whose scheme is not `https://` or `http://` for defense-in-depth outside `episodeSchema`, then HTML-escaping `url`, `title`, and optional `description`), and canonical link back to `https://cloudcasters.org/episodios/<slug>/`. _(Explicit trade-off: composed deterministically from structured frontmatter rather than rendering MDX ASTs outside Astro page containers; full MDX notes remain linked via `<link>` and the footer CTA in `<content:encoded>`.)_
     - `<enclosure url="<absoluteAudioUrl>" length="<audioLength>" type="<audioMimeType>" />`
     - `<category>` — first `<category>` is the episode's podcast group display name (e.g., `Cloud Casters` / `Cloud Casters XP`), followed by unique topic `tags`
     - `<itunes:title>`, optional `<itunes:episode>` (emitted **only** when `episodeType === 'full'` AND every published `full` episode in the feed has a unique `(season ?? 0, episodeNumber)` tuple; if any collision exists in a feed, omit `<itunes:episode>` **feed-wide** for consistency — applied identically to `/rss.xml` and `/rss/<category>.xml`), optional `<itunes:season>`, `<itunes:episodeType>`, `<itunes:duration>` (`const sec = (durationSeconds && durationSeconds > 0) ? durationSeconds : parseDurationToSeconds(duration)` — emitted as integer seconds when `sec > 0`, omitted when `0`), `<itunes:explicit>` (`true` | `false`)
     - Optional `<itunes:image href="<resolvedAbsoluteCoverUrl>" />` — normalize `coverImage`, `SITE.defaultCoverImage`, and `SITE.rssCoverImage` via `resolveAbsoluteUrl(..., normalizedSiteUrl)` first, then parse `new URL(resolved)` inside `try/catch`; emit **only** when parsing succeeds, `parsed.protocol === 'https:'` (never plain `http://`), the resolved URL differs from both resolved default/RSS covers, **and** `parsed.pathname.toLowerCase()` ends with `.png`, `.jpg`, or `.jpeg` (handles uppercase extensions and `?v=2` cache-busters while rejecting `.svg`/`.webp`, invalid URLs, relative `href`s, or leaking the `800×800` default cover)
     - `<podcast:chapters url="https://cloudcasters.org/chapters/<slug>.json" type="application/json+chapters" />` — emitted **only** when `chapters.length > 0`.
5. **JSON Chapters `1.2.0` (`src/pages/chapters/[slug].json.ts`)**:
   ```json
   {
     "version": "1.2.0",
     "chapters": [
       { "startTime": 0, "title": "Abertura" },
       { "startTime": 375, "title": "Tema principal" }
     ]
   }
   ```
   - `startTime` is converted via `parseDurationToSeconds(chapter.time)` and sorted ascending by `startTime`.

### 3.4 Publishing & Seeding CLI Contracts (`scripts/`)

Both CLI scripts call `if (existsSync('.env')) process.loadEnvFile('.env');` **strictly inside their direct-run CLI entrypoint** (`isDirectRun`), NEVER at module top level, so Vitest imports (`tests/scripts/*.test.ts`) never read local `.env` secrets.

1. **`scripts/seed-episodes.ts`** (`npm run seed:episodes` / `npm run seed:episodes:dry`):
   - **Input Sources (composable so hybrid workflows work cleanly)**:
     - **Unified Offline Manifest (`--from-manifest <path.json>`)**: Recommended default. Accepts a strictly typed JSON array of pre-paired episode records (`title`, `pubDate`, `duration`/`durationMs`, `summary`, `spotifyUrl`, `category`, `r2Key`/`audioUrl`, optional `audioLength`, optional `audioMimeType`, optional `episodeNumber`, `season`, `youtubeId`, `tags`, `explicit`, `episodeType`). _(JSON-only; no CSV parser dependency.)_
     - **Automatic HTTP `HEAD` resolution for omitted `audioLength`**: When a manifest record (e.g., seeded from Spotify + a plain R2 filename list without S3 keys) omits `audioLength` or `audioMimeType` on a `draft: false` episode, `scripts/seed-episodes.ts` automatically resolves them via unauthenticated HTTP `HEAD` against `audioUrl` (sharing the bounded-concurrency/retry `HEAD` helper with `verify-audio-metadata.ts`, skipping network calls whenever `audioLength` is already present in the manifest or R2 `ListObjectsV2`).
     - **Separate / Hybrid Sources**: `--spotify-manifest <path.json>` OR live Spotify Web API (`SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_SHOW_ID` default `'3XJYNQuk6nEacOjI3dhN3G'`, `SPOTIFY_MARKET` default `'BR'`, paginating `GET /v1/shows/{id}/episodes?market=BR&limit=50`) paired with `--r2-manifest <path.json>` OR live R2 S3 `ListObjectsV2` (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` default `'cloudcasters-episodes'`, `R2_PUBLIC_BASE_URL` fallback `SITE.mediaBaseUrl`, handling `IsTruncated` / `NextContinuationToken`). This cleanly supports seeding from a browser-extracted Spotify JSON manifest + live R2 S3 bucket listing without needing a Spotify Developer App.
   - **Deterministic Matching, Numbering & GUID Rules**:
     - Parses top-level `<category>/<filename>` R2 object keys: ignores 0-byte directory marker keys (`key.endsWith('/')` or `size === 0`), warns/skips deeply nested (`parts.length !== 2`) or non-audio keys, and percent-encodes each URL path segment (`key.split('/').map(encodeURIComponent).join('/')`) when constructing `audioUrl`.
     - Matches R2 files with Spotify metadata via normalized title/filename stem similarity (with explicit `r2Key` override in JSON manifests), reporting any unmatched R2 objects or unmatched Spotify episodes clearly on `stderr`.
     - **Deterministic `guid`**: Derived from the immutable normalized R2 object key (`cloudcasters:${category}/${filename}`) when not explicitly provided — never from array index or `episodeNumber`, so inserting episodes never shifts GUIDs or breaks idempotency.
     - **Deterministic `episodeNumber`**: Uses explicit `episodeNumber` when provided (or parsed from title/filename prefix); otherwise assigns chronological per-category integers (`1..N` ordered oldest-first by `pubDate`, tie-break by normalized R2 key) so newly appended episodes never renumber older episodes.
     - Generates flat filenames (`src/content/episodes/pt-br/<slug>.mdx`), collapses multi-line Spotify descriptions cleanly (normalized single-line double-quoted YAML `summary` + full paragraphs in the MDX body), validates every generated frontmatter object against `episodeSchema` **before** writing, and **never overwrites** existing MDX files (skips existing slugs or matching `guid`/`audioUrl`).
     - Supports `--dry-run` (prints planned creations/skips/warnings without touching disk).
2. **`scripts/verify-audio-metadata.ts`** (`npm run verify:audio` / `npm run verify:audio -- --update`):
   - Scans `src/content/episodes/pt-br/*.mdx` (parsing YAML frontmatter via declared `devDependency` `yaml`), sends HTTP `HEAD` requests (bounded concurrency `<= 5`, `15_000 ms` timeout, exponential backoff up to 3 retries on HTTP `429`/`503`) to every **published** episode's `audioUrl`, and checks:
     - HTTP `200` status
     - `Content-Length` matches `audioLength` (fails with exit code `1` if missing or mismatched without `--update`)
     - `Accept-Ranges: bytes` header present (**fails with exit code `1`** if absent, as Apple Podcasts & Spotify require byte-range support)
     - Normalized `Content-Type` (stripped of `;...` parameters, lowercased; `audio/mp3` normalized to `audio/mpeg`; `application/octet-stream` treated as warning / fallback to audio extension rather than overwriting with an invalid schema enum)
   - **Atomic staging for `--update`**: Completes and validates **all** `HEAD` checks and full `episodeSchema` re-validations (parsed with `yaml`) in memory before writing any file (true zero partial writes on any failure), editing strictly within the opening `---...---` YAML frontmatter fence (inserting `audioMimeType` cleanly if absent).

---

## 4. Limits & Budgets

| Category                       | Hard Limit / Budget                                                                                                                                                                                                                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Episode schema caps**        | Existing caps preserved: `takeaways <= 20`, `chapters <= 100`, `guests <= 10`. New caps: `category` `<= 40` chars (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), `guid` `1..200` chars, `audioLength` integer `1..1_073_741_824` (1 GiB safety ceiling), `duration` validated by `isValidClockDuration`.            |
| **RSS feed XML limits**        | `<description>` plain text `<= 4,000` Unicode code points (surrogate-pair-safe truncation); `<itunes:title>` / `<title>` trimmed non-empty; XML 1.0 illegal control chars, `U+FFFE`/`U+FFFF`, and lone surrogates stripped via char-code loop; deterministic `<lastBuildDate>` & `<copyright>` year. |
| **Artwork budgets**            | `public/images/podcast-cover-rss.png`: exact `1400×1400` opaque 3-channel RGB PNG (`hasAlpha: false`), `< 250 KB`. `public/images/podcast-cover.png`: stays `800×800` opaque RGB PNG, `< 120 KB` (zero web LCP regression).                                                                          |
| **Build-time network budget**  | **0** outbound HTTP calls during `npm run build`, `npm run check`, `npm run test:unit`, and `npm run test:e2e`.                                                                                                                                                                                      |
| **CLI network limits**         | HTTP timeout `15_000 ms` per request; HTTP `HEAD` concurrency cap `<= 5`; up to 3 retries with exponential backoff on HTTP `429`/`503`; Spotify pagination `limit = 50`, safety cap `<= 100` pages; R2 `ListObjectsV2` pagination safety cap `<= 100` pages.                                         |
| **UI & accessibility budgets** | **0** critical/serious axe-core WCAG 2.1 AA violations across all routes in Light & Dark modes; **0 px** horizontal overflow on desktop & mobile; category filter script adds `< 1 KB` inline JS with zero external runtime deps.                                                                    |

---

## 5. Error Responses, Build-Time Failures & Degraded-Mode Behavior

| Scenario                                                                                                                      | Layer           | Required Behavior / Response                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Valid feed request (`/rss.xml`, `/rss/cloudcasters.xml`, `/rss/xp.xml`)**                                                   | Static Build    | Returns HTTP `200`, valid UTF-8 XML (`Content-Type: application/rss+xml; charset=utf-8` in `astro dev`; static `text/xml` in `astro preview` via Vite/`mrmime` and standard XML MIME via GitHub Pages `mime-db` in production). |
| **Valid chapters request (`/chapters/<slug>.json`)**                                                                          | Static Build    | Returns HTTP `200`, valid JSON Chapters `1.2.0` (`Content-Type: application/json+chapters; charset=utf-8` in `astro dev`; `application/json` in `astro preview` and on GitHub Pages).                                           |
| **Unknown category (`/rss/unknown.xml`) or unknown/chapterless `/chapters/<slug>.json`**                                      | Static Build    | Not emitted by `getStaticPaths()`; GitHub Pages serves static HTTP `404` (`/404.html`).                                                                                                                                         |
| **Zero published episodes in a category (or all episodes are `draft: true`)**                                                 | Static Build    | Category is omitted from `src/pages/rss/[category].xml.ts` `getStaticPaths()`; `/rss.xml` builds valid channel XML omitting `<lastBuildDate>` with zero `<item>` elements.                                                      |
| **Duplicate `guid` or duplicate `audioUrl` across published episodes**                                                        | Build Error     | `validateFeedEpisodes()` throws a descriptive `Error` listing the colliding slugs/values, failing `npm run build` fast before invalid XML can ever deploy to Spotify/Apple.                                                     |
| **Invalid frontmatter (`audioLength <= 0` on published, invalid clock `duration`, bad `category`, whitespace in `audioUrl`)** | Build Error     | `astro/zod` Content Layer validation fails `astro check` and `astro build` immediately with file path and field error.                                                                                                          |
| **Missing `context.site` in Astro endpoint**                                                                                  | Build Error     | Falls back to `SITE.siteUrl` (`https://cloudcasters.org`) normalized via `.replace(/\/+$/, '')`, or throws if neither is a valid `https://` URL.                                                                                |
| **Unregistered R2 category slug in MDX (e.g., future `category: 'shorts'`)**                                                  | Degraded UI/RSS | Automatically generates `/rss/shorts.xml`, shows `'Shorts'` badge/filter chip on `/episodios/`, and falls back to `SITE.description[locale]` + `SITE.rssCoverImage`.                                                            |
| **Episode text contains `<`, `&`, `]]>`, lone surrogates, or control chars**                                                  | XML Builder     | Illegal XML chars stripped via char-code loop; XML/HTML entities escaped across all fields; `]]>` inside `<content:encoded>` split safely (`]]]]><![CDATA[>`).                                                                  |
| **Episode `coverImage` is `.svg` or `.webp`**                                                                                 | XML Builder     | Per-item `<itunes:image>` is omitted (channel inherits `1400×1400` PNG `podcast-cover-rss.png`) so Apple/Spotify never receive an invalid image format.                                                                         |
| **Spotify Web API returns `401`/`403`/`429` (2026 Personal tier / no Premium)**                                               | CLI Tooling     | `scripts/seed-episodes.ts` exits non-zero (`exitCode = 1`) with clear diagnostic message (never logging secrets) and points the user to `--from-manifest <path.json>`.                                                          |
| **R2 S3 credentials missing or `HEAD` check fails after retries / missing `Content-Length`**                                  | CLI Tooling     | Exits non-zero (`exitCode = 1`), reports exact failing episode slug + HTTP status/header mismatch, and performs **zero** partial writes to MDX files.                                                                           |
| **Cloudflare `r2.dev` returns HTTP `429` in browser player**                                                                  | Runtime UI      | Existing `PersistentPlayer.tsx` error state (`[data-player-error]`) and retry control (`playerStore.retry()`) surface gracefully with zero uncaught errors.                                                                     |

---

## 6. What Must Not Change (Preserved Invariants)

1. **Strict-mode `<head>` & characterization DOM contracts (`e2e/characterization.spec.ts`)**:
   - Exactly **1** `<link rel="canonical">`, exactly **1** `<link rel="alternate" type="application/rss+xml">` in `<head>` (pointing to master `https://cloudcasters.org/rss.xml` — never add multiple `<link rel="alternate">` RSS tags in `<head>`).
   - Unique `[data-theme-toggle]`, unique `[data-open-consent]`, unique `[data-hero-play]` on `/`, single `[data-track-subscribe="spotify"]` on `/` and `/sobre/`, single `[data-track-subscribe="rss"]` on `/`, `<h1>` containing `Cloud Casters` on `/`, `[data-host-card]` + `[data-host-monogram]` (`FS`) on `/sobre/`, inline `CloudCastersLogo` SVGs (`44×32` header / `39×28` footer, `aria-hidden="true"`), zero duplicate DOM `id`s, zero horizontal overflow, HTTP `200` on static favicons, default covers, and `/images/podcast-cover-rss.png`.
2. **All runtime stores, islands, privacy & telemetry contracts**:
   - `src/lib/storage.ts` (`cc-theme`, `cc-consent`, `cc-player-state`, `parseActiveEpisodeSnapshot()`), `src/lib/playerStore.ts`, `src/lib/analytics.ts` (all 10 typed GA4 events + View Transition `page_view`), `BaseLayout.astro` inline no-FOUC theme + default-denied LGPD Consent Mode v2, `transition:persist` on `PersistentPlayer` and `ConsentBanner`, lazy `youtube-nocookie.com` & audio/video mutual pause in `MediaToggle.tsx`.
3. **Visual design system & web artwork weight**:
   - Cool Cloud Paper / Obsidian Slate-Blue `--cc-*` tokens in `src/styles/tokens.css` (pinned by `e2e/theme.spec.ts`), `.cc-*` primitives, `@fontsource/poppins`, and `public/images/podcast-cover.png` (`800×800`, `< 120 KB`).
4. **i18n parity & unprefixed `pt-br` routing**:
   - 100% key parity between `src/i18n/pt-br.ts` and `src/i18n/en.ts`, `i18nConfig.showSwitcher === false`, unprefixed routes (`/`, `/episodios/`, `/episodios/[slug]/`, `/sobre/`, `/privacidade/`, `/404`).
5. **Security & repository hygiene**:
   - `SeoHead.astro` keeps `<` → `\u003c` JSON-LD escaping; `schema.ts` continues rejecting `javascript:` and protocol-relative `//` URLs; `.env*` and R2/Spotify credentials are never committed.

---

## 7. Commands, Code Style & Testing Strategy

### 7.1 Commands

```bash
# Local development, build & quality gates
npm run dev                                  # Astro dev server (serves /rss.xml, /rss/<category>.xml, /chapters/<slug>.json)
npm run build                                # Offline static build into dist/ (required before test:e2e)
npm run preview                              # Preview dist/ locally
npm run check                                # astro check && tsc --noEmit
npm run lint                                 # eslint .
npm run format:check                         # prettier --check .
npm run test:unit                            # vitest run
npm run test:e2e                             # playwright test (desktop + mobile Chromium + axe-core WCAG AA)
npm run format:check && npm run test:all     # Full CI-equivalent gate

# New publishing & verification CLI commands (local / network-enabled)
npm run seed:episodes:dry                    # tsx scripts/seed-episodes.ts --dry-run
npm run seed:episodes                        # tsx scripts/seed-episodes.ts [--from-manifest <path.json>]
npm run verify:audio                         # tsx scripts/verify-audio-metadata.ts [--update]
```

### 7.2 Code Style Example (Astro 5.18.2 Dynamic Static RSS Endpoint)

```ts
// src/pages/rss/[category].xml.ts
// Astro 5.18.2 static file endpoint with getStaticPaths()
// Source: https://docs.astro.build/en/guides/endpoints/#static-file-endpoints
import { getCollection, type CollectionEntry } from 'astro:content';
import type { APIRoute, GetStaticPaths } from 'astro';
import { getEpisodeSlugFromId } from '../../content/schema';
import { DEFAULT_LOCALE } from '../../i18n/config';
import { buildCategoryRssXml, toRssEpisodeInput, validateFeedEpisodes } from '../../lib/rss';

interface CategoryFeedProps {
  category: string;
  episodes: CollectionEntry<'episodes'>[];
}

export const getStaticPaths: GetStaticPaths = async () => {
  const published = await getCollection(
    'episodes',
    ({ data }) => data.locale === DEFAULT_LOCALE && !data.draft,
  );
  const byCategory = new Map<string, CollectionEntry<'episodes'>[]>();

  for (const entry of published) {
    const group = byCategory.get(entry.data.category) ?? [];
    group.push(entry);
    byCategory.set(entry.data.category, group);
  }

  return Array.from(byCategory.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, episodes]) => ({
      params: { category },
      props: { category, episodes } satisfies CategoryFeedProps,
    }));
};

export const GET: APIRoute<CategoryFeedProps> = ({ props, site }) => {
  const inputs = props.episodes.map((entry) =>
    toRssEpisodeInput(getEpisodeSlugFromId(entry.id), entry.data),
  );
  validateFeedEpisodes(inputs);

  const xml = buildCategoryRssXml({
    locale: DEFAULT_LOCALE,
    category: props.category,
    episodes: inputs,
    siteUrl: site?.toString(),
  });

  return new Response(xml, {
    status: 200,
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
```

### 7.3 Testing Strategy & Real-Catalog E2E Coverage Plan

| Test Level                          | Framework & Location                                                              | Scope & Assertions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unit: RSS & Chapters**            | Vitest (`tests/unit/rss.test.ts`)                                                 | Valid XML parsed cleanly by `fast-xml-parser`, namespaces (`itunes`, `atom`, `content`, `podcast`), `<podcast:guid>` UUIDv5 spec test vector (`podnews.net/rss`), `<podcast:locked>`, `<enclosure>`, RFC 2822 dates, deterministic `<lastBuildDate>` & `<copyright>` (and `<lastBuildDate>` omission on 0 episodes), char-code control-char stripping & CDATA `]]>` escaping, localized `<content:encoded>` headings & full HTML escaping, surrogate-pair-safe 4,000-char `<description>` truncation, `.svg`/`.webp` `<itunes:image>` omission, `<itunes:duration>` falsy-zero handling, no deprecated `<itunes:summary>`, self-closing `<itunes:category text="Technology" />`, `trailer`/`bonus` `<itunes:episode>` omission, newest-first sorting, draft exclusion, duplicate `guid`/`audioUrl` rejection, per-category filtering, JSON Chapters `1.2.0` ascending `startTime`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Unit: Schema, SEO & i18n**        | Vitest (`tests/unit/content-schema.test.ts`, `seo.test.ts`, `i18n.test.ts`)       | Validate new frontmatter fields (`category`, `guid`, `audioLength` required on published / optional on draft / `<= 1 GiB`, `audioMimeType`, `explicit`, `episodeType`, `isValidClockDuration` on `duration`, no whitespace in `audioUrl`), `https://cloudcasters.org` canonical/JSON-LD URLs, `encodingFormat`, and 100% `pt-br`/`en` key parity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Unit: Publishing CLI**            | Vitest (`tests/scripts/seed-episodes.test.ts`, `verify-audio-metadata.test.ts`)   | Mocked Spotify/R2 responses (`ListObjectsV2` pagination, 0-byte markers, segment encoding), `--from-manifest` JSON ingestion, multi-line YAML summary normalization, `--dry-run` no-write guarantee, non-destructive skip of existing MDX files, `verify-audio-metadata.ts --update` atomic zero-partial-write behavior, `Content-Type` normalization, and `429`/`503` retry backoff.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **E2E: Catalog-Driven Coverage**    | Playwright (`e2e/helpers/catalog.ts`, `e2e/rss.spec.ts`, updated `e2e/*.spec.ts`) | Shared `e2e/helpers/catalog.ts` parses real MDX frontmatter from `src/content/episodes/pt-br/*.mdx` (using declared `devDependency` `yaml`) to supply deterministic test targets: `latest` (for hero), `secondRecent` (within top 5 for `home.spec.ts` `[data-recent-episodes]`), `oldest` & `newest` (for `prevEpisode`/`nextEpisode` boundary nav), `videoEpisode` (with `youtubeId`, `resources`, `takeaways`, `chapters`), `audioOnlyEpisode` (without `youtubeId`), tagged episodes covering `SITE.topicsBento`, and a `draft: true` sentinel episode. Intercepts `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/**` (plus `**/*.mp3`, `**/*.m4a`) with `e2e/fixtures/silent.mp3`. **Catalog richness & YouTube prerequisite**: during seeding, enrich at least one flagship real episode with `youtubeId` from `@cloudcasters` (escalate under **Ask First** if zero Cloud Casters episodes have a YouTube video on `@cloudcasters`, rather than silently weakening `a11y.spec.ts`/`analytics-events.spec.ts`/`episode-detail.spec.ts`), `resources`, `takeaways`, `chapters`, and core topic `tags` (covering all 5 `SITE.topicsBento` tags across the catalog), plus at least one audio-only episode and one `draft: true` sentinel. `e2e/rss.spec.ts` verifies HTTP `200`, XML/JSON `Content-Type` matching `astro preview` (`xml` / `json`), and valid parsed XML/JSON payloads on `/rss.xml`, `/rss/cloudcasters.xml`, `/rss/xp.xml`, and `/chapters/<slug>.json`, plus category filtering & clear-filters reset on `/episodios/`. `e2e/characterization.spec.ts` adds HTTP `200` check for `/images/podcast-cover-rss.png`. |
| **Post-Deploy External Validation** | Manual after GitHub Pages deploy                                                  | Validate live `https://cloudcasters.org/rss.xml` (and per-category feeds) in Podbase / CastFeedValidator, Apple Podcasts Connect, Spotify for Creators, and at least one Podcasting 2.0 client for chapter loading.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

---

## 8. Boundaries

- **Always**:
  - Run `npm run format:check && npm run test:all` before finalizing implementation changes.
  - Validate all generated/seeded episode frontmatter through `episodeSchema` (`src/content/schema.ts`) and keep `astro build` 100% offline.
  - Keep `src/i18n/pt-br.ts` and `src/i18n/en.ts` at 100% key parity and guard Astro View Transition listeners (`window.__cc*Bound` + `dataset.bound = 'true'`).
  - Preserve existing `<guid>` values once published — never mutate an episode's `guid` after release.
  - Update `AGENTS.md` alongside codebase changes so project rules stay accurate.
- **Ask First**:
  - Before adding any `devDependency` beyond `yaml` (e.g., `@aws-sdk/client-s3` vs. zero-dep SigV4 fetch for R2 S3 listing).
  - If `@cloudcasters` has zero published YouTube videos to pair with a real episode (to decide how `MediaToggle` video E2E tests stay covered without weakening assertions).
  - Before adding a second host profile (`Evilazaro Alves`) to `SITE.hosts` on `/sobre/`.
  - Before changing `SITE.mediaBaseUrl` to a custom domain or relocating `/chapters/<slug>.json` to R2.
  - Before modifying CI workflows beyond retiring `.github/workflows/sync-episodes.yml`.
- **Never**:
  - Commit `.env*`, Cloudflare R2 S3 keys, Spotify Client Secrets, or build/test outputs (`dist/`, `.astro/`, `coverage/`, `playwright-report/`, `test-results/`).
  - Make live HTTP requests to Cloudflare R2 or Spotify inside `astro build` or automated tests.
  - Overwrite manually edited `.mdx` show notes during seeding/re-seeding.
  - Add a second `<link rel="alternate" type="application/rss+xml">` to `<head>` (breaks strict-mode characterization contract) or weaken/delete existing accessibility/characterization assertions.

---

## 9. Success Criteria

Implementation is complete when every item below passes:

- [ ] `astro.config.mjs`, `src/data/site.ts`, `public/robots.txt`, sitemap, JSON-LD (including `associatedMedia.encodingFormat` from `[slug].astro`), and RSS feeds all resolve canonically to `https://cloudcasters.org`, and `SITE.platforms` links to `https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`.
- [ ] `dist/rss.xml`, `dist/rss/cloudcasters.xml`, and `dist/rss/xp.xml` build cleanly offline with valid UTF-8 RSS 2.0 + Apple + Spotify + Atom + `<content:encoded>` + Podcasting 2.0 XML (`<podcast:locked>`, `<podcast:guid>`, `<podcast:chapters>` where chapters exist), zero deprecated `<itunes:summary>`, self-closing `<itunes:category text="Technology" />`, unique immutable `<guid isPermaLink="false">`, and exact byte `<enclosure>` attributes.
- [ ] `public/images/podcast-cover-rss.png` is an opaque 3-channel RGB `1400×1400` PNG (`hasAlpha: false`, `< 250 KB`) returning HTTP `200`, while `public/images/podcast-cover.png` remains `800×800` (`< 120 KB`).
- [ ] All real published Cloud Casters episodes from Spotify + R2 (`cloudcasters/` and `xp/`) are cataloged flat in `src/content/episodes/pt-br/*.mdx`, dummy placeholder episodes (`cdn.cloudcasters.example`) are removed, Homepage Bento topic tags resolve to real episodes, and draft episodes are excluded from all RSS feeds and public pages.
- [ ] Website and RSS feeds share unified `pubDate`-first sorting; category badges render on cards, hero, and episode detail; `/episodios/` filters and searches cleanly by category (including `[data-clear-filters]` reset and View Transitions persistence); and per-category RSS links are discoverable on `/episodios/`.
- [ ] `.github/workflows/sync-episodes.yml`, legacy `scripts/import-episodes.ts`, and orphaned `tests/scripts/fixtures/*` are retired/replaced by tested `scripts/seed-episodes.ts` (`--dry-run`, `--from-manifest <json>`) and `scripts/verify-audio-metadata.ts` (`--update` with atomic staging & `429` retry backoff).
- [ ] `AGENTS.md` is updated to reflect the new scripts, retired workflow, and unified `cloudcasters.org` domain.
- [ ] `npm run format:check && npm run test:all` passes 100% offline with zero TypeScript, ESLint, Prettier, Vitest, Playwright, or WCAG 2.1 AA axe-core errors.

---

## 10. Resolved Inputs & Implementation Prerequisite

1. **Public R2 Base URL (`SITE.mediaBaseUrl`) — Resolved**: `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev`
2. **Public `<itunes:owner>` / `<podcast:locked>` Email — Resolved**: `cloud.casters@outlook.com` (author/owner name from Spotify JSON-LD: `Fabricio Sanchez e Evilazaro Alves`).
3. **Category Display Copy & Full Episode List — Resolved Strategy**:
   - Main show title & tagline verified from Spotify (`3XJYNQuk6nEacOjI3dhN3G`): `Cloud Casters` — _"Seu podcast sobre cloud computing e transformação digital"_.
   - Initial category display titles: `'cloudcasters'` → `Cloud Casters`, `'xp'` → `Cloud Casters XP`, with per-category descriptions and every episode's title, date, summary, duration, and Spotify URL extracted directly from the full Spotify show list (`https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`).
4. **Catalog Seeding Strategy — Resolved (Zero Spotify App Required)**:
   - Default to `--from-manifest <path.json>` populated from the full public Spotify show list + Cloudflare R2 object keys inside `cloudcasters/` and `xp/`. When `audioLength` is omitted (Option (b) below), `seed-episodes.ts` resolves exact byte sizes & MIME types via unauthenticated HTTP `HEAD` against `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/...` before validating with `episodeSchema`, and `npm run verify:audio` confirms every published episode's HTTP `200`, `Content-Length`, and `Accept-Ranges: bytes`.
   - **Only prerequisite needed when seeding starts**: Because `pub-*.r2.dev` does not expose a public directory listing of bucket keys, we will need either (a) local read-only R2 S3 API keys in `.env` (`R2_ACCESS_KEY_ID` + `R2_SECRET_ACCESS_KEY`, never committed) so `seed-episodes.ts` can run `ListObjectsV2` on `cloudcasters-episodes`, or (b) a plain list of the filenames inside `cloudcasters/` and `xp/`.
