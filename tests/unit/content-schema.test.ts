import { describe, expect, it } from 'vitest';
import { episodeSchema, getEpisodeSlugFromId } from '../../src/content/schema';

describe('episodes content schema (src/content/schema.ts)', () => {
  const validFullEpisode = {
    title: 'Bem-vindo ao Cloud Casters',
    episodeNumber: 1,
    season: 1,
    pubDate: '2026-01-15',
    duration: '42:15',
    durationSeconds: 2535,
    summary: 'Episódio inaugural sobre engenharia e arquitetura cloud.',
    coverImage: '/images/podcast-cover.svg',
    audioUrl: 'https://cdn.cloudcasters.example/audio/ep-001.mp3',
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
    expect(parsed.youtubeId).toBe('dQw4w9WgXcQ');
    expect(parsed.resources).toHaveLength(1);
    expect(parsed.draft).toBe(false);
  });

  it('accepts an audio-only episode without optional fields and defaults draft to false', () => {
    const parsed = episodeSchema.parse({
      title: 'Arquitetura Cloud-Native na Prática',
      episodeNumber: 2,
      pubDate: new Date('2026-02-01T00:00:00.000Z'),
      duration: '1:05:30',
      summary: 'Padrões essenciais para resiliência em nuvem.',
      coverImage: '/images/podcast-cover.svg',
      audioUrl: 'https://cdn.cloudcasters.example/audio/ep-002.mp3',
      tags: ['resiliencia'],
      locale: 'pt-br',
    });

    expect(parsed.youtubeId).toBeUndefined();
    expect(parsed.resources).toEqual([]);
    expect(parsed.draft).toBe(false);
  });

  it('rejects missing or non-positive episodeNumber', () => {
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeNumber: 0 })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeNumber: -3 })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, episodeNumber: 1.5 })).toThrow();
  });

  it('rejects invalid audioUrl protocols and malformed URLs', () => {
    expect(() =>
      episodeSchema.parse({ ...validFullEpisode, audioUrl: 'javascript:alert(1)' }),
    ).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioUrl: 'not-a-url' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, audioUrl: '' })).toThrow();
  });

  it('rejects invalid duration formats', () => {
    expect(() => episodeSchema.parse({ ...validFullEpisode, duration: '42 minutos' })).toThrow();
    expect(() => episodeSchema.parse({ ...validFullEpisode, duration: '99' })).toThrow();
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
});
