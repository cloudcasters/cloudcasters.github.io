import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { episodeSchema, type EpisodeFrontmatter } from '../src/content/schema';
import { SITE } from '../src/data/site';

export interface ParsedEpisode {
  slug: string;
  episodeNumber: number;
  season?: number;
  duration: string;
  durationSeconds?: number;
  coverImage: string;
  summary: string;
  youtubeId?: string;
  tags: string[];
  frontmatter: EpisodeFrontmatter;
}

export interface ImportEpisodesOptions {
  rssXml: string;
  youtubeXml?: string;
  outputDir: string;
  dryRun?: boolean;
}

export interface ImportEpisodesResult {
  created: string[];
  skipped: string[];
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
});

function toArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeMatchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function slugifyTitle(title: string, episodeNumber: number): string {
  const prefix = `ep-${String(episodeNumber).padStart(3, '0')}`;
  const slugBody = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '');

  return slugBody ? `${prefix}-${slugBody}` : prefix;
}

export function normalizeDuration(raw: string | number | undefined): {
  duration: string;
  durationSeconds: number;
} {
  if (raw === undefined || raw === null || raw === '') {
    return { duration: '00:00', durationSeconds: 0 };
  }

  const str = String(raw).trim();
  const pad = (n: number) => String(n).padStart(2, '0');

  if (/^\d+$/.test(str)) {
    const total = Number.parseInt(str, 10);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const formatted =
      hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
    return { duration: formatted, durationSeconds: total };
  }

  const parts = str.split(':').map((p) => Number.parseInt(p, 10));
  if (parts.every((n) => Number.isFinite(n) && n >= 0)) {
    if (parts.length === 3) {
      const [h, m, s] = parts as [number, number, number];
      return {
        duration: `${h}:${pad(m)}:${pad(s)}`,
        durationSeconds: h * 3600 + m * 60 + s,
      };
    }
    if (parts.length === 2) {
      const [m, s] = parts as [number, number];
      return {
        duration: `${pad(m)}:${pad(s)}`,
        durationSeconds: m * 60 + s,
      };
    }
  }

  return { duration: '00:00', durationSeconds: 0 };
}

export function parseYoutubeFeed(xml: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!xml.trim()) {
    return map;
  }

  const doc = xmlParser.parse(xml) as {
    feed?: { entry?: Array<{ title?: string; 'yt:videoId'?: string }> };
  };

  for (const entry of toArray(doc.feed?.entry)) {
    const videoId = entry['yt:videoId']?.trim();
    const title = entry.title?.trim();
    if (!videoId || !title) {
      continue;
    }

    const epNumMatch = title.match(/#(\d+)/);
    if (epNumMatch?.[1]) {
      map.set(`ep:${epNumMatch[1]}`, videoId);
    }
    map.set(`title:${normalizeMatchKey(title)}`, videoId);
  }

  return map;
}

function extractTags(item: Record<string, unknown>): string[] {
  const tags = new Set<string>();

  const keywords = item['itunes:keywords'];
  if (typeof keywords === 'string') {
    for (const part of keywords.split(',')) {
      const cleaned = normalizeMatchKey(part).replace(/\s+/g, '-');
      if (cleaned) {
        tags.add(cleaned);
      }
    }
  }

  for (const cat of toArray(item.category as string | string[] | undefined)) {
    if (typeof cat === 'string') {
      const cleaned = normalizeMatchKey(cat).replace(/\s+/g, '-');
      if (cleaned) {
        tags.add(cleaned);
      }
    }
  }

  return Array.from(tags);
}

