import { createHash, createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { parse as parseYaml } from 'yaml';
import {
  episodeSchema,
  isValidCategorySlug,
  parseDurationToSeconds,
  type AudioMimeType,
  type EpisodeFrontmatter,
  type EpisodeType,
} from '../src/content/schema';
import { SITE } from '../src/data/site';
import {
  DEFAULT_HEAD_CONCURRENCY,
  DEFAULT_HEAD_TIMEOUT_MS,
  inferAudioMimeTypeFromFilename,
  mapWithConcurrency,
  probeAudioHead,
  type AudioHeadProbeResult,
} from './audio-head';

const MAX_PAGINATION_PAGES = 100;
const DEFAULT_SPOTIFY_SHOW_ID = '3XJYNQuk6nEacOjI3dhN3G';
const DEFAULT_SPOTIFY_MARKET = 'BR';
const DEFAULT_R2_BUCKET = 'cloudcasters-episodes';

export interface R2ObjectRecord {
  key: string;
  size: number;
}

export interface SpotifyEpisodeRecord {
  id: string;
  name: string;
  description: string;
  duration_ms: number;
  release_date: string;
  explicit?: boolean;
  external_urls?: { spotify?: string };
}

export interface SeedManifestEntry {
  title: string;
  pubDate: string;
  duration?: string;
  durationMs?: number;
  summary: string;
  spotifyUrl?: string;
  category: string;
  r2Key?: string;
  audioUrl?: string;
  audioLength?: number;
  audioMimeType?: AudioMimeType;
  episodeNumber?: number;
  season?: number;
  guid?: string;
  youtubeId?: string;
  tags?: string[];
  explicit?: boolean;
  episodeType?: EpisodeType;
  coverImage?: string;
  draft?: boolean;
}

export interface SeedEpisodesOptions {
  entries: readonly SeedManifestEntry[];
  outputDir: string;
  mediaBaseUrl?: string;
  dryRun?: boolean;
  headResolver?: (url: string) => Promise<AudioHeadProbeResult>;
}

export interface SeedEpisodesResult {
  created: string[];
  skipped: string[];
  warnings: string[];
}

export function parseR2Key(
  key: string,
  size: number,
): { category: string; filename: string; audioMimeType: AudioMimeType } | null {
  if (!key || key.endsWith('/') || !Number.isFinite(size) || size <= 0) {
    return null;
  }
  const parts = key.split('/').filter(Boolean);
  if (parts.length !== 2) {
    return null;
  }
  const [category, filename] = parts as [string, string];
  if (!isValidCategorySlug(category) || filename.startsWith('.')) {
    return null;
  }
  const audioMimeType = inferAudioMimeTypeFromFilename(filename);
  if (!audioMimeType) {
    return null;
  }
  return { category, filename, audioMimeType };
}

export function buildPublicR2Url(mediaBaseUrl: string, r2Key: string): string {
  const base = mediaBaseUrl.trim().replace(/\/+$/, '');
  const encodedPath = r2Key
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${base}/${encodedPath}`;
}

export function deriveImmutableGuid(r2KeyOrFallback: string): string {
  return `cloudcasters:${r2KeyOrFallback.trim().replace(/^\/+/, '')}`;
}

export function normalizeMatchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function formatDurationMs(ms: number): { duration: string; durationSeconds: number } {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const duration =
    hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  return { duration, durationSeconds: total };
}

export function slugifyEpisode(category: string, episodeNumber: number, title: string): string {
  const prefix = `${category}-ep-${String(episodeNumber).padStart(3, '0')}`;
  const body = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return body ? `${prefix}-${body}` : prefix;
}

export function matchSpotifyAndR2(
  spotifyEpisodes: readonly SpotifyEpisodeRecord[],
  r2Objects: readonly R2ObjectRecord[],
): {
  entries: SeedManifestEntry[];
  unmatchedSpotify: string[];
  unmatchedR2: string[];
} {
  const parsedR2 = r2Objects
    .map((obj) => {
      const parsed = parseR2Key(obj.key, obj.size);
      if (!parsed) {
        return null;
      }
      return {
        ...obj,
        ...parsed,
        matchKey: normalizeMatchKey(parsed.filename),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const usedR2Keys = new Set<string>();
  const entries: SeedManifestEntry[] = [];
  const unmatchedSpotify: string[] = [];

  for (const sp of spotifyEpisodes) {
    const spKey = normalizeMatchKey(sp.name);
    const match = parsedR2.find(
      (r2) =>
        !usedR2Keys.has(r2.key) &&
        (r2.matchKey === spKey || r2.matchKey.includes(spKey) || spKey.includes(r2.matchKey)),
    );

    if (!match) {
      unmatchedSpotify.push(sp.name);
      continue;
    }

    usedR2Keys.add(match.key);
    entries.push({
      title: sp.name.trim(),
      pubDate: sp.release_date,
      durationMs: sp.duration_ms,
      summary: sp.description.trim() || sp.name.trim(),
      spotifyUrl: sp.external_urls?.spotify ?? `https://open.spotify.com/episode/${sp.id}`,
      category: match.category,
      r2Key: match.key,
      audioLength: match.size,
      audioMimeType: match.audioMimeType,
      explicit: Boolean(sp.explicit),
    });
  }

  const unmatchedR2 = parsedR2.filter((r2) => !usedR2Keys.has(r2.key)).map((r2) => r2.key);
  return { entries, unmatchedSpotify, unmatchedR2 };
}

