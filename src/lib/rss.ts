import { createHash } from 'node:crypto';
import {
  MAX_AUDIO_LENGTH_BYTES,
  parseDurationToSeconds,
  type EpisodeChapter,
  type EpisodeFrontmatter,
  type EpisodeType,
} from '../content/schema';
import { getPodcastCategoryMeta, SITE } from '../data/site';
import { DEFAULT_LOCALE, LOCALE_BCP47, type Locale } from '../i18n/config';
import { getEpisodePath, getPagePath, t } from '../i18n/utils';
import { resolveAbsoluteUrl } from './seo';

// Podcasting 2.0 fixed UUIDv5 namespace for <podcast:guid>
// Source: https://github.com/Podcastindex-org/podcast-namespace/blob/main/docs/1.0.md
const PODCAST_GUID_NAMESPACE_UUID = 'ead4c236-bf58-58c6-a2c6-a6b28d128cb6';
const DEFAULT_FALLBACK_COPYRIGHT_YEAR = 2026;
const MAX_RSS_DESCRIPTION_CHARS = 4000;

export interface RssResourceInput {
  title: string;
  url: string;
  description?: string;
}

export interface RssEpisodeInput {
  slug: string;
  title: string;
  episodeNumber: number;
  season?: number;
  pubDate: Date;
  duration: string;
  durationSeconds?: number;
  summary: string;
  coverImage: string;
  audioUrl: string;
  audioLength?: number;
  audioMimeType?: string;
  category: string;
  guid: string;
  explicit?: boolean;
  episodeType?: EpisodeType;
  tags?: string[];
  takeaways?: string[];
  chapters?: EpisodeChapter[];
  resources?: RssResourceInput[];
  draft?: boolean;
}

export interface MasterRssBuildOptions {
  locale?: Locale;
  episodes: readonly RssEpisodeInput[];
  siteUrl?: string;
}

export interface CategoryRssBuildOptions {
  locale?: Locale;
  category: string;
  episodes: readonly RssEpisodeInput[];
  siteUrl?: string;
}

export interface PodcastJsonChapter {
  startTime: number;
  title: string;
}

export interface PodcastJsonChaptersDocument {
  version: '1.2.0';
  chapters: PodcastJsonChapter[];
}

export function toRssEpisodeInput(slug: string, data: EpisodeFrontmatter): RssEpisodeInput {
  return {
    slug,
    title: data.title,
    episodeNumber: data.episodeNumber,
    season: data.season,
    pubDate: data.pubDate,
    duration: data.duration,
    durationSeconds: data.durationSeconds,
    summary: data.summary,
    coverImage: data.coverImage,
    audioUrl: data.audioUrl,
    audioLength: data.audioLength,
    audioMimeType: data.audioMimeType,
    category: data.category,
    guid: data.guid,
    explicit: data.explicit,
    episodeType: data.episodeType,
    tags: data.tags,
    takeaways: data.takeaways,
    chapters: data.chapters,
    resources: data.resources,
    draft: data.draft,
  };
}

export function compareEpisodesNewestFirst(
  a: Pick<RssEpisodeInput, 'pubDate' | 'episodeNumber' | 'slug'>,
  b: Pick<RssEpisodeInput, 'pubDate' | 'episodeNumber' | 'slug'>,
): number {
  return (
    b.pubDate.getTime() - a.pubDate.getTime() ||
    b.episodeNumber - a.episodeNumber ||
    a.slug.localeCompare(b.slug)
  );
}

/**
 * Strips XML 1.0 illegal control characters, U+FFFE/U+FFFF noncharacters,
 * and lone UTF-16 surrogates using char-code inspection (ESLint no-control-regex safe).
 */
