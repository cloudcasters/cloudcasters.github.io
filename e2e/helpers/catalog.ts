import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { episodeSchema, type EpisodeFrontmatter } from '../../src/content/schema';
import { compareEpisodesNewestFirst } from '../../src/lib/rss';

export interface CatalogEpisode {
  slug: string;
  path: string;
  data: EpisodeFrontmatter;
}

export function loadPtBrCatalog(): {
  published: CatalogEpisode[];
  drafts: CatalogEpisode[];
  latest: CatalogEpisode;
  secondRecent: CatalogEpisode | undefined;
  oldest: CatalogEpisode;
  videoEpisode: CatalogEpisode | undefined;
  audioOnlyEpisode: CatalogEpisode | undefined;
  withChapters: CatalogEpisode | undefined;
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
  if (!latest) {
    throw new Error('Expected at least one published pt-br episode in src/content/episodes/pt-br');
  }

  return {
    published,
    drafts,
    latest,
    secondRecent: published[1],
    oldest: published[published.length - 1]!,
    videoEpisode: published.find((ep) => Boolean(ep.data.youtubeId)),
    audioOnlyEpisode: published.find((ep) => !ep.data.youtubeId),
    withChapters: published.find((ep) => ep.data.chapters.length > 0),
    categories: Array.from(new Set(published.map((ep) => ep.data.category))).sort(),
  };
}
