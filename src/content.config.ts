import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { episodeSchema } from './content/schema';

const episodes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/episodes' }),
  schema: episodeSchema,
});

export const collections = { episodes };
