import { z } from 'astro/zod';

const safeHttpUrl = z
  .string()
  .trim()
  .url()
  .refine((url) => url.startsWith('https://') || url.startsWith('http://'), {
    message: 'URL must use http:// or https:// protocol',
  });

const safeAudioUrl = z
  .string()
  .trim()
  .min(1)
  .refine(
    (url) =>
      url.startsWith('https://') ||
      url.startsWith('http://') ||
      (url.startsWith('/') && !url.startsWith('//')),
    {
      message: 'audioUrl must be an http(s) URL or root-relative path',
    },
  );

const durationPattern = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;

export const episodeResourceSchema = z.object({
  title: z.string().trim().min(1),
  url: safeHttpUrl,
  description: z.string().trim().optional(),
});

export const episodePlatformLinksSchema = z
  .object({
    spotify: safeHttpUrl.optional(),
    apple: safeHttpUrl.optional(),
    youtube: safeHttpUrl.optional(),
    pocketCasts: safeHttpUrl.optional(),
  })
  .optional();

export const episodeSchema = z.object({
  title: z.string().trim().min(1),
  episodeNumber: z.number().int().positive(),
  season: z.number().int().positive().optional(),
  pubDate: z.coerce.date(),
  duration: z.string().trim().regex(durationPattern, 'duration must match MM:SS or H:MM:SS'),
  durationSeconds: z.number().int().nonnegative().optional(),
  summary: z.string().trim().min(1),
  coverImage: z.string().trim().min(1),
  audioUrl: safeAudioUrl,
  youtubeId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{6,20}$/, 'Invalid YouTube video ID')
    .optional(),
  tags: z.array(z.string().trim().min(1)).default([]),
  platformLinks: episodePlatformLinksSchema,
  resources: z.array(episodeResourceSchema).default([]),
  locale: z.enum(['pt-br', 'en']),
  translationKey: z.string().trim().min(1).optional(),
  draft: z.boolean().default(false),
});

export type EpisodeFrontmatter = z.infer<typeof episodeSchema>;

export function getEpisodeSlugFromId(id: string): string {
  return id.replace(/^(pt-br|en)\//, '').replace(/\.(mdx|md)$/, '');
}
