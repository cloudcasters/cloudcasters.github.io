import { z } from 'astro/zod';
import { isValidClockDuration, parseDurationToSeconds } from '../lib/duration';

export { isValidClockDuration, parseDurationToSeconds };

export const MAX_AUDIO_LENGTH_BYTES = 1_073_741_824; // 1 GiB safety ceiling

export const AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/x-m4a',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
] as const;

export type AudioMimeType = (typeof AUDIO_MIME_TYPES)[number];

export const EPISODE_TYPES = ['full', 'trailer', 'bonus'] as const;

export type EpisodeType = (typeof EPISODE_TYPES)[number];

const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidCategorySlug(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 40 && CATEGORY_SLUG_PATTERN.test(trimmed);
}

const safeHttpUrl = z
  .string()
  .trim()
  .url()
  .refine((url) => !/\s/.test(url) && (url.startsWith('https://') || url.startsWith('http://')), {
    message: 'URL must use http:// or https:// protocol without whitespace',
  });

const safeMediaOrImageUrl = z
  .string()
  .trim()
  .min(1)
  .refine(
    (url) => {
      if (/\s/.test(url)) {
        return false;
      }
      if (url.startsWith('/') && !url.startsWith('//')) {
        return true;
      }
      if (url.startsWith('https://') || url.startsWith('http://')) {
        try {
          const parsed = new URL(url);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      }
      return false;
    },
    {
      message: 'URL must be a valid http(s) URL or root-relative path without whitespace',
    },
  );

const durationPattern = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;

export const episodeResourceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  url: safeHttpUrl,
  description: z.string().trim().max(500).optional(),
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

export const episodeSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    episodeNumber: z.number().int().positive(),
    season: z.number().int().positive().optional(),
    pubDate: z.coerce.date(),
    duration: z
      .string()
      .trim()
      .regex(durationPattern, 'duration must match MM:SS or H:MM:SS')
      .refine((value) => isValidClockDuration(value), {
        message: 'duration must use valid clock bounds (< 60 minutes/seconds)',
      }),
    durationSeconds: z.number().int().nonnegative().optional(),
    summary: z.string().trim().min(1).max(4000),
    coverImage: safeMediaOrImageUrl,
    audioUrl: safeMediaOrImageUrl,
    audioLength: z.number().int().positive().max(MAX_AUDIO_LENGTH_BYTES).optional(),
    audioMimeType: z.enum(AUDIO_MIME_TYPES).default('audio/mpeg'),
    category: z
      .string()
      .trim()
      .max(40)
      .regex(CATEGORY_SLUG_PATTERN, 'category must be a lowercase kebab-case slug'),
    guid: z.string().trim().min(1).max(200),
    explicit: z.boolean().default(false),
    episodeType: z.enum(EPISODE_TYPES).default('full'),
    youtubeId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{6,20}$/, 'Invalid YouTube video ID')
      .optional(),
    tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    platformLinks: episodePlatformLinksSchema,
    resources: z.array(episodeResourceSchema).max(50).default([]),
    takeaways: z.array(z.string().trim().min(1)).max(20).default([]),
    chapters: z.array(episodeChapterSchema).max(100).default([]),
    guests: z.array(episodeGuestSchema).max(10).default([]),
    locale: z.enum(['pt-br', 'en']),
    translationKey: z.string().trim().min(1).optional(),
    draft: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (!data.draft && (typeof data.audioLength !== 'number' || data.audioLength <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['audioLength'],
        message: 'audioLength is required (1..1073741824 bytes) on published episodes',
      });
    }
  });

export type EpisodeChapter = z.infer<typeof episodeChapterSchema>;
export type EpisodeGuest = z.infer<typeof episodeGuestSchema>;
export type EpisodeFrontmatter = z.infer<typeof episodeSchema>;

export function getEpisodeSlugFromId(id: string): string {
  return id.replace(/^(pt-br|en)\//, '').replace(/\.(mdx|md)$/, '');
}
