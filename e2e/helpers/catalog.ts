import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { parse as parseYaml } from 'yaml';
import { episodeSchema, type EpisodeFrontmatter } from '../../src/content/schema';
import { SITE } from '../../src/data/site';
import { compareEpisodesNewestFirst } from '../../src/lib/rss';

const silentMp3Bytes = readFileSync(resolve(process.cwd(), 'e2e/fixtures/silent.mp3'));

export interface CatalogEpisode {
  slug: string;
  path: string;
  data: EpisodeFrontmatter;
}

export async function stubR2Audio(page: Page): Promise<void> {
  const mediaPrefix = `${SITE.mediaBaseUrl.replace(/\/+$/, '')}/**`;
  await page.route(mediaPrefix, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'audio/mpeg',
      body: silentMp3Bytes,
    });
  });
}

export function loadPtBrCatalog(): {
  published: CatalogEpisode[];
  drafts: CatalogEpisode[];
  latest: CatalogEpisode;
  secondRecent: CatalogEpisode;
  oldest: CatalogEpisode;
  videoEpisode: CatalogEpisode | undefined;
  audioOnlyEpisode: CatalogEpisode;
  withChapters: CatalogEpisode;
  withResources: CatalogEpisode;
  xpEpisode: CatalogEpisode;
  finopsEpisodes: CatalogEpisode[];
  aiEpisodes: CatalogEpisode[];
  categories: string[];
} {
  const dir = resolve(process.cwd(), 'src/content/episodes/pt-br');
  const files = readdirSync(dir).filter((f) => f.endsWith('.mdx') || f.endsWith('.md'));

  const all: CatalogEpisode[] = [];
  for (const file of files) {
    const raw = readFileSync(join(dir, file), 'utf8');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match?.[1]) continue;
    const data = episodeSchema.parse(parseYaml(match[1]));
    if (data.locale !== 'pt-br') continue;
    const slug = file.replace(/\.(mdx|md)$/, '');
    all.push({ slug, path: `/episodios/${slug}/`, data });
  }

  const published = all
    .filter((ep) => !ep.data.draft)
    .sort((a, b) =>
      compareEpisodesNewestFirst(
        { pubDate: a.data.pubDate, episodeNumber: a.data.episodeNumber, slug: a.slug },
        { pubDate: b.data.pubDate, episodeNumber: b.data.episodeNumber, slug: b.slug },
      ),
    );
  const drafts = all.filter((ep) => ep.data.draft);

  const latest = published[0];
  const secondRecent = published[1];
  const oldest = published[published.length - 1];
  const audioOnlyEpisode = published.find((ep) => !ep.data.youtubeId);
  const withChapters = published.find((ep) => ep.data.chapters.length > 0);
  const withResources = published.find((ep) => ep.data.resources.length > 0);
  const xpEpisode = published.find((ep) => ep.data.category === 'xp');

  if (
    !latest ||
    !secondRecent ||
    !oldest ||
    !audioOnlyEpisode ||
    !withChapters ||
    !withResources ||
    !xpEpisode
  ) {
    throw new Error('Catalog missing required published episodes for E2E coverage');
  }

  return {
    published,
    drafts,
    latest,
    secondRecent,
    oldest,
    videoEpisode: published.find((ep) => Boolean(ep.data.youtubeId)),
    audioOnlyEpisode,
    withChapters,
    withResources,
    xpEpisode,
    finopsEpisodes: published.filter((ep) => ep.data.tags.includes('finops')),
    aiEpisodes: published.filter((ep) => ep.data.tags.includes('ai')),
    categories: Array.from(new Set(published.map((ep) => ep.data.category))).sort(),
  };
}
