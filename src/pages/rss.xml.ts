// Astro 5.18.2 static file endpoint for master podcast RSS feed
// Source: https://docs.astro.build/en/guides/endpoints/#static-file-endpoints
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getEpisodeSlugFromId } from '../content/schema';
import { DEFAULT_LOCALE } from '../i18n/config';
import { buildMasterRssXml, toRssEpisodeInput, validateFeedEpisodes } from '../lib/rss';

export const GET: APIRoute = async ({ site }) => {
  const published = await getCollection(
    'episodes',
    ({ data }) => data.locale === DEFAULT_LOCALE && !data.draft,
  );
  const inputs = published.map((entry) =>
    toRssEpisodeInput(getEpisodeSlugFromId(entry.id), entry.data),
  );
  validateFeedEpisodes(inputs);

  const xml = buildMasterRssXml({
    locale: DEFAULT_LOCALE,
    episodes: inputs,
    siteUrl: site?.toString(),
  });

  return new Response(xml, {
    status: 200,
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