function collapseSingleLineSummary(raw: string): string {
  return raw.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
}

function escapeMdxBodyText(raw: string): string {
  return raw
    .trim()
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}');
}

function renderMdxDocument(frontmatter: EpisodeFrontmatter, fullBodyText: string): string {
  const lines: string[] = ['---'];
  lines.push(`title: ${JSON.stringify(frontmatter.title)}`);
  lines.push(`episodeNumber: ${frontmatter.episodeNumber}`);
  if (frontmatter.season !== undefined) {
    lines.push(`season: ${frontmatter.season}`);
  }
  lines.push(`pubDate: ${frontmatter.pubDate.toISOString().slice(0, 10)}`);
  lines.push(`duration: ${JSON.stringify(frontmatter.duration)}`);
  if (frontmatter.durationSeconds !== undefined) {
    lines.push(`durationSeconds: ${frontmatter.durationSeconds}`);
  }
  lines.push(`summary: ${JSON.stringify(frontmatter.summary)}`);
  lines.push(`coverImage: ${JSON.stringify(frontmatter.coverImage)}`);
  lines.push(`audioUrl: ${JSON.stringify(frontmatter.audioUrl)}`);
  if (frontmatter.audioLength !== undefined) {
    lines.push(`audioLength: ${frontmatter.audioLength}`);
  }
  lines.push(`audioMimeType: ${JSON.stringify(frontmatter.audioMimeType)}`);
  lines.push(`category: ${JSON.stringify(frontmatter.category)}`);
  lines.push(`guid: ${JSON.stringify(frontmatter.guid)}`);
  lines.push(`explicit: ${frontmatter.explicit ? 'true' : 'false'}`);
  lines.push(`episodeType: ${JSON.stringify(frontmatter.episodeType)}`);

  if (frontmatter.youtubeId) {
    lines.push(`youtubeId: ${JSON.stringify(frontmatter.youtubeId)}`);
  }

  if (frontmatter.tags.length > 0) {
    lines.push('tags:');
    for (const tag of frontmatter.tags) {
      lines.push(`  - ${JSON.stringify(tag)}`);
    }
  } else {
    lines.push('tags: []');
  }

  if (frontmatter.platformLinks && Object.keys(frontmatter.platformLinks).length > 0) {
    lines.push('platformLinks:');
    for (const [key, value] of Object.entries(frontmatter.platformLinks)) {
      if (value) {
        lines.push(`  ${key}: ${JSON.stringify(value)}`);
      }
    }
  }

  lines.push(`locale: ${JSON.stringify(frontmatter.locale)}`);
  lines.push(`draft: ${frontmatter.draft ? 'true' : 'false'}`);
  lines.push('---');
  lines.push('');
  lines.push('## Sobre o episódio');
  lines.push('');
  lines.push(escapeMdxBodyText(fullBodyText));
  lines.push('');
  return lines.join('\n');
}

