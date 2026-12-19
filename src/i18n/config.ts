export const SUPPORTED_LOCALES = ['pt-br', 'en'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'pt-br';

export const LOCALE_BCP47: Record<Locale, string> = {
  'pt-br': 'pt-BR',
  en: 'en-US',
};

export const LOCALE_OG: Record<Locale, string> = {
  'pt-br': 'pt_BR',
  en: 'en_US',
};

export const i18nConfig = {
  defaultLocale: DEFAULT_LOCALE,
  locales: SUPPORTED_LOCALES,
  showSwitcher: false,
} as const;
