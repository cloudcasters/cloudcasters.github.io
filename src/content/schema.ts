import { z } from 'astro/zod';

const safeHttpUrl = z
  .string()
  .trim()
  .url()
  .refine((url) => url.startsWith('https://') || url.startsWith('http://'), {
    message: 'URL must use http:// or https:// protocol',
  });

const safeMediaOrImageUrl = z
  .string()
  .trim()
  .min(1)
  .refine(
    (url) =>
      url.startsWith('https://') ||
      url.startsWith('http://') ||
      (url.startsWith('/') && !url.startsWith('//')),
    {
      message: 'URL must be an http(s) URL or root-relative path',
    },
  );

const durationPattern = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;

export function isValidClockDuration(duration: string): boolean {
  const trimmed = duration.trim();
  if (!durationPattern.test(trimmed)) {
    return false;
  }
  const parts = trimmed.split(':').map((part) => Number.parseInt(part, 10));
  if (parts.length === 2) {
    const [, seconds] = parts as [number, number];
    return seconds >= 0 && seconds < 60;
  }
  if (parts.length === 3) {
    const [, minutes, seconds] = parts as [number, number, number];
    return minutes >= 0 && minutes < 60 && seconds >= 0 && seconds < 60;
  }
  return false;
}

export function parseDurationToSeconds(duration: string): number {
  if (!isValidClockDuration(duration)) {
    return 0;
  }
  const parts = duration
    .trim()
    .split(':')
    .map((part) => Number.parseInt(part, 10));
  if (parts.length === 2) {
    const [minutes, seconds] = parts as [number, number];
    return minutes * 60 + seconds;
  }
  const [hours, minutes, seconds] = parts as [number, number, number];
  return hours * 3600 + minutes * 60 + seconds;
}

export const episodeResourceSchema = z.object({
  title: z.string().trim().min(1),
  url: safeHttpUrl,
  description: z.string().trim().optional(),
});

export const episodeChapterSchema = z.object({
  time: z
    .string()
    .trim()
    .regex(durationPattern, 'chapter time must match MM:SS or H:MM:SS')
    .refine((value) => isValidClockDuration(value), {
      message: 'chapter time must use valid clock bounds (< 60 minutes/seconds)',
    }),
  title: z.string().trim().min(1),
});

export const episodeGuestSchema = z.object({
  name: z.string().trim().min(1),
  role: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  avatarUrl: safeMediaOrImageUrl.optional(),
  url: safeHttpUrl.optional(),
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
  audioUrl: safeMediaOrImageUrl,
  youtubeId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{6,20}$/, 'Invalid YouTube video ID')
    .optional(),
  tags: z.array(z.string().trim().min(1)).default([]),
  platformLinks: episodePlatformLinksSchema,
  resources: z.array(episodeResourceSchema).default([]),
  takeaways: z.array(z.string().trim().min(1)).default([]),
  chapters: z.array(episodeChapterSchema).default([]),
  guests: z.array(episodeGuestSchema).default([]),
  locale: z.enum(['pt-br', 'en']),
  translationKey: z.string().trim().min(1).optional(),
  draft: z.boolean().default(false),
});

export type EpisodeChapter = z.infer<typeof episodeChapterSchema>;
export type EpisodeGuest = z.infer<typeof episodeGuestSchema>;
export type EpisodeFrontmatter = z.infer<typeof episodeSchema>;

export function getEpisodeSlugFromId(id: string): string {
  return id.replace(/^(pt-br|en)\//, '').replace(/\.(mdx|md)$/, '');
}