function scanExistingEpisodes(outputDir: string): {
  slugs: Set<string>;
  guids: Set<string>;
  audioUrls: Set<string>;
} {
  const slugs = new Set<string>();
  const guids = new Set<string>();
  const audioUrls = new Set<string>();

  if (!existsSync(outputDir)) {
    return { slugs, guids, audioUrls };
  }

  for (const filename of readdirSync(outputDir)) {
    if (!filename.endsWith('.mdx') && !filename.endsWith('.md')) {
      continue;
    }
    slugs.add(filename.replace(/\.(mdx|md)$/, ''));
    const raw = readFileSync(join(outputDir, filename), 'utf8');
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!fmMatch?.[1]) {
      continue;
    }
    try {
      const parsed = parseYaml(fmMatch[1]) as Record<string, unknown> | null;
      if (typeof parsed?.guid === 'string' && parsed.guid.trim()) {
        guids.add(parsed.guid.trim());
      }
      if (typeof parsed?.audioUrl === 'string' && parsed.audioUrl.trim()) {
        audioUrls.add(parsed.audioUrl.trim());
      }
    } catch {
      // Ignore unparseable legacy files during scan
    }
  }

  return { slugs, guids, audioUrls };
}

export async function seedEpisodes(options: SeedEpisodesOptions): Promise<SeedEpisodesResult> {
  const mediaBaseUrl = options.mediaBaseUrl ?? SITE.mediaBaseUrl;
  const existing = scanExistingEpisodes(options.outputDir);
  const warnings: string[] = [];

  // Assign deterministic chronological per-category episodeNumbers when omitted
  const sortedChronological = options.entries
    .map((entry, originalIndex) => ({
      entry,
      originalIndex,
      pubTime: new Date(entry.pubDate).getTime(),
      sortKey: entry.r2Key ?? entry.audioUrl ?? entry.title,
    }))
    .sort((a, b) => a.pubTime - b.pubTime || a.sortKey.localeCompare(b.sortKey));

  const perCategoryCounter = new Map<string, number>();
  const assignedNumbers = new Map<number, number>();
  for (const item of sortedChronological) {
    const cat = item.entry.category.trim();
    const nextNum = (perCategoryCounter.get(cat) ?? 0) + 1;
    const chosen = item.entry.episodeNumber ?? nextNum;
    perCategoryCounter.set(cat, Math.max(nextNum, chosen));
    assignedNumbers.set(item.originalIndex, chosen);
  }

  const headResolver =
    options.headResolver ?? ((url: string) => probeAudioHead(url, { timeoutMs: 15_000 }));

  // Resolve omitted audioLength via unauthenticated HTTP HEAD (Option b)
  const resolvedMetadata = await mapWithConcurrency(
    options.entries,
    DEFAULT_HEAD_CONCURRENCY,
    async (entry) => {
      const audioUrl = entry.audioUrl?.trim()
        ? entry.audioUrl.trim()
        : entry.r2Key
          ? buildPublicR2Url(mediaBaseUrl, entry.r2Key)
          : '';
      const isDraft = Boolean(entry.draft);
      if (isDraft || (typeof entry.audioLength === 'number' && entry.audioLength > 0)) {
        return {
          audioUrl,
          audioLength: entry.audioLength,
          audioMimeType:
            entry.audioMimeType ?? inferAudioMimeTypeFromFilename(audioUrl) ?? 'audio/mpeg',
        };
      }

      const probe = await headResolver(audioUrl);
      if (!probe.ok || !probe.audioLength) {
        throw new Error(
          `Failed to resolve audioLength via HTTP HEAD for "${entry.title}" (${audioUrl}): ${probe.error ?? `HTTP ${probe.status}`}`,
        );
      }
      if (probe.warning) {
        warnings.push(probe.warning);
      }
      return {
        audioUrl,
        audioLength: probe.audioLength,
        audioMimeType:
          entry.audioMimeType ??
          probe.audioMimeType ??
          inferAudioMimeTypeFromFilename(audioUrl) ??
          'audio/mpeg',
      };
    },
  );

  const created: string[] = [];
  const skipped: string[] = [];
  const plannedWrites: Array<{ path: string; slug: string; content: string }> = [];

  options.entries.forEach((entry, idx) => {
    const meta = resolvedMetadata[idx]!;
    const episodeNumber = assignedNumbers.get(idx) ?? 1;
    const category = entry.category.trim();
    if (!isValidCategorySlug(category)) {
      throw new Error(`Invalid episode category slug: "${entry.category}"`);
    }
    const guid = entry.guid?.trim() || deriveImmutableGuid(entry.r2Key ?? meta.audioUrl);
    const slug = slugifyEpisode(category, episodeNumber, entry.title);

    if (
      existing.slugs.has(slug) ||
      existing.guids.has(guid) ||
      existing.audioUrls.has(meta.audioUrl)
    ) {
      skipped.push(slug);
      return;
    }

    const durationInfo =
      typeof entry.durationMs === 'number' && entry.durationMs > 0
        ? formatDurationMs(entry.durationMs)
        : {
            duration: entry.duration?.trim() || '00:00',
            durationSeconds: parseDurationToSeconds(entry.duration?.trim() || '00:00'),
          };

    const singleLineSummary = collapseSingleLineSummary(entry.summary || entry.title);

    const validated = episodeSchema.parse({
      title: entry.title.trim(),
      episodeNumber,
      ...(entry.season !== undefined ? { season: entry.season } : {}),
      pubDate: new Date(entry.pubDate),
      duration: durationInfo.duration,
      durationSeconds: durationInfo.durationSeconds,
      summary: singleLineSummary,
      coverImage: entry.coverImage?.trim() || SITE.defaultCoverImage,
      audioUrl: meta.audioUrl,
      ...(meta.audioLength !== undefined ? { audioLength: meta.audioLength } : {}),
      audioMimeType: meta.audioMimeType,
      category: entry.category.trim(),
      guid,
      explicit: Boolean(entry.explicit),
      episodeType: entry.episodeType ?? 'full',
      ...(entry.youtubeId ? { youtubeId: entry.youtubeId } : {}),
      tags: entry.tags ?? [],
      ...(entry.spotifyUrl ? { platformLinks: { spotify: entry.spotifyUrl } } : {}),
      resources: [],
      locale: 'pt-br',
      draft: Boolean(entry.draft),
    });

    existing.slugs.add(slug);
    existing.guids.add(guid);
    existing.audioUrls.add(meta.audioUrl);

    plannedWrites.push({
      path: join(options.outputDir, `${slug}.mdx`),
      slug,
      content: renderMdxDocument(validated, entry.summary || entry.title),
    });
    created.push(slug);
  });

  if (!options.dryRun && plannedWrites.length > 0) {
    mkdirSync(options.outputDir, { recursive: true });
    for (const file of plannedWrites) {
      writeFileSync(file.path, file.content, 'utf8');
    }
  }

  return { created, skipped, warnings };
}

