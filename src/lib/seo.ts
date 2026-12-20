import { SITE } from '../data/site';
import { LOCALE_BCP47, type Locale } from '../i18n/config';

export interface EpisodeSeoInput {
  locale: Locale;
  title: string;
  description: string;
  episodeNumber: number;
  pubDate: Date;
  durationSeconds?: number;
  episodeUrl: string;
  coverImage: string;
  audioUrl: string;
  audioMimeType?: string;
}

export function toIsoDuration(seconds?: number): string | undefined {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return undefined;
  }

  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;

  let out = 'PT';
  if (hours > 0) out += `${hours}H`;
  if (minutes > 0) out += `${minutes}M`;
  if (secs > 0) out += `${secs}S`;

  return out === 'PT' ? undefined : out;
}

export function resolveAbsoluteUrl(pathOrUrl: string, siteUrl: string = SITE.siteUrl): string {
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const normalizedBase = siteUrl.replace(/\/+$/, '');
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${normalizedBase}${normalizedPath}`;
}

export function buildPodcastSeriesJsonLd(locale: Locale): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'PodcastSeries',
    name: SITE.name,
    description: SITE.description[locale],
    url: SITE.siteUrl,
    inLanguage: LOCALE_BCP47[locale],
    webFeed: SITE.rssFeedUrl,
    image: resolveAbsoluteUrl(SITE.defaultCoverImage),
  };
}

export function buildPodcastEpisodeJsonLd(input: EpisodeSeoInput): Record<string, unknown> {
  const timeRequired = toIsoDuration(input.durationSeconds);

  return {
    '@context': 'https://schema.org',
    '@type': 'PodcastEpisode',
    name: input.title,
    description: input.description,
    episodeNumber: input.episodeNumber,
    datePublished: input.pubDate.toISOString(),
    ...(timeRequired ? { timeRequired } : {}),
    url: input.episodeUrl,
    inLanguage: LOCALE_BCP47[input.locale],
    image: resolveAbsoluteUrl(input.coverImage),
    associatedMedia: {
      '@type': 'MediaObject',
      contentUrl: input.audioUrl,
      encodingFormat: input.audioMimeType ?? 'audio/mpeg',
    },
    partOfSeries: {
      '@type': 'PodcastSeries',
      name: SITE.name,
      url: SITE.siteUrl,
    },
  };
}