export function parsePodcastRss(
  xml: string,
  youtubeMap: Map<string, string> = new Map(),
): ParsedEpisode[] {
  const doc = xmlParser.parse(xml) as {
    rss?: {
      channel?: {
        'itunes:image'?: { '@_href'?: string };
        item?: Record<string, unknown> | Array<Record<string, unknown>>;
      };
    };
  };

  const channel = doc.rss?.channel;
  const channelCover = channel?.['itunes:image']?.['@_href'] ?? SITE.defaultCoverImage;
  const rawItems = toArray(channel?.item);

  const episodes: ParsedEpisode[] = [];

  rawItems.forEach((item, index) => {
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const enclosure = item.enclosure as
      { '@_url'?: string; '@_length'?: string | number; '@_type'?: string } | undefined;
    const audioUrl = enclosure?.['@_url']?.trim();
    if (!title || !audioUrl) {
      return;
    }

    const parsedLength = Number(enclosure?.['@_length']);
    const audioLength = Number.isInteger(parsedLength) && parsedLength > 0 ? parsedLength : 1;
    const rawGuid =
      typeof item.guid === 'string'
        ? item.guid.trim()
        : typeof (item.guid as { '#text'?: string } | undefined)?.['#text'] === 'string'
          ? (item.guid as { '#text': string })['#text'].trim()
          : '';

    const parsedEpisodeNum = Number(item['itunes:episode']);
    const episodeNumber =
      Number.isInteger(parsedEpisodeNum) && parsedEpisodeNum > 0
        ? parsedEpisodeNum
        : rawItems.length - index;

    const parsedSeason = Number(item['itunes:season']);
    const season = Number.isInteger(parsedSeason) && parsedSeason > 0 ? parsedSeason : undefined;

    const pubDate = item.pubDate ? new Date(String(item.pubDate)) : new Date();
    const { duration, durationSeconds } = normalizeDuration(
      item['itunes:duration'] as string | number | undefined,
    );

    const rawSummary =
      typeof item['itunes:summary'] === 'string'
        ? item['itunes:summary']
        : typeof item.description === 'string'
          ? item.description
          : title;
    const summary = stripHtml(rawSummary) || title;

    const itemImage = (item['itunes:image'] as { '@_href'?: string } | undefined)?.['@_href'];
    const coverImage = itemImage?.trim() || channelCover;

    const youtubeId =
      youtubeMap.get(`ep:${episodeNumber}`) ?? youtubeMap.get(`title:${normalizeMatchKey(title)}`);

    const tags = extractTags(item);
    const slug = slugifyTitle(title, episodeNumber);

    const frontmatter = episodeSchema.parse({
      title,
      episodeNumber,
      ...(season !== undefined ? { season } : {}),
      pubDate,
      duration,
      durationSeconds,
      summary,
      coverImage,
      audioUrl,
      audioLength,
      category: 'cloudcasters',
      guid: rawGuid || `cloudcasters:${slug}`,
      ...(youtubeId ? { youtubeId } : {}),
      tags,
      ...(youtubeId
        ? {
            platformLinks: {
              youtube: `https://www.youtube.com/watch?v=${youtubeId}`,
            },
          }
        : {}),
      resources: [],
      locale: 'pt-br',
      translationKey: `ep-${String(episodeNumber).padStart(3, '0')}`,
      draft: false,
    });

    episodes.push({
      slug,
      episodeNumber,
      season,
      duration,
      durationSeconds,
      coverImage,
      summary,
      youtubeId,
      tags,
      frontmatter,
    });
  });

  return episodes;
}

function yamlSingleQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function renderEpisodeMdx(ep: ParsedEpisode): string {
  const fm = ep.frontmatter;
  const isoDate = fm.pubDate.toISOString().slice(0, 10);

  const lines: string[] = [
    '---',
    `title: ${yamlSingleQuote(fm.title)}`,
    `episodeNumber: ${fm.episodeNumber}`,
  ];

  if (fm.season !== undefined) {
    lines.push(`season: ${fm.season}`);
  }

  lines.push(
    `pubDate: ${isoDate}`,
    `duration: ${yamlSingleQuote(fm.duration)}`,
    `durationSeconds: ${fm.durationSeconds ?? 0}`,
    `summary: ${yamlSingleQuote(fm.summary)}`,
    `coverImage: ${yamlSingleQuote(fm.coverImage)}`,
    `audioUrl: ${yamlSingleQuote(fm.audioUrl)}`,
  );

  if (fm.youtubeId) {
    lines.push(`youtubeId: ${yamlSingleQuote(fm.youtubeId)}`);
  }

  if (fm.tags.length > 0) {
    lines.push('tags:');
    for (const tag of fm.tags) {
      lines.push(`  - ${tag}`);
    }
  } else {
    lines.push('tags: []');
  }

  if (fm.platformLinks?.youtube) {
    lines.push('platformLinks:', `  youtube: ${yamlSingleQuote(fm.platformLinks.youtube)}`);
  }

  lines.push(
    'resources: []',
    `locale: ${yamlSingleQuote(fm.locale)}`,
    `translationKey: ${yamlSingleQuote(fm.translationKey ?? `ep-${String(fm.episodeNumber).padStart(3, '0')}`)}`,
    'draft: false',
    '---',
    '',
    '## Notas do episódio',
    '',
    fm.summary,
    '',
  );

  return lines.join('\n');
}