function sha256Hex(data: string): string {
  return createHash('sha256').update(data, 'utf8').digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

export async function listR2ObjectsViaS3(options: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  fetchImpl?: typeof fetch;
}): Promise<R2ObjectRecord[]> {
  if (!/^[a-z0-9-]{8,64}$/i.test(options.accountId.trim())) {
    throw new Error('Invalid R2_ACCOUNT_ID format');
  }
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(options.bucket.trim())) {
    throw new Error('Invalid R2_BUCKET format');
  }
  if (!options.accessKeyId.trim() || !options.secretAccessKey.trim()) {
    throw new Error('Missing R2 S3 credentials (R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY)');
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const host = `${options.accountId.trim()}.r2.cloudflarestorage.com`;
  const xmlParser = new XMLParser({ ignoreAttributes: true, trimValues: true });
  const objects: R2ObjectRecord[] = [];
  let continuationToken: string | undefined;

  for (let page = 0; page < MAX_PAGINATION_PAGES; page += 1) {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const queryParams: Array<[string, string]> = [['list-type', '2']];
    if (continuationToken) {
      queryParams.push(['continuation-token', continuationToken]);
    }
    queryParams.sort(([a], [b]) => a.localeCompare(b));
    const canonicalQuery = queryParams
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    const canonicalUri = `/${encodeURIComponent(options.bucket)}`;
    const payloadHash = sha256Hex('');
    const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = [
      'GET',
      canonicalUri,
      canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');
    const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');
    const kDate = hmacSha256(`AWS4${options.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, 'auto');
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');
    const authorization = `AWS4-HMAC-SHA256 Credential=${options.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const resp = await fetchImpl(`https://${host}${canonicalUri}?${canonicalQuery}`, {
      method: 'GET',
      signal: AbortSignal.timeout(DEFAULT_HEAD_TIMEOUT_MS),
      headers: {
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
        Authorization: authorization,
      },
    });
    if (!resp.ok) {
      throw new Error(`Cloudflare R2 ListObjectsV2 failed with HTTP ${resp.status}`);
    }
    const parsed = xmlParser.parse(await resp.text()) as {
      ListBucketResult?: {
        Contents?: Array<{ Key?: string; Size?: number }> | { Key?: string; Size?: number };
        IsTruncated?: boolean | string;
        NextContinuationToken?: string;
      };
    };
    const contents = parsed.ListBucketResult?.Contents;
    const list = Array.isArray(contents) ? contents : contents ? [contents] : [];
    for (const item of list) {
      if (typeof item.Key === 'string' && typeof item.Size === 'number') {
        objects.push({ key: item.Key, size: item.Size });
      }
    }
    const truncated =
      parsed.ListBucketResult?.IsTruncated === true ||
      parsed.ListBucketResult?.IsTruncated === 'true';
    continuationToken = parsed.ListBucketResult?.NextContinuationToken;
    if (!truncated || !continuationToken) {
      break;
    }
  }

  return objects;
}

export async function fetchSpotifyShowEpisodes(options: {
  clientId: string;
  clientSecret: string;
  showId: string;
  market: string;
  fetchImpl?: typeof fetch;
}): Promise<SpotifyEpisodeRecord[]> {
  if (!options.clientId.trim() || !options.clientSecret.trim()) {
    throw new Error('Missing Spotify credentials (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET)');
  }
  if (!/^[A-Za-z0-9]{10,40}$/.test(options.showId.trim())) {
    throw new Error('Invalid SPOTIFY_SHOW_ID format');
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const auth = Buffer.from(`${options.clientId}:${options.clientSecret}`).toString('base64');
  const tokenResp = await fetchImpl('https://accounts.spotify.com/api/token', {
    method: 'POST',
    signal: AbortSignal.timeout(DEFAULT_HEAD_TIMEOUT_MS),
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenResp.ok) {
    throw new Error(
      `Spotify OAuth failed (HTTP ${tokenResp.status}). Use --from-manifest <path.json> or --spotify-manifest <path.json> instead.`,
    );
  }
  const tokenJson = (await tokenResp.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error('Spotify OAuth response missing access_token.');
  }

  const all: SpotifyEpisodeRecord[] = [];
  for (let page = 0; page < MAX_PAGINATION_PAGES; page += 1) {
    const offset = page * 50;
    const url = `https://api.spotify.com/v1/shows/${encodeURIComponent(options.showId)}/episodes?market=${encodeURIComponent(options.market)}&limit=50&offset=${offset}`;
    const resp = await fetchImpl(url, {
      signal: AbortSignal.timeout(DEFAULT_HEAD_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!resp.ok) {
      throw new Error(
        `Spotify Web API returned HTTP ${resp.status}. Under Spotify's Personal tier, use --from-manifest <path.json> or --spotify-manifest <path.json>.`,
      );
    }
    const payload = (await resp.json()) as {
      items?: SpotifyEpisodeRecord[];
      next?: string | null;
    };
    if (Array.isArray(payload.items)) {
      all.push(...payload.items);
    }
    if (!payload.next) {
      break;
    }
  }
  return all;
}

function getArgValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

async function runCli(): Promise<void> {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const fromManifest = getArgValue(args, '--from-manifest');
  const spotifyManifest = getArgValue(args, '--spotify-manifest');
  const r2Manifest = getArgValue(args, '--r2-manifest');
  const outputDir = resolve(process.cwd(), 'src/content/episodes/pt-br');
  const mediaBaseUrl = process.env.R2_PUBLIC_BASE_URL?.trim() || SITE.mediaBaseUrl;

  let entries: SeedManifestEntry[];

  if (fromManifest) {
    entries = JSON.parse(readFileSync(resolve(fromManifest), 'utf8')) as SeedManifestEntry[];
  } else {
    const spotifyEpisodes: SpotifyEpisodeRecord[] = spotifyManifest
      ? (JSON.parse(readFileSync(resolve(spotifyManifest), 'utf8')) as SpotifyEpisodeRecord[])
      : await fetchSpotifyShowEpisodes({
          clientId: process.env.SPOTIFY_CLIENT_ID ?? '',
          clientSecret: process.env.SPOTIFY_CLIENT_SECRET ?? '',
          showId: process.env.SPOTIFY_SHOW_ID || DEFAULT_SPOTIFY_SHOW_ID,
          market: process.env.SPOTIFY_MARKET || DEFAULT_SPOTIFY_MARKET,
        });

    const r2Objects: R2ObjectRecord[] = r2Manifest
      ? (JSON.parse(readFileSync(resolve(r2Manifest), 'utf8')) as R2ObjectRecord[])
      : await listR2ObjectsViaS3({
          accountId: process.env.R2_ACCOUNT_ID ?? '',
          accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
          bucket: process.env.R2_BUCKET || DEFAULT_R2_BUCKET,
        });

    const matched = matchSpotifyAndR2(spotifyEpisodes, r2Objects);
    if (matched.unmatchedSpotify.length > 0) {
      console.error(`Unmatched Spotify episodes (${matched.unmatchedSpotify.length}):`);
      matched.unmatchedSpotify.forEach((name) => console.error(`  - ${name}`));
    }
    if (matched.unmatchedR2.length > 0) {
      console.error(`Unmatched R2 audio files (${matched.unmatchedR2.length}):`);
      matched.unmatchedR2.forEach((key) => console.error(`  - ${key}`));
    }
    entries = matched.entries;
  }

  const result = await seedEpisodes({ entries, outputDir, mediaBaseUrl, dryRun });
  for (const warning of result.warnings) {
    console.warn(`[warn] ${warning}`);
  }
  console.log(
    `${dryRun ? '[dry-run] ' : ''}Created: ${result.created.length}, Skipped: ${result.skipped.length}`,
  );
}

const isDirectRun =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runCli().catch((err) => {
    console.error('[seed-episodes] Error:', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
