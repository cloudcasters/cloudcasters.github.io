# Intent: Self-Hosted Podcast RSS Feed, Multi-Category Feeds & Real Catalog Migration

- **Status**: Confirmed via `/grill-me` & verified via `source-driven-development`
- **Target Repo**: `cloudcasters.github.io`
- **Detected Stack Versions** (verified from `node_modules/*/package.json` & `package.json`):
  - `astro`: `5.18.2` (`output: 'static'`, Content Layer API, `ClientRouter`, bundled `zod@3.25.76` via `astro/zod`; native `APIRoute` / `GetStaticPaths` confirmed in `node_modules/astro/dist/types/public/common.d.ts`)
  - `@astrojs/mdx`: `4.3.14` | `@astrojs/preact`: `4.1.3` | `@astrojs/sitemap`: `3.7.8`
  - `@astrojs/rss`: **not installed** (reconciled to pure TypeScript XML builder — see Section 10.1)
  - `fast-xml-parser`: `5.12.1` (devDependency) | `sharp`: `0.34.5`
  - `vitest`: `4.1.12` | `@playwright/test`: `1.66.1` | `@axe-core/playwright`: `4.14.1`
- **Authoritative Sources**:
  - **Episode Catalog (Spotify Show)**: `https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`
  - **Audio Storage (Cloudflare R2 Bucket)**: `cloudcasters-episodes` (S3 API endpoint: `https://75a077c3838f9c100373c7d2e0ef20ff.r2.cloudflarestorage.com/cloudcasters-episodes`, segmented into category folders `cloudcasters/` and `xp/`, extensible to future categories)
- **Baseline**: Builds on the completed podcast UI redesign (`docs/intents/intent-podcast-ui-redesign.md`) and official brand logo & ocean-blue theme (`docs/intents/intent-official-brand-theme-and-logo.md`)

---

## 1. Confirmed Statement of Intent

- **Outcome**: Make `cloudcasters.github.io` (Astro MDX) + Cloudflare R2 (`cloudcasters-episodes`) the **canonical, self-hosted podcast publisher** for Cloud Casters — replacing the 3 placeholder episodes with the real catalog matching Spotify (`3XJYNQuk6nEacOjI3dhN3G`) and R2 audio files, unifying canonical URLs on `https://cloudcasters.org`, and generating standards-compliant RSS 2.0 / Apple Podcasts / Spotify / Podcasting 2.0 feeds: a master feed at `https://cloudcasters.org/rss.xml` plus auto-generated per-category feeds at `https://cloudcasters.org/rss/<category>.xml` (`cloudcasters`, `xp`, and any future R2 category folder).
- **User**:
  - **Listeners** subscribing and playing episodes via Spotify, Apple Podcasts, Pocket Casts, or any RSS podcast app.
  - **Website visitors** discovering, filtering, and playing episodes by category on `cloudcasters.org`.
  - **Podcast host / publisher** authoring, verifying, and publishing new episodes via Git + Cloudflare R2 without an external paid podcast host.
- **Why now**:
  - The repository currently ships only 3 placeholder episodes (`ep-001`–`ep-003`) pointing to dummy `https://cdn.cloudcasters.example/audio/*.mp3` URLs and has no actual RSS XML endpoint (`SITE.rssFeedUrl` is a placeholder).
  - Real episode audio files are already hosted in Cloudflare R2 under `cloudcasters/` and `xp/`, and the real episode list lives on Spotify (`https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`).
  - Current configuration has a domain split (`CNAME` = `cloudcasters.org` vs. `astro.config.mjs` / `src/data/site.ts` / `public/robots.txt` = `https://cloudcasters.github.io`), and `public/images/podcast-cover.png` is `800×800` px (below the `1400×1400` px minimum required by Apple Podcasts and Spotify).
- **Success**:
  - `https://cloudcasters.org/rss.xml` (master feed) and `https://cloudcasters.org/rss/<category>.xml` (starting with `/rss/cloudcasters.xml` and `/rss/xp.xml`, automatically scaling to new categories) generate deterministically at build time and pass RSS 2.0, Apple Podcasts, Spotify, and Podcasting 2.0 validation.
  - All real published Cloud Casters episodes from Spotify + R2 replace the 3 placeholder MDX files in `src/content/episodes/pt-br/` (draft episodes excluded from RSS and public pages) and stream cleanly via R2's public `pub-*.r2.dev` URL.
  - Canonical URLs across `astro.config.mjs`, `src/data/site.ts`, `public/robots.txt`, sitemap, JSON-LD, and RSS feeds align on `https://cloudcasters.org`, and `SITE.platforms` links to the real Spotify show (`https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`).
  - Light, purposeful UI updates expose category badges on cards/detail, category filtering on `/episodios/`, and per-category RSS discovery links alongside `/rss.xml`.
  - Legacy external-RSS sync (`.github/workflows/sync-episodes.yml`) is retired, and CLI tooling pivots to a non-destructive Spotify + R2 seeding & HTTP `HEAD` audio-metadata verification toolkit (with local manifest fallback).
  - Full CI suite (`npm run format:check && npm run test:all`) passes 100% offline with zero live network calls during `astro build`, updated E2E/characterization contracts, and zero critical/serious WCAG 2.1 AA violations.
