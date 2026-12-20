import { describe, expect, it } from 'vitest';
import {
  episodeSchema,
  getEpisodeSlugFromId,
  isValidCategorySlug,
  parseDurationToSeconds,
} from '../../src/content/schema';

describe('episodes content schema (src/content/schema.ts)', () => {
  const validFullEpisode = {
    title: 'Bem-vindo ao Cloud Casters',
    episodeNumber: 1,
    season: 1,
    pubDate: '2026-01-15',
    duration: '42:15',
    durationSeconds: 2535,
    summary: 'Episódio inaugural sobre engenharia e arquitetura cloud.',
    coverImage: '/images/podcast-cover.png',
    audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/ep-001.mp3',
    audioLength: 42_000_000,
    audioMimeType: 'audio/mpeg',
    category: 'cloudcasters',
    guid: 'cloudcasters:cloudcasters/ep-001.mp3',
    explicit: false,
    episodeType: 'full',
    youtubeId: 'dQw4w9WgXcQ',
    tags: ['cloud', 'arquitetura'],
    platformLinks: {
      spotify: 'https://open.spotify.com/episode/example1',
      apple: 'https://podcasts.apple.com/podcast/example1',
      youtube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
    resources: [
      {
        title: 'Cloud Native Computing Foundation',
        url: 'https://www.cncf.io/',
        description: 'Ecossistema de projetos cloud-native.',
      },
    ],
    locale: 'pt-br',
    translationKey: 'ep-001',
    draft: false,
  };

  it('accepts a complete valid audio + video + resources episode', () => {
    const parsed = episodeSchema.parse(validFullEpisode);

    expect(parsed.title).toBe(validFullEpisode.title);
    expect(parsed.episodeNumber).toBe(1);
    expect(parsed.pubDate).toBeInstanceOf(Date);
    expect(parsed.category).toBe('cloudcasters');
    expect(parsed.guid).toBe('cloudcasters:cloudcasters/ep-001.mp3');
    expect(parsed.audioLength).toBe(42_000_000);
    expect(parsed.audioMimeType).toBe('audio/mpeg');
    expect(parsed.explicit).toBe(false);
    expect(parsed.episodeType).toBe('full');
    expect(parsed.youtubeId).toBe('dQw4w9WgXcQ');
    expect(parsed.resources).toHaveLength(1);
    expect(parsed.draft).toBe(false);
  });

  it('accepts an audio-only published episode with defaults for audioMimeType, explicit, episodeType, and draft', () => {
    const parsed = episodeSchema.parse({
      title: 'Arquitetura Cloud-Native na Prática',
      episodeNumber: 2,
      pubDate: new Date('2026-02-01T00:00:00.000Z'),
      duration: '1:05:30',
      summary: 'Padrões essenciais para resiliência em nuvem.',
      coverImage: '/images/podcast-cover.png',
      audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/ep-002.mp3',
      audioLength: 55_123_456,
      category: 'xp',
      guid: 'cloudcasters:xp/ep-002.mp3',
      tags: ['resiliencia'],
      locale: 'pt-br',
    });

    expect(parsed.youtubeId).toBeUndefined();
    expect(parsed.resources).toEqual([]);
    expect(parsed.audioMimeType).toBe('audio/mpeg');
    expect(parsed.explicit).toBe(false);
    expect(parsed.episodeType).toBe('full');
    expect(parsed.draft).toBe(false);
  });

  it('allows omitting audioLength on draft episodes while requiring it on published episodes', () => {
    const { audioLength: _omitted, ...withoutLength } = validFullEpisode;

    const draftParsed = episodeSchema.parse({ ...withoutLength, draft: true });
    expect(draftParsed.draft).toBe(true);
    expect(draftParsed.audioLength).toBeUndefined();

    expect(() => episodeSchema.parse({ ...withoutLength, draft: false })).toThrow(/audioLength/i);
  });

  it('rejects out-of-range audioLength, invalid audioMimeType, invalid episodeType, and invalid category/guid', () => {
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioLength: 0 })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioLength: -10 })).toThrow();
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, audioLength: 1_073_741_825 }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, audioMimeType: 'application/octet-stream' }),
    ).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeType: 'clip' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, category: 'CloudCasters' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, category: 'xp/sub' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, category: 'a'.repeat(41) })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, guid: '' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, guid: 'x'.repeat(201) })).toThrow();
  });

  it('validates category slugs via isValidCategorySlug', () => {
    expect(isValidCategorySlug('cloudcasters')).toBe(true);
    expect(isValidCategorySlug('xp')).toBe(true);
    expect(isValidCategorySlug('deep-dive-2026')).toBe(true);
    expect(isValidCategorySlug('')).toBe(false);
    expect(isValidCategorySlug('XP')).toBe(false);
    expect(isValidCategorySlug('a/b')).toBe(false);
    expect(isValidCategorySlug('-leading')).toBe(false);
    expect(isValidCategorySlug('a'.repeat(41))).toBe(false);
  });

  it('rejects missing or non-positive episodeNumber', () => {
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeNumber: 0 })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeNumber: -3 })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeNumber: 1.5 })).toThrow();
  });

  it('rejects invalid audioUrl protocols, malformed URLs, and whitespace in audioUrl/coverImage', () => {
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, audioUrl: 'javascript:alert(1)' }),
    ).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioUrl: 'not-a-url' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioUrl: '' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioUrl: 'https://' })).toThrow();
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/ep 01.mp3',
      }),
    ).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, coverImage: 'https://' })).toThrow();
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, coverImage: '/images/my cover.png' }),
    ).toThrow();
  });

  it('rejects invalid duration formats and out-of-range clock durations', () => {
    expect(() => episodeSchema.parse({ ...validFullEpisode, duration: '42 minutos' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, duration: '99' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, duration: '99:99' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, duration: '1:65:00' })).toThrow();
  });

  it('rejects unsupported locales', () => {
    expect(() => episodeSchema.parse({ ...validFullEpisode, locale: 'es' })).toThrow();
  });

  it('rejects invalid resource URLs', () => {
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        resources: [{ title: 'Bad Link', url: 'ftp://example.com/file' }],
      }),
    ).toThrow();
  });

  it('extracts clean kebab-case episode slugs from locale-prefixed collection ids', () => {
    expect(getEpisodeSlugFromId('pt-br/ep-001-bem-vindo.mdx')).toBe('ep-001-bem-vindo');
    expect(getEpisodeSlugFromId('en/ep-002-cloud-native.md')).toBe('ep-002-cloud-native');
    expect(getEpisodeSlugFromId('pt-br/ep-003-observabilidade')).toBe('ep-003-observabilidade');
  });

  it('defaults optional takeaways, chapters, and guests to empty arrays when omitted', () => {
    const parsed = episodeSchema.parse(validFullEpisode);

    expect(parsed.takeaways).toEqual([]);
    expect(parsed.chapters).toEqual([]);
    expect(parsed.guests).toEqual([]);
  });

  it('accepts valid takeaways, chapters, and guests with safe avatar and link URLs', () => {
    const parsed = episodeSchema.parse({
      ...validFullEpisode,
      takeaways: ['Comece com monólito modular antes de microserviços.'],
      chapters: [
        { time: '00:00', title: 'Introdução' },
        { time: '1:05:30', title: 'Encerramento' },
      ],
      guests: [
        {
          name: 'Ana Silva',
          role: 'Principal Cloud Architect',
          bio: 'Especialista em sistemas distribuídos.',
          avatarUrl: '/images/guest-ana.jpg',
          url: 'https://example.com/ana',
        },
      ],
    });

    expect(parsed.takeaways).toHaveLength(1);
    expect(parsed.chapters).toHaveLength(2);
    expect(parsed.guests).toHaveLength(1);
  });

  it('rejects out-of-range chapter timestamps and unsafe guest avatarUrl protocols', () => {
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        chapters: [{ time: '99:99', title: 'Invalid seconds' }],
      }),
    ).toThrow();

    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        chapters: [{ time: '1:65:00', title: 'Invalid minutes' }],
      }),
    ).toThrow();

    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        guests: [{ name: 'Bad', avatarUrl: 'javascript:alert(1)' }],
      }),
    ).toThrow();

    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        guests: [{ name: 'Bad', avatarUrl: '//evil.example/avatar.png' }],
      }),
    ).toThrow();
  });

  it('parses valid MM:SS and H:MM:SS durations to seconds and returns 0 for invalid values', () => {
    expect(parseDurationToSeconds('00:00')).toBe(0);
    expect(parseDurationToSeconds('05:30')).toBe(330);
    expect(parseDurationToSeconds('38:45')).toBe(2325);
    expect(parseDurationToSeconds('1:05:30')).toBe(3930);
    expect(parseDurationToSeconds('99:99')).toBe(0);
    expect(parseDurationToSeconds('1:60:00')).toBe(0);
    expect(parseDurationToSeconds('05:60')).toBe(0);
    expect(parseDurationToSeconds('invalid')).toBe(0);
  });

  it('rejects unsafe coverImage protocols and oversized takeaways/chapters/guests arrays', () => {
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, coverImage: 'javascript:alert(1)' }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, coverImage: '//evil.example/cover.png' }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        takeaways: Array.from({ length: 21 }, (_, i) => `Point ${i}`),
      }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        chapters: Array.from({ length: 101 }, (_, i) => ({ time: '00:00', title: `Ch ${i}` })),
      }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        tags: Array.from({ length: 21 }, (_, i) => `tag-${i}`),
      }),
    ).toThrow();
    expect(() =>
      episodeSchema.parse({
        ...validFullEpisode,
        resources: Array.from({ length: 51 }, (_, i) => ({
          title: `Res ${i}`,
          url: `https://example.com/${i}`,
        })),
      }),
    ).toThrow();
  });
});
