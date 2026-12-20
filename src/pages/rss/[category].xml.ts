// Astro 5.18.2 dynamic static file endpoint for per-category podcast RSS feeds
// Source: https://docs.astro.build/en/guides/endpoints/#static-file-endpoints
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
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