export function stripIllegalXmlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);

    // Valid high + low surrogate pair
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 < input.length) {
        const next = input.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          out += input[i] + input[i + 1];
          i += 1;
        }
      }
      continue;
    }

    // Lone low surrogate
    if (code >= 0xdc00 && code <= 0xdfff) {
      continue;
    }

    // XML 1.0 illegal control chars & noncharacters
    if (
      (code >= 0x0000 && code <= 0x0008) ||
      code === 0x000b ||
      code === 0x000c ||
      (code >= 0x000e && code <= 0x001f) ||
      code === 0xfffe ||
      code === 0xffff
    ) {
      continue;
    }

    out += input[i];
  }
  return out;
}

export function truncateUnicode(
  input: string,
  maxCodePoints: number = MAX_RSS_DESCRIPTION_CHARS,
): string {
  const cleaned = stripIllegalXmlChars(input).trim();
  const points = Array.from(cleaned);
  if (points.length <= maxCodePoints) {
    return cleaned;
  }
  return `${points.slice(0, Math.max(0, maxCodePoints - 1)).join('')}…`;
}

export function escapeXml(input: string): string {
  return stripIllegalXmlChars(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(input: string): string {
  return stripIllegalXmlChars(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function wrapCdata(html: string): string {
  const safe = stripIllegalXmlChars(html).replace(/\]\]>/g, ']]]]><![CDATA[>');
  return `<![CDATA[${safe}]]>`;
}

function uuidToBytes(uuid: string): Uint8Array {
  const hex = uuid.replace(/-/g, '');
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Computes a Podcasting 2.0 <podcast:guid> UUIDv5 from a feed URL.
 * Normalization strips scheme (http:// or https://) and trailing slashes.
 * Source: https://github.com/Podcastindex-org/podcast-namespace/blob/main/docs/1.0.md
 */
export function computePodcastGuid(feedUrl: string): string {
  const normalized = feedUrl
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const namespaceBytes = uuidToBytes(PODCAST_GUID_NAMESPACE_UUID);
  const nameBytes = Buffer.from(normalized, 'utf8');
  const hash = createHash('sha1').update(namespaceBytes).update(nameBytes).digest();

  const uuidBytes = new Uint8Array(hash.subarray(0, 16));
  // RFC 4122 / RFC 9562 version 5 (SHA-1) & variant 10xx
  uuidBytes[6] = (uuidBytes[6] & 0x0f) | 0x50;
  uuidBytes[8] = (uuidBytes[8] & 0x3f) | 0x80;
  return bytesToUuid(uuidBytes);
}

function normalizeSiteBaseUrl(siteUrl?: string): string {
  const candidate = (siteUrl ?? SITE.siteUrl).trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`Invalid siteUrl for RSS generation: "${candidate}"`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`RSS siteUrl must use https:// protocol: "${candidate}"`);
  }
  return candidate;
}

function isSafeHttpOrHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function resolveOptionalItemImageUrl(
  coverImage: string,
  normalizedSiteUrl: string,
  resolvedChannelCovers: Set<string>,
): string | null {
  const trimmed = coverImage.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  const resolved = resolveAbsoluteUrl(trimmed, normalizedSiteUrl);
  if (resolvedChannelCovers.has(resolved)) {
    return null;
  }
  try {
    const parsed = new URL(resolved);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const lowerPath = parsed.pathname.toLowerCase();
    if (lowerPath.endsWith('.png') || lowerPath.endsWith('.jpg') || lowerPath.endsWith('.jpeg')) {
      return resolved;
    }
    return null;
  } catch {
    return null;
  }
}

export function validateFeedEpisodes(episodes: readonly RssEpisodeInput[]): void {
  const published = episodes.filter((ep) => ep.draft !== true);
  const seenGuids = new Map<string, string>();
  const seenAudioUrls = new Map<string, string>();

  for (const ep of published) {
    if (!(ep.pubDate instanceof Date) || Number.isNaN(ep.pubDate.getTime())) {
      throw new Error(`Episode "${ep.slug}" has an invalid pubDate for RSS feed`);
    }

    const guid = ep.guid.trim();
    if (!guid) {
      throw new Error(`Episode "${ep.slug}" is missing required guid for RSS feed`);
    }
    const existingGuidSlug = seenGuids.get(guid);
    if (existingGuidSlug) {
      throw new Error(
        `Duplicate guid "${guid}" across episodes "${existingGuidSlug}" and "${ep.slug}"`,
      );
    }
    seenGuids.set(guid, ep.slug);

    const audioUrl = ep.audioUrl.trim();
    if (!audioUrl || /\s/.test(audioUrl)) {
      throw new Error(`Episode "${ep.slug}" has invalid audioUrl (empty or contains whitespace)`);
    }
    let parsedAudio: URL;
    try {
      parsedAudio = new URL(audioUrl);
    } catch {
      throw new Error(`Episode "${ep.slug}" has malformed audioUrl "${audioUrl}"`);
    }
    if (parsedAudio.protocol !== 'https:') {
      throw new Error(`Episode "${ep.slug}" audioUrl must use https:// for RSS enclosure`);
    }

    const existingAudioSlug = seenAudioUrls.get(audioUrl);
    if (existingAudioSlug) {
      throw new Error(
        `Duplicate audioUrl "${audioUrl}" across episodes "${existingAudioSlug}" and "${ep.slug}"`,
      );
    }
    seenAudioUrls.set(audioUrl, ep.slug);

    if (
      typeof ep.audioLength !== 'number' ||
      !Number.isInteger(ep.audioLength) ||
      ep.audioLength <= 0 ||
      ep.audioLength > MAX_AUDIO_LENGTH_BYTES
    ) {
      throw new Error(
        `Episode "${ep.slug}" has invalid audioLength (${String(ep.audioLength)}); must be 1..${MAX_AUDIO_LENGTH_BYTES} bytes`,
      );
    }
  }
}

function buildEncodedShowNotes(ep: RssEpisodeInput, locale: Locale, episodeUrl: string): string {
  const parts: string[] = [];
  parts.push(`<p>${escapeHtml(ep.summary)}</p>`);

  const takeaways = (ep.takeaways ?? []).map((item) => item.trim()).filter(Boolean);
  if (takeaways.length > 0) {
    const heading = escapeHtml(t(locale, 'episode.takeawaysTitle'));
    const listItems = takeaways.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    parts.push(`<h3>${heading}</h3><ul>${listItems}</ul>`);
  }

  const safeResources = (ep.resources ?? []).filter((res) => isSafeHttpOrHttpsUrl(res.url));
  if (safeResources.length > 0) {
    const heading = escapeHtml(t(locale, 'episode.resourcesTitle'));
    const listItems = safeResources
      .map((res) => {
        const desc = res.description?.trim() ? ` — ${escapeHtml(res.description.trim())}` : '';
        return `<li><a href="${escapeHtml(res.url.trim())}">${escapeHtml(res.title.trim())}</a>${desc}</li>`;
      })
      .join('');
    parts.push(`<h3>${heading}</h3><ul>${listItems}</ul>`);
  }

  const linkLabel = escapeHtml(t(locale, 'home.viewEpisode'));
  parts.push(`<p><a href="${escapeHtml(episodeUrl)}">${linkLabel}</a></p>`);

  return parts.join('\n');
}

function hasFullEpisodeNumberCollision(episodes: readonly RssEpisodeInput[]): boolean {
  const seen = new Set<string>();
  for (const ep of episodes) {
    if ((ep.episodeType ?? 'full') !== 'full') {
      continue;
    }
    const key = `${ep.season ?? 0}:${ep.episodeNumber}`;
    if (seen.has(key)) {
      return true;
    }
    seen.add(key);
  }
  return false;
}

interface InternalChannelOptions {
  locale: Locale;
  title: string;
  description: string;
  siteUrl: string;
  selfUrl: string;
  channelImage: string;
  episodes: readonly RssEpisodeInput[];
}

function renderRssChannelXml(opts: InternalChannelOptions): string {
  const published = opts.episodes
    .filter((ep) => ep.draft !== true)
    .slice()
    .sort(compareEpisodesNewestFirst);

  validateFeedEpisodes(published);

  const normalizedSiteUrl = normalizeSiteBaseUrl(opts.siteUrl);
  const channelLink = `${normalizedSiteUrl}${getPagePath(opts.locale, 'home')}`;
  const languageTag = LOCALE_BCP47[opts.locale].toLowerCase();
  const latestPubDate = published[0]?.pubDate;
  const copyrightYear = latestPubDate
    ? latestPubDate.getUTCFullYear()
    : DEFAULT_FALLBACK_COPYRIGHT_YEAR;
  const podcastGuid = computePodcastGuid(opts.selfUrl);
  const resolvedChannelImage = resolveAbsoluteUrl(opts.channelImage, normalizedSiteUrl);
  const resolvedChannelCovers = new Set([
    resolveAbsoluteUrl(SITE.defaultCoverImage, normalizedSiteUrl),
    resolveAbsoluteUrl(SITE.rssCoverImage, normalizedSiteUrl),
    resolvedChannelImage,
  ]);
  const omitEpisodeNumbersFeedWide = hasFullEpisodeNumberCollision(published);

  const channelLines: string[] = [
    `    <title>${escapeXml(opts.title)}</title>`,
    `    <link>${escapeXml(channelLink)}</link>`,
    `    <description>${escapeXml(truncateUnicode(opts.description))}</description>`,
    `    <language>${escapeXml(languageTag)}</language>`,
    `    <copyright>${escapeXml(`© ${copyrightYear} ${SITE.podcast.copyrightHolder}`)}</copyright>`,
  ];

  if (latestPubDate) {
    channelLines.push(
      `    <lastBuildDate>${escapeXml(latestPubDate.toUTCString())}</lastBuildDate>`,
    );
  }

  channelLines.push(
    `    <atom:link href="${escapeXml(opts.selfUrl)}" rel="self" type="application/rss+xml" />`,
    `    <itunes:author>${escapeXml(SITE.podcast.author)}</itunes:author>`,
    `    <itunes:type>${escapeXml(SITE.podcast.type)}</itunes:type>`,
    `    <itunes:explicit>${SITE.podcast.explicit ? 'true' : 'false'}</itunes:explicit>`,
    `    <itunes:owner>`,
    `      <itunes:name>${escapeXml(SITE.podcast.ownerName)}</itunes:name>`,
    `      <itunes:email>${escapeXml(SITE.podcast.ownerEmail)}</itunes:email>`,
    `    </itunes:owner>`,
    `    <itunes:image href="${escapeXml(resolvedChannelImage)}" />`,
    `    <itunes:category text="${escapeXml(SITE.podcast.primaryCategory)}" />`,
    `    <podcast:locked owner="${escapeXml(SITE.podcast.ownerEmail)}">${SITE.podcast.locked ? 'yes' : 'no'}</podcast:locked>`,
    `    <podcast:guid>${escapeXml(podcastGuid)}</podcast:guid>`,
  );

  for (const ep of published) {
    const episodeUrl = resolveAbsoluteUrl(getEpisodePath(opts.locale, ep.slug), normalizedSiteUrl);
    const categoryMeta = getPodcastCategoryMeta(ep.category, opts.locale);
    const categories = Array.from(
      new Set([categoryMeta.name, ...(ep.tags ?? []).map((tag) => tag.trim()).filter(Boolean)]),
    );
    const durationSec =
      typeof ep.durationSeconds === 'number' && ep.durationSeconds > 0
        ? Math.floor(ep.durationSeconds)
        : parseDurationToSeconds(ep.duration);
    const episodeType: EpisodeType = ep.episodeType ?? 'full';
    const itemImageUrl = resolveOptionalItemImageUrl(
      ep.coverImage,
      normalizedSiteUrl,
      resolvedChannelCovers,
    );
    const encodedHtml = buildEncodedShowNotes(ep, opts.locale, episodeUrl);

    const itemLines: string[] = [
      `    <item>`,
      `      <title>${escapeXml(ep.title)}</title>`,
      `      <link>${escapeXml(episodeUrl)}</link>`,
      `      <guid isPermaLink="false">${escapeXml(ep.guid)}</guid>`,
      `      <pubDate>${escapeXml(ep.pubDate.toUTCString())}</pubDate>`,
      `      <description>${escapeXml(truncateUnicode(ep.summary))}</description>`,
      `      <content:encoded>${wrapCdata(encodedHtml)}</content:encoded>`,
      `      <enclosure url="${escapeXml(ep.audioUrl.trim())}" length="${ep.audioLength}" type="${escapeXml(ep.audioMimeType ?? 'audio/mpeg')}" />`,
    ];

    for (const cat of categories) {
      itemLines.push(`      <category>${escapeXml(cat)}</category>`);
    }

    itemLines.push(`      <itunes:title>${escapeXml(ep.title)}</itunes:title>`);

    if (episodeType === 'full' && !omitEpisodeNumbersFeedWide) {
      itemLines.push(`      <itunes:episode>${ep.episodeNumber}</itunes:episode>`);
    }

    if (typeof ep.season === 'number' && ep.season > 0) {
      itemLines.push(`      <itunes:season>${ep.season}</itunes:season>`);
    }

    itemLines.push(`      <itunes:episodeType>${escapeXml(episodeType)}</itunes:episodeType>`);

    if (durationSec > 0) {
      itemLines.push(`      <itunes:duration>${durationSec}</itunes:duration>`);
    }

    itemLines.push(`      <itunes:explicit>${ep.explicit ? 'true' : 'false'}</itunes:explicit>`);

    if (itemImageUrl) {
      itemLines.push(`      <itunes:image href="${escapeXml(itemImageUrl)}" />`);
    }

    if (ep.chapters && ep.chapters.length > 0) {
      const chaptersUrl = resolveAbsoluteUrl(
        `/chapters/${encodeURIComponent(ep.slug)}.json`,
        normalizedSiteUrl,
      );
      itemLines.push(
        `      <podcast:chapters url="${escapeXml(chaptersUrl)}" type="application/json+chapters" />`,
      );
    }

    itemLines.push(`    </item>`);
    channelLines.push(itemLines.join('\n'));
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:podcast="https://podcastindex.org/namespace/1.0">`,
    `  <channel>`,
    ...channelLines,
    `  </channel>`,
    `</rss>`,
    '',
  ].join('\n');
}

export function buildMasterRssXml(options: MasterRssBuildOptions): string {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const normalizedSiteUrl = normalizeSiteBaseUrl(options.siteUrl);
  const selfUrl = `${normalizedSiteUrl}/rss.xml`;

  return renderRssChannelXml({
    locale,
    title: SITE.name,
    description: SITE.description[locale],
    siteUrl: normalizedSiteUrl,
    selfUrl,
    channelImage: SITE.rssCoverImage,
    episodes: options.episodes,
  });
}

export function buildCategoryRssXml(options: CategoryRssBuildOptions): string {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const normalizedSiteUrl = normalizeSiteBaseUrl(options.siteUrl);
  const categoryMeta = getPodcastCategoryMeta(options.category, locale);
  const selfUrl = `${normalizedSiteUrl}/rss/${encodeURIComponent(options.category)}.xml`;
  const scopedEpisodes = options.episodes.filter((ep) => ep.category === options.category);

  return renderRssChannelXml({
    locale,
    title: categoryMeta.name,
    description: categoryMeta.description,
    siteUrl: normalizedSiteUrl,
    selfUrl,
    channelImage: categoryMeta.rssImage,
    episodes: scopedEpisodes,
  });
}

export function buildChaptersJson(
  chapters: readonly EpisodeChapter[],
): PodcastJsonChaptersDocument {
  const normalized = chapters
    .map((chapter) => ({
      startTime: parseDurationToSeconds(chapter.time),
      title: stripIllegalXmlChars(chapter.title).trim(),
    }))
    .sort((a, b) => a.startTime - b.startTime);

  return {
    version: '1.2.0',
    chapters: normalized,
  };
}