function collectExistingEpisodes(outputDir: string): {
  slugs: Set<string>;
  episodeNumbers: Set<number>;
} {
  const slugs = new Set<string>();
  const episodeNumbers = new Set<number>();

  if (!existsSync(outputDir)) {
    return { slugs, episodeNumbers };
  }

  for (const filename of readdirSync(outputDir)) {
    if (!filename.endsWith('.mdx') && !filename.endsWith('.md')) {
      continue;
    }
    slugs.add(filename.replace(/\.(mdx|md)$/, ''));

    const content = readFileSync(join(outputDir, filename), 'utf-8');
    const match = content.match(/^episodeNumber:\s*(\d+)\s*$/m);
    if (match?.[1]) {
      episodeNumbers.add(Number.parseInt(match[1], 10));
    }
  }

  return { slugs, episodeNumbers };
}

export function importEpisodes(options: ImportEpisodesOptions): ImportEpisodesResult {
  const { rssXml, youtubeXml = '', outputDir, dryRun = false } = options;
  const youtubeMap = parseYoutubeFeed(youtubeXml);
  const parsed = parsePodcastRss(rssXml, youtubeMap);
  const existing = collectExistingEpisodes(outputDir);

  const created: string[] = [];
  const skipped: string[] = [];

  if (!dryRun && !existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  for (const ep of parsed) {
    const filePath = join(outputDir, `${ep.slug}.mdx`);
    if (existing.slugs.has(ep.slug) || existing.episodeNumbers.has(ep.episodeNumber)) {
      skipped.push(filePath);
      continue;
    }

    if (!dryRun) {
      writeFileSync(filePath, renderEpisodeMdx(ep), 'utf-8');
    }
    existing.slugs.add(ep.slug);
    existing.episodeNumbers.add(ep.episodeNumber);
    created.push(filePath);
  }

  return { created, skipped };
}

/* c8 ignore start */
async function readSource(source: string): Promise<string> {
  if (source.startsWith('http://') || source.startsWith('https://')) {
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${source}: HTTP ${response.status}`);
    }
    return response.text();
  }
  return readFileSync(resolve(source), 'utf-8');
}

async function runCli(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  const getArg = (flag: string): string | undefined => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : undefined;
  };

  const rssSource = getArg('--rss') ?? process.env.PODCAST_RSS_URL ?? SITE.rssFeedUrl;
  const ytSource = getArg('--youtube') ?? process.env.YOUTUBE_RSS_URL;
  const outputDir = resolve(getArg('--out') ?? 'src/content/episodes/pt-br');

  const rssXml = await readSource(rssSource);
  const youtubeXml = ytSource ? await readSource(ytSource) : '';

  const result = importEpisodes({ rssXml, youtubeXml, outputDir, dryRun });
  const prefix = dryRun ? '[dry-run] ' : '';

  console.log(`${prefix}Created ${result.created.length} episode(s):`);
  for (const file of result.created) {
    console.log(`  + ${file}`);
  }
  console.log(`${prefix}Skipped ${result.skipped.length} existing episode(s).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  runCli().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
/* c8 ignore stop */
