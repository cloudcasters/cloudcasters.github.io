import { LOCALE_BCP47, SUPPORTED_LOCALES, type Locale } from './config';
import { en } from './en';
import { ptBr, type TranslationKey } from './pt-br';

export type PageKey = 'home' | 'episodes' | 'about' | 'privacy';

const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  'pt-br': ptBr,
  en,
};

const pagePaths: Record<Locale, Record<PageKey, string>> = {
  'pt-br': {
    home: '/',
    episodes: '/episodios/',
    about: '/sobre/',
    privacy: '/privacidade/',
  },
  en: {
    home: '/en/',
    episodes: '/en/episodes/',
    about: '/en/about/',
    privacy: '/en/privacy/',
  },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function t(
  locale: Locale,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const template = dictionaries[locale][key];
  if (!vars) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const replacement = vars[name];
    return replacement !== undefined ? String(replacement) : match;
  });
}

export function getPagePath(locale: Locale, page: PageKey): string {
  return pagePaths[locale][page];
}

export function getEpisodePath(locale: Locale, slug: string): string {
  return `${pagePaths[locale].episodes}${slug}/`;
}

export function formatEpisodeDate(locale: Locale, date: Date): string {
  return new Intl.DateTimeFormat(LOCALE_BCP47[locale], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDurationFromSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '00:00';
  }

  const wholeSeconds = Math.floor(totalSeconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }

  return `${pad(minutes)}:${pad(seconds)}`;
}