- **Constraints**:
  - Preserve Astro 5 static generation (`output: 'static'`), `ClientRouter` View Transitions, `transition:persist` islands (`PersistentPlayer`, `ConsentBanner`), LGPD default-denied Consent Mode v2, GA4 telemetry, Cool Cloud Paper / Obsidian ocean-blue theme, strict Zod schema validation, and 100% `pt-br`/`en` i18n key parity.
  - Keep `astro build` completely deterministic and offline-safe (no HTTP requests to Cloudflare R2 or Spotify during static builds or CI).
  - Never commit `.env*` files, Cloudflare R2 S3 API keys/tokens, or Spotify API secrets.
  - Preserve existing strict-mode E2E & brand chrome contracts (`e2e/characterization.spec.ts`, `e2e/theme.spec.ts`, `e2e/a11y.spec.ts`), updating only fixture episode references where dummy episodes are replaced.
- **Out of scope**:
  - Dedicated standalone category landing pages (e.g., `/episodios/<category>/`) or major layout/visual redesign.
  - Configuring a custom R2 media domain (e.g., `media.cloudcasters.org`) or Cloudflare Worker download-analytics proxy (e.g., OP3) in this iteration — deferred to a later step by keeping the R2 public base URL centralized.
  - English (`en`) episode translations or enabling `i18nConfig.showSwitcher`.
  - Legacy external-RSS `<guid>` preservation (confirmed no legacy RSS XML export exists; new deterministic, immutable GUIDs will be generated and stored in frontmatter).

---

## 2. Canonical Domain & Multi-Feed RSS Architecture

### 2.1 Canonical Domain Unification (`https://cloudcasters.org`)

Because RSS `<atom:link rel="self">`, channel `<link>`, `<itunes:image>`, and episode `<link>` URLs form permanent external contracts with Spotify, Apple Podcasts, and podcast clients, unify all site URLs on `https://cloudcasters.org`:

- `astro.config.mjs`: `site: 'https://cloudcasters.org'`
- `src/data/site.ts`: `SITE.siteUrl = 'https://cloudcasters.org'`, `SITE.rssFeedUrl = 'https://cloudcasters.org/rss.xml'`, `SITE.platforms` RSS entry → `https://cloudcasters.org/rss.xml`, Spotify entry → `https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`
- `public/robots.txt`: `Sitemap: https://cloudcasters.org/sitemap-index.xml`
- **GitHub Pages `CNAME` deployment note** _(reconciled from official GitHub Pages docs)_: Because `.github/workflows/deploy.yml` deploys via `actions/deploy-pages@v4` (artifact-based, not branch-based), any standalone root `/CNAME` file is ignored by GitHub Actions deployments. Confirm `cloudcasters.org` is bound and **Enforce HTTPS** is enabled directly under **Repository Settings → Pages → Custom domain**.
- Update unit tests (`tests/unit/seo.test.ts`) that currently expect `https://cloudcasters.github.io` canonical URLs.

### 2.2 Master Feed + Auto-Generated Per-Category Feeds (Astro 5 Static Endpoints)

RSS 2.0 allows a single `<channel>` per XML document, while Cloudflare R2 segments audio into category folders (`cloudcasters/`, `xp/`, and future categories). Implement feeds via **Astro 5.18.2 native static file endpoints** (`APIRoute` + `GetStaticPaths`) backed by a dedicated, zero-dependency pure TypeScript XML builder (`src/lib/rss.ts`) rather than installing `@astrojs/rss` (see Section 10.1):

