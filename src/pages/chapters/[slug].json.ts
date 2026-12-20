// Astro 5.18.2 dynamic static file endpoint for Podcasting 2.0 JSON Chapters 1.2.0
// Source: https://github.com/Podcastindex-org/podcast-namespace/blob/main/chapters/jsonChapters.md
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { getEpisodeSlugFromId, type EpisodeChapter } from '../../content/schema';
import { DEFAULT_LOCALE } from '../../i18n/config';
import { buildChaptersJson } from '../../lib/rss';

interface ChaptersProps {
  chapters: EpisodeChapter[];
}

export const getStaticPaths: GetStaticPaths = async () => {
  const publishedWithChapters = await getCollection(
    'episodes',
    ({ data }) => data.locale === DEFAULT_LOCALE && !data.draft && data.chapters.length > 0,
  );

  return publishedWithChapters.map((entry) => ({
    params: { slug: getEpisodeSlugFromId(entry.id) },
    props: { chapters: entry.data.chapters } satisfies ChaptersProps,
  }));
};

export const GET: APIRoute<ChaptersProps> = ({ props }) => {
  const body = JSON.stringify(buildChaptersJson(props.chapters), null, 2);

  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'application/json+chapters; charset=utf-8' },
  });
};
