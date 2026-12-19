import { describe, expect, it } from 'vitest';
import {
  buildPodcastEpisodeJsonLd,
  buildPodcastSeriesJsonLd,
  resolveAbsoluteUrl,
  toIsoDuration,
} from '../../src/lib/seo';

describe('SEO & Podcast JSON-LD helpers (src/lib/seo.ts)', () => {
  it('converts duration seconds into ISO-8601 duration strings', () => {
    expect(toIsoDuration(2325)).toBe('PT38M45S');
    expect(toIsoDuration(3665)).toBe('PT1H1M5S');
    expect(toIsoDuration(60)).toBe('PT1M');
    expect(toIsoDuration(0)).toBeUndefined();
    expect(toIsoDuration(undefined)).toBeUndefined();
  });

  it('resolves relative paths against siteUrl while preserving absolute URLs', () => {
    expect(resolveAbsoluteUrl('/images/podcast-cover.svg', 'https://cloudcasters.github.io')).toBe(
      'https://cloudcasters.github.io/images/podcast-cover.svg',
    );
    expect(
      resolveAbsoluteUrl('https://cdn.example.com/cover.jpg', 'https://cloudcasters.github.io'),
    ).toBe('https://cdn.example.com/cover.jpg');
  });

  it('builds a valid Schema.org PodcastSeries JSON-LD object', () => {
    const series = buildPodcastSeriesJsonLd('pt-br');

    expect(series['@context']).toBe('https://schema.org');
    expect(series['@type']).toBe('PodcastSeries');
    expect(series.name).toBe('Cloud Casters');
    expect(series.inLanguage).toBe('pt-BR');
    expect(series.webFeed).toContain('rss.xml');
    expect(series.url).toBe('https://cloudcasters.github.io');
  });

  it('builds a valid Schema.org PodcastEpisode JSON-LD object with associatedMedia and partOfSeries', () => {
    const episodeLd = buildPodcastEpisodeJsonLd({
      locale: 'pt-br',
      title: 'Bem-vindo ao Cloud Casters',
      description: 'Episódio inaugural.',
      episodeNumber: 1,
      pubDate: new Date('2026-01-15T00:00:00.000Z'),
      durationSeconds: 2325,
      episodeUrl: 'https://cloudcasters.github.io/episodios/ep-001-bem-vindo-ao-cloud-casters/',
      coverImage: '/images/podcast-cover.svg',
      audioUrl: 'https://cdn.cloudcasters.example/audio/ep-001.mp3',
    });

    expect(episodeLd['@context']).toBe('https://schema.org');
    expect(episodeLd['@type']).toBe('PodcastEpisode');
    expect(episodeLd.episodeNumber).toBe(1);
    expect(episodeLd.datePublished).toBe('2026-01-15T00:00:00.000Z');
    expect(episodeLd.timeRequired).toBe('PT38M45S');
    expect(episodeLd.associatedMedia).toEqual({
      '@type': 'MediaObject',
      contentUrl: 'https://cdn.cloudcasters.example/audio/ep-001.mp3',
      encodingFormat: 'audio/mpeg',
    });
    expect((episodeLd.partOfSeries as { '@type': string })['@type']).toBe('PodcastSeries');
  });
});