| Feed Route                                                    | Scope                                                                                | Purpose                                                                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/rss.xml` (`src/pages/rss.xml.ts`)                           | All published `pt-br` episodes (`!draft`) across every category, sorted newest-first | Canonical master podcast feed for the unified Cloud Casters show (e.g., Spotify `3XJYNQuk6nEacOjI3dhN3G`). Each `<item>` includes `<category>` metadata highlighting its group.      |
| `/rss/<category>.xml` (`src/pages/rss/[category].xml.ts`)     | Published `pt-br` episodes (`!draft`) matching `data.category === category`          | Standalone RSS 2.0 / Apple / Spotify / Podcasting 2.0 feed for each podcast group (initially `/rss/cloudcasters.xml` and `/rss/xp.xml`), generated dynamically via `getStaticPaths`. |
| `/chapters/<slug>.json` (`src/pages/chapters/[slug].json.ts`) | Published episodes where `data.chapters.length > 0`                                  | Static JSON Chapters (`version: "1.2.0"`) referenced by `<podcast:chapters url="https://cloudcasters.org/chapters/<slug>.json" type="application/json+chapters" />`.                 |

### 2.3 Extensible Category Registry (`src/data/site.ts`)

- Define a typed category registry in `src/data/site.ts` keyed by the lowercase R2 folder slug (initially `'cloudcasters'` and `'xp'`), storing per-category metadata:
  - `slug` (matching the R2 folder name, e.g., `'cloudcasters'`, `'xp'`)
  - Localized display name (`Record<Locale, string>`)
  - Localized channel description (`Record<Locale, string>`)
  - Optional per-category RSS artwork override (defaults to the canonical show RSS cover art)
  - Optional per-category `<podcast:guid>` seed (derived from canonical feed URL per Podcasting 2.0 UUIDv5 rules)
- **Future extensibility**: Adding a new folder in Cloudflare R2 (e.g., `cloudcasters-episodes/<new-category>/`) and tagging episodes with `category: '<new-category>'` automatically generates `/rss/<new-category>.xml` and surfaces the new category in filters/badges — with graceful fallback metadata if the slug is not yet registered in `src/data/site.ts`.

---

## 3. Cloudflare R2 Audio Hosting & Enclosure Metadata

### 3.1 Public Audio URL Strategy vs. S3 API Endpoint

- **Important boundary** _(verified against Cloudflare R2 docs)_: `https://75a077c3838f9c100373c7d2e0ef20ff.r2.cloudflarestorage.com/cloudcasters-episodes` is Cloudflare R2's authenticated **S3 API endpoint**. Unauthenticated podcast directories (Spotify, Apple Podcasts) and browser `<audio>` players cannot stream from it directly.
- **Public playback & RSS `<enclosure>` URLs**: Serve audio publicly via Cloudflare R2's public URL `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev` on the `cloudcasters-episodes` bucket for initial launch (`https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/<category>/<filename>`).
  - **Operational caveat** _(verified against Cloudflare R2 docs)_: `r2.dev` is intended for non-production/testing, disables Cloudflare Cache/WAF, and applies variable rate & throughput limits (`429 Too Many Requests` under high traffic). Centralizing the R2 public base URL in `src/data/site.ts` (`SITE.mediaBaseUrl`) ensures migrating later to a production **R2 Custom Domain** (e.g., `https://media.cloudcasters.org`, with full Cloudflare edge caching and no `r2.dev` rate limits) is a single-constant update.
  - **HTTP `Range` & `HEAD` compliance** _(verified)_: R2 natively supports single byte-range requests (`Range: bytes=...` → `206 Partial Content`; invalid ranges → `416`), meeting Apple Podcasts, Spotify, and HTML5 `<audio>` seeking requirements.
  - **Media cache-busting note**: Avoid overwriting an existing MP3 or artwork file at the exact same URL path; use a new filename/version suffix if replacing audio or cover art so podcast directories refresh cached copies.
- **S3 API endpoint usage**: Used strictly by local/offline CLI tooling (authenticated via local `.env` S3 Access Key ID + Secret Access Key, never committed and never used during `astro build`) to run `ListObjectsV2` / `HeadObject` across `<category>/` prefixes and inspect exact `ContentLength` and `ContentType`.

### 3.2 Deterministic Enclosure Metadata (`audioLength` & `audioMimeType`)

- Store `audioLength` (exact positive integer byte size) and optional `audioMimeType` (defaulting to `'audio/mpeg'`) explicitly in each episode's MDX frontmatter.
- `astro build` reads these values purely from local MDX frontmatter — **zero network calls to R2 during static build or CI**.
- Provide a CLI helper script that runs HTTP `HEAD` against each episode's public R2 URL (or reads R2 S3 metadata) to populate and verify `audioLength`, `audioMimeType`, HTTP 200 status, and `Accept-Ranges: bytes` support before committing.

---

## 4. Episode Schema, GUID Immutability & Real Catalog Seeding

### 4.1 Frontmatter Schema Additions (`src/content/schema.ts`)

Extend `episodeSchema` (`astro/zod`) while preserving strict validation and existing limits (`takeaways <= 20`, `chapters <= 100`, `guests <= 10`, rejecting protocol-relative `//` URLs):

