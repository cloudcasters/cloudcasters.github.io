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
    expect(resolveAbsoluteUrl('/images/podcast-cover.png', 'https://cloudcasters.org')).toBe(
      'https://cloudcasters.org/images/podcast-cover.png',
    );
    expect(resolveAbsoluteUrl('/images/podcast-cover.png', 'https://cloudcasters.org/')).toBe(
      'https://cloudcasters.org/images/podcast-cover.png',
    );
    expect(
      resolveAbsoluteUrl('https://cdn.example.com/cover.jpg', 'https://cloudcasters.org'),
    ).toBe('https://cdn.example.com/cover.jpg');
  });

  it('builds a valid Schema.org PodcastSeries JSON-LD object on https://cloudcasters.org', () => {
    const series = buildPodcastSeriesJsonLd('pt-br');

    expect(series['@context']).toBe('https://schema.org');
    expect(series['@type']).toBe('PodcastSeries');
    expect(series.name).toBe('Cloud Casters');
    expect(series.inLanguage).toBe('pt-BR');
    expect(series.webFeed).toBe('https://cloudcasters.org/rss.xml');
    expect(series.url).toBe('https://cloudcasters.org');
  });

  it('builds a valid Schema.org PodcastEpisode JSON-LD object with associatedMedia encodingFormat and partOfSeries', () => {
    const episodeLd = buildPodcastEpisodeJsonLd({
      locale: 'pt-br',
      title: 'Bem-vindo ao Cloud Casters',
      description: 'Episódio inaugural.',
      episodeNumber: 1,
      pubDate: new Date('2026-01-15T00:00:00.000Z'),
      durationSeconds: 2325,
      episodeUrl: 'https://cloudcasters.org/episodios/ep-001-bem-vindo-ao-cloud-casters/',
      coverImage: '/images/podcast-cover.png',
      audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/ep-001.m4a',
      audioMimeType: 'audio/x-m4a',
    });

    expect(episodeLd['@context']).toBe('https://schema.org');
    expect(episodeLd['@type']).toBe('PodcastEpisode');
    expect(episodeLd.episodeNumber).toBe(1);
    expect(episodeLd.datePublished).toBe('2026-01-15T00:00:00.000Z');
    expect(episodeLd.timeRequired).toBe('PT38M45S');
    expect(episodeLd.associatedMedia).toEqual({
      '@type': 'MediaObject',
      contentUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/ep-001.m4a',
      encodingFormat: 'audio/x-m4a',
    });
    expect(episodeLd.partOfSeries).toEqual({
      '@type': 'PodcastSeries',
      name: 'Cloud Casters',
      url: 'https://cloudcasters.org',
    });
  });

  it('defaults associatedMedia encodingFormat to audio/mpeg when audioMimeType is omitted', () => {
    const episodeLd = buildPodcastEpisodeJsonLd({
      locale: 'pt-br',
      title: 'Episódio Padrão',
      description: 'Resumo.',
      episodeNumber: 2,
      pubDate: new Date('2026-02-01T00:00:00.000Z'),
      episodeUrl: 'https://cloudcasters.org/episodios/ep-002/',
      coverImage: '/images/podcast-cover.png',
      audioUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/ep-002.mp3',
    });

    expect(episodeLd.associatedMedia).toEqual({
      '@type': 'MediaObject',
      contentUrl: 'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/ep-002.mp3',
      encodingFormat: 'audio/mpeg',
    });
  });
});