- `category`: required lowercase slug (`^[a-z0-9-]+$`) matching the R2 folder name (e.g., `'cloudcasters'`, `'xp'`, extensible to future folders).
- `guid`: required non-empty immutable string emitted as `<guid isPermaLink="false">...</guid>` so editing a title, filename, or slug later never changes an episode's RSS identity. Must be unique across all episodes (verified by unit/build checks, as Apple Podcasts rejects duplicate GUIDs and ignores duplicate enclosure URLs).
- `audioLength`: required positive integer (bytes) for `<enclosure length="..." />` on published episodes.
- `audioMimeType`: optional string defaulting to `'audio/mpeg'` (e.g., `'audio/mpeg'`, `'audio/x-m4a'`, `'audio/mp4'`).
- `explicit`: optional boolean defaulting to `false` (emits lowercase `'true'` or `'false'` in `<itunes:explicit>`).
- `episodeType`: optional enum `'full' | 'trailer' | 'bonus'` defaulting to `'full'` (emits `<itunes:episodeType>`).

### 4.2 Seeding the Real Catalog (Spotify + Cloudflare R2)

- Replace the 3 placeholder MDX files (`ep-001-bem-vindo-ao-cloud-casters.mdx`, `ep-002-arquitetura-cloud-native.mdx`, `ep-003-rascunho-observabilidade.mdx`) with the real Cloud Casters episodes matching:
  - **Spotify show**: `https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G` (authoritative titles, episode order, publish dates, descriptions, durations, explicit flags, and per-episode Spotify links).
  - **Cloudflare R2 bucket**: `cloudcasters-episodes` (`cloudcasters/` and `xp/` folders) providing the category assignment, audio file paths, byte sizes (`audioLength`), and MIME types (`audioMimeType`).
- Because no legacy RSS XML exists, generate deterministic, stable `<guid isPermaLink="false">` identifiers and persist them directly in each episode's MDX frontmatter on initial seeding so they never drift afterward.
- Maintain draft filtering (`draft: true` episodes never appear in `/rss.xml`, `/rss/<category>.xml`, `/chapters/<slug>.json`, or public pages; keep unit/E2E coverage for draft exclusion using isolated test fixtures).

---

## 5. Podcast RSS 2.0, Apple, Spotify & Podcasting 2.0 Target Spec (Reconciled)

### 5.1 XML Namespaces & Encoding

- UTF-8 XML (`<?xml version="1.0" encoding="UTF-8"?>`) with strict XML entity escaping, invalid XML 1.0 control-character stripping, and CDATA `]]>` split-escaping.
- Namespaces declared on `<rss version="2.0" ...>`:
  - `xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"`
  - `xmlns:atom="http://www.w3.org/2005/Atom"`
  - `xmlns:content="http://purl.org/rss/1.0/modules/content/"`
  - `xmlns:podcast="https://podcastindex.org/namespace/1.0"`

### 5.2 Channel-Level Elements _(Reconciled)_

- Standard RSS 2.0: `<title>`, `<link>`, `<description>`, `<language>pt-br</language>`, `<copyright>`, `<lastBuildDate>` (RFC 2822 via `toUTCString()`), `<atom:link href="<selfUrl>" rel="self" type="application/rss+xml" />`
- Apple / Spotify (`itunes:*`):
  - `<itunes:author>`, `<itunes:type>episodic</itunes:type>`, `<itunes:explicit>false</itunes:explicit>` (strict lowercase `true` / `false`)
  - **Omit `<itunes:summary>`** _(reconciled: deprecated by Apple Podcasts in favor of `<description>`)_
  - `<itunes:owner><itunes:name>...</itunes:name><itunes:email>...</itunes:email></itunes:owner>`
  - `<itunes:image href="https://cloudcasters.org/images/podcast-cover-rss.png" />` (dedicated `1400×1400` px opaque 3-channel RGB PNG, preserving web `800×800` `podcast-cover.png` LCP weight)
  - `<itunes:category text="Technology" />` _(reconciled: self-closing; `Technology` has **no** subcategories in Apple Podcasts' current taxonomy)_
- Podcasting 2.0 (`podcast:*`):
  - `<podcast:locked owner="<email>">yes</podcast:locked>` (or `no` while actively migrating/verifying; lowercase `yes`/`no` required)
  - `<podcast:guid><uuidv5></podcast:guid>` computed per Podcasting 2.0 spec using built-in Node.js `node:crypto` SHA-1 UUIDv5 with fixed namespace `ead4c236-bf58-58c6-a2c6-a6b28d128cb6` and the feed URL normalized by stripping protocol (`http://` / `https://`) and trailing slashes (`/`) — e.g., `cloudcasters.org/rss.xml`, `cloudcasters.org/rss/cloudcasters.xml`, `cloudcasters.org/rss/xp.xml`

### 5.3 Item-Level Elements (Per Published Episode)

- `<title>`, `<link>` (`https://cloudcasters.org/episodios/<slug>/`), `<guid isPermaLink="false">`, `<pubDate>` (RFC 2822)
- `<description>` (plain-text episode summary)
- `<content:encoded>` (CDATA-wrapped sanitized HTML show notes composed from episode summary, key takeaways, curated resource links, and link back to the episode page on `cloudcasters.org`)
- `<enclosure url="..." length="<bytes>" type="<mime>" />` (unique URL per episode, exact positive integer bytes)
- `<category>` reflecting the episode's podcast group (`cloudcasters`, `xp`, etc.) plus relevant topic tags
- `<itunes:title>`, `<itunes:episode>`, optional `<itunes:season>`, `<itunes:episodeType>`, `<itunes:duration>` (integer seconds preferred, falling back to `MM:SS` / `H:MM:SS`), `<itunes:explicit>` (`true` / `false`), `<itunes:image>` (when overridden)
- `<podcast:chapters url="https://cloudcasters.org/chapters/<slug>.json" type="application/json+chapters" />` whenever `data.chapters.length > 0`, pointing to a static JSON Chapters `1.2.0` document (`{ "version": "1.2.0", "chapters": [{ "startTime": <seconds>, "title": "..." }] }` sorted ascending by `startTime`).
  - **GitHub Pages MIME type note** _(reconciled)_: GitHub Pages does not support custom HTTP response headers or MIME mappings; static `.json` files are served as `Content-Type: application/json` rather than `application/json+chapters`. Keep `type="application/json+chapters"` in the RSS `<podcast:chapters>` attribute and verify empirically in Podcasting 2.0 clients (fallback: host chapter JSON files on R2 with explicit `Content-Type: application/json+chapters` if strict header checking is encountered).

### 5.4 Podcast RSS Artwork Upgrade (`>= 1400×1400` px)

- Audit finding: `public/images/podcast-cover.png` is currently `800×800` px (`file public/images/podcast-cover.png`), which fails Apple Podcasts and Spotify's `1400×1400`–`3000×3000` px square RGB requirement.
- Keep `public/images/podcast-cover.png` at `800×800` (`< 120 KB`) for fast web thumbnails/OG cards and generate a dedicated opaque 3-channel RGB PNG at `public/images/podcast-cover-rss.png` (`1400×1400`, `< 250 KB`, rendered offline from `public/images/podcast-cover.svg` via `sharp` at high density with `.flatten().removeAlpha()`) for `<itunes:image>`.

---

## 6. Light Website UI Support (`cloudcasters` vs `xp` & Future Categories)

Keep visual changes focused, lightweight, and faithful to the existing Ocean-Blue design system and strict-mode DOM contracts:

1. **Category Badge**: Display the episode's category pill/badge (e.g., `Cloud Casters`, `XP`) on `EpisodeCard.astro` and `src/pages/episodios/[slug].astro`.
2. **Category Filter on `/episodios/`**: Add a client-side category filter (e.g., `Todos`, `Cloud Casters`, `XP`, plus any future category present in episodes) alongside existing search/tag filtering on `src/pages/episodios/index.astro`, preserving View Transitions (`astro:page-load` + `dataset.bound` guard).
3. **Per-Category RSS Discovery**:
   - Keep `<link rel="alternate" type="application/rss+xml" ...>` in `SeoHead.astro` pointing to the master feed `https://cloudcasters.org/rss.xml` (preserving `e2e/characterization.spec.ts`'s strict count of 1 alternate RSS link in `<head>`).
   - Expose per-category RSS links (`/rss/cloudcasters.xml`, `/rss/xp.xml`, etc.) visibly in the Episodes archive / RSS section so subscribers can pick either the master feed or a specific category feed.
4. **i18n Parity**: Route all new UI labels (category filter labels, RSS feed labels, badges) through both `src/i18n/pt-br.ts` and `src/i18n/en.ts`.

---

## 7. Publishing & Seeding Tooling (Retiring Legacy External-RSS Sync)

Now that this repository + Cloudflare R2 **produces** the canonical RSS feed rather than consuming an external one:

- **Retire** `.github/workflows/sync-episodes.yml` (the weekly external RSS → PR workflow is obsolete and would risk circular syncing).
- **Replace / pivot** `scripts/import-episodes.ts` (and its tests in `tests/scripts/`) into a **Cloud Casters R2 + Spotify Publishing Toolkit**:
  1. **Catalog Seeder (non-destructive, supports `--dry-run`)**:
     - Lists R2 objects under `cloudcasters/` and `xp/` (via R2 S3 API using local `.env` credentials) and pairs them with Spotify metadata from `GET https://api.spotify.com/v1/shows/3XJYNQuk6nEacOjI3dhN3G/episodes?market=BR&limit=50&offset=...` (OAuth Client Credentials flow; `market=BR` is **required** under Client Credentials or episodes return unavailable; avoid deprecated bulk _Get Several Episodes_ endpoints).
     - **Manifest fallback (`--from-manifest <path>`)** _(reconciled for Spotify's 2025–2026 API changes)_: Because Spotify's Personal tier (formerly Development Mode) now requires an active Spotify Premium account and enforces tighter endpoint restrictions, the seeder must also accept a local JSON/CSV episode manifest so catalog seeding never depends solely on live Spotify API access.
     - Scaffolds missing `.mdx` files in `src/content/episodes/pt-br/` with `category`, `guid`, `audioUrl`, `audioLength`, `audioMimeType`, `pubDate`, `duration`, `summary`, and `platformLinks.spotify` — never overwriting hand-edited show notes.
  2. **Audio Metadata Verifier (for ongoing publishing)**: Given an episode or the full collection, runs HTTP `HEAD` against the public R2 URLs to auto-populate or verify `audioLength`, `audioMimeType`, HTTP 200 availability, and `Accept-Ranges: bytes` before committing new episodes to `main`.

---

## 8. Verification & Quality Gates (For Future Spec & Implementation)

1. **Unit Tests (Vitest)**:
   - Schema validation for `category`, `guid`, `audioLength`, `audioMimeType`, `explicit`, `episodeType`, plus uniqueness checks on `guid` and `audioUrl`.
   - Podcasting 2.0 UUIDv5 `<podcast:guid>` generator verified against the official spec test vector (`https://podnews.net/rss/` → `9b024349-ccf0-5f69-a609-6b82873eab3c`).
   - RSS XML builder tests verifying valid XML structure, entity escaping & CDATA `]]>` safety, RFC 2822 dates, exact `<enclosure>` attributes, `<itunes:*>` (without deprecated `<itunes:summary>` and with self-closing `<itunes:category text="Technology" />`), `<atom:link rel="self">`, `<content:encoded>`, `<podcast:locked>`, `<podcast:guid>`, `<podcast:chapters>`, draft exclusion, newest-first sorting, and per-category filtering (`/rss.xml`, `/rss/cloudcasters.xml`, `/rss/xp.xml`).
   - JSON Chapters (`1.2.0`) serialization tests (ascending `startTime` order in seconds).
   - Publishing CLI script unit tests (mocked R2/Spotify responses, `--from-manifest` mode, idempotency, non-destructive skips).
2. **E2E & Accessibility Tests (Playwright + axe-core)**:
   - Update hardcoded dummy episode routes in `e2e/` (`home.spec.ts`, `characterization.spec.ts`, `a11y.spec.ts`, `episode-detail.spec.ts`, `player-persistence.spec.ts`, `analytics-events.spec.ts`, `episodes-archive.spec.ts`) via a shared catalog helper to reference real catalog episodes (with Playwright route interception serving `e2e/fixtures/silent.mp3` for R2 audio URLs so E2E tests stay 100% offline).
   - Add E2E assertions verifying `/rss.xml`, `/rss/cloudcasters.xml`, `/rss/xp.xml`, and `/chapters/<slug>.json` return HTTP 200 with valid XML/JSON payloads, plus category filter interaction on `/episodios/`.
3. **Full Offline CI Gate**:
   ```bash
   npm run format:check && npm run test:all
   ```
4. **External Directory Validation (Post-Deploy)**:
   - Validate live `https://cloudcasters.org/rss.xml` (and per-category feeds) against Podbase / CastFeedValidator, Apple Podcasts Connect, and Spotify for Creators.

---

## 9. Resolved Configuration Inputs

1. **Public R2 Base URL**: `https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev` (`cloudcasters-episodes` bucket).
2. **Public `<itunes:owner>` / `<podcast:locked>` Email**: `cloud.casters@outlook.com` (author/owner name verified from Spotify JSON-LD: `Fabricio Sanchez e Evilazaro Alves`).
3. **Category Display Copy & Full Episode List**: Sourced from Spotify (`https://open.spotify.com/show/3XJYNQuk6nEacOjI3dhN3G`; main show: `Cloud Casters` — _"Seu podcast sobre cloud computing e transformação digital"_; categories: `'cloudcasters'` → `Cloud Casters`, `'xp'` → `Cloud Casters XP`).

---

## 10. Source-Driven Verification, Reconciliations & Unverified Items

### 10.1 Reconciliations Applied from Official Documentation

1. **Astro 5.18.2 Static File Endpoints vs. `@astrojs/rss`**:
   - _Finding_: Astro 5.18.2 natively supports static file endpoints (`src/pages/rss.xml.ts`, `src/pages/rss/[category].xml.ts`, `src/pages/chapters/[slug].json.ts`) via `APIRoute` and `GetStaticPaths` (verified in `node_modules/astro/dist/types/public/common.d.ts` and Astro's Endpoints guide). `@astrojs/rss` is not installed in `package.json` and pushes podcast-essential tags (`<guid isPermaLink="false">`, `<itunes:*>`, `<podcast:*>`, `<atom:link rel="self">`) into raw `customData` XML strings.
   - _Reconciliation_: Generate feeds via native Astro 5 `APIRoute` endpoints backed by a dedicated, unit-tested pure TypeScript XML builder in `src/lib/rss.ts` (zero new runtime dependencies, strict control over XML escaping, CDATA sanitization, and duplicate-tag prevention).
   - _Sources_:
     - https://docs.astro.build/en/guides/endpoints/#static-file-endpoints
     - https://docs.astro.build/en/reference/routing-reference/#getstaticpaths
     - https://docs.astro.build/en/recipes/rss/
2. **Apple Podcasts RSS Specification (`<itunes:summary>` Deprecation, `Technology` Category, `<itunes:explicit>`, Unique `<enclosure>`/`<guid>`)**:
   - _Finding_: Apple Podcasts requires RSS 2.0 UTF-8 XML with `xmlns:itunes` and `xmlns:content`, HTTP `HEAD` and byte-range requests on media hosts, RFC 2822 `<pubDate>`, unique immutable `<guid>`, unique `<enclosure url length type>` per item (duplicate enclosure URLs are ignored), and lowercase boolean `true`/`false` for `<itunes:explicit>`. `<itunes:summary>` is deprecated in favor of `<description>`, and the top-level `Technology` category has **no** subcategories in Apple's current directory taxonomy.
   - _Reconciliation_: Removed `<itunes:summary>` from target channel/item tags, pinned `<itunes:category text="Technology" />` as self-closing with no invalid subcategory, enforced lowercase boolean `<itunes:explicit>`, and added unit checks for unique `guid` and `audioUrl`.
   - _Sources_:
     - https://podcasters.apple.com/support/823-podcast-requirements
     - https://podcasters.apple.com/support/1691-apple-podcasts-categories
     - https://podcasters.apple.com/support/827-create-a-podcast
3. **Podcasting 2.0 Namespace (`<podcast:guid>` UUIDv5 Normalization, `<podcast:locked>`, JSON Chapters `1.2.0`)**:
   - _Finding_: Namespace URI is `https://podcastindex.org/namespace/1.0`. `<podcast:guid>` is a UUIDv5 computed with fixed namespace UUID `ead4c236-bf58-58c6-a2c6-a6b28d128cb6` over the feed URL stripped of protocol (`http://`/`https://`) and trailing slashes (`/`), with official test vector `https://podnews.net/rss/` → `9b024349-ccf0-5f69-a609-6b82873eab3c`. `<podcast:locked owner="...">` accepts `yes` or `no`. JSON Chapters `1.2.0` uses `{ "version": "1.2.0", "chapters": [{ "startTime": <number>, "title": "<string>", ... }] }` in ascending `startTime` order, linked with `type="application/json+chapters"`.
   - _Reconciliation_: Compute `<podcast:guid>` using Node.js 22's built-in `node:crypto` (zero external UUID library) verified against the official spec test vector; emit static JSON Chapters `1.2.0` endpoints for episodes with chapters.
   - _Sources_:
     - https://github.com/Podcastindex-org/podcast-namespace/blob/main/docs/1.0.md
     - https://github.com/Podcastindex-org/podcast-namespace/blob/main/chapters/jsonChapters.md
4. **GitHub Pages `CNAME` with `actions/deploy-pages@v4` & Static MIME Types**:
   - _Finding_: GitHub Pages documentation states that custom GitHub Actions workflows using `actions/deploy-pages` ignore standalone repository `CNAME` files (custom domain must be configured in **Settings → Pages → Custom domain**), and GitHub Pages serves static files with fixed `mime-db` MIME types with no custom header overrides (`.xml` → XML, `.json` → `application/json`, never `application/json+chapters`).
   - _Reconciliation_: Added Settings-based custom domain verification to Section 2.1, noted that `Response` headers set in Astro static endpoints only apply in `dev`/`preview`, and documented the `application/json` vs. `application/json+chapters` static-hosting behavior (with R2 object hosting as a fallback if any client enforces strict HTTP `Content-Type`).
   - _Sources_:
     - https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
     - https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages#static-site-generators
5. **Cloudflare R2 `r2.dev` Rate Limits, No Caching & Single Byte-Range Support**:
   - _Finding_: Cloudflare R2 docs explicitly mark `r2.dev` as non-production with variable rate/bandwidth throttling (`429 Too Many Requests`) and no Cloudflare Cache/WAF, while recommending Custom Domains for production. R2 natively supports single HTTP `Range` requests (`206 Partial Content`, `416` on unsatisfiable range) and S3-compatible operations via `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
   - _Reconciliation_: Kept `pub-*.r2.dev` as the user's chosen initial launch path, centralized `SITE.mediaBaseUrl` for seamless future upgrade to a Custom Domain, and explicitly documented the `r2.dev` throttling/no-cache trade-off.
   - _Sources_:
     - https://developers.cloudflare.com/r2/buckets/public-buckets/
     - https://developers.cloudflare.com/r2/api/s3/api/
6. **Spotify Web API `GET /v1/shows/{id}/episodes` & 2025–2026 Personal Tier Restrictions**:
   - _Finding_: `GET /v1/shows/{id}/episodes` supports OAuth Client Credentials (`POST https://accounts.spotify.com/api/token`), requires the `market` query parameter (e.g., `market=BR`) under Client Credentials, and paginates up to `limit=50`. Under Spotify's 2025–2026 platform updates, Development Mode was renamed the **Personal tier**, requires an active **Spotify Premium** account for the app owner, and deprecated/removed bulk endpoints such as _Get Several Episodes_.
   - _Reconciliation_: Scoped the seeder CLI strictly to paginated `GET /v1/shows/{id}/episodes?market=BR&limit=50` (never bulk episode endpoints) AND added a `--from-manifest` local JSON/CSV fallback so seeding is resilient to Spotify Personal-tier API restrictions.
   - _Sources_:
     - https://developer.spotify.com/documentation/web-api/reference/get-a-shows-episodes
     - https://developer.spotify.com/documentation/web-api/tutorials/client-credentials-flow
     - https://developer.spotify.com/blog

### 10.2 Explicitly Flagged Unverified Items

- **UNVERIFIED — Spotify's primary Podcast Delivery Specification PDF (`creators.spotify.com` / `podcasters.spotify.com`)**:
  - Direct text from Spotify's official Podcast Delivery Specification document could not be retrieved directly via web search (artwork `1400×1400`–`3000×3000` square RGB, MP3 96–320 kbps / AAC-LC, `<itunes:owner>`, and URL cache-busting details came via secondary podcast-host documentation). Verify directly inside **Spotify for Creators** when submitting `https://cloudcasters.org/rss.xml`.
- **UNVERIFIED — Apple Podcasts Connect primary artwork spec page (`podcasters.apple.com/support/896-artwork-requirements`)**:
  - While core RSS tags, HTTP `HEAD`/byte-range, RFC 2822 dates, and unique `<guid>`/`<enclosure>` rules were verified on `podcasters.apple.com`, the exact pixel-size/alpha-channel/file-size constraints for `1400×1400`–`3000×3000` opaque RGB artwork came from secondary summaries rather than the direct `896-artwork-requirements` page text. Verify in Apple Podcasts Connect before submission.
- **UNVERIFIED — Live `GET /v1/shows/3XJYNQuk6nEacOjI3dhN3G/episodes?market=BR` under Spotify's 2026 Personal tier**:
  - Spotify's February 2026 API changes narrowed lower-tier catalog access and mandate a Spotify Premium developer account. Empirical confirmation with live credentials is required before relying on automated Spotify API ingestion; `--from-manifest` fallback is included in the intent to de-risk this.
- **UNVERIFIED — Podcasting 2.0 client tolerance for GitHub Pages `Content-Type: application/json` on JSON Chapters**:
  - The `jsonChapters.md` spec calls for HTTP `Content-Type: application/json+chapters`, whereas GitHub Pages serves static `.json` files as `application/json`. Empirically verify chapter loading in Podcasting 2.0 clients (e.g., Pocket Casts, AntennaPod, Podcast Addict) after deploy; if any target client rejects `application/json`, serve chapter JSON files from Cloudflare R2 with explicit `Content-Type: application/json+chapters` object metadata.
