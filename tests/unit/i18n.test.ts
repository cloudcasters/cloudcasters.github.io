import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALE_BCP47, SUPPORTED_LOCALES, i18nConfig } from '../../src/i18n/config';
import { en } from '../../src/i18n/en';
import { ptBr } from '../../src/i18n/pt-br';
import {
  formatDurationFromSeconds,
  formatEpisodeDate,
  getEpisodePath,
  getPagePath,
  isLocale,
  t,
} from '../../src/i18n/utils';

describe('i18n (src/i18n/*)', () => {
  describe('config and key parity', () => {
    it('configures pt-br as default locale with en ready and switcher hidden for v1', () => {
      expect(DEFAULT_LOCALE).toBe('pt-br');
      expect(SUPPORTED_LOCALES).toEqual(['pt-br', 'en']);
      expect(LOCALE_BCP47['pt-br']).toBe('pt-BR');
      expect(LOCALE_BCP47.en).toBe('en-US');
      expect(i18nConfig.showSwitcher).toBe(false);
    });

    it('has 100% key parity between pt-br and en dictionaries with non-empty values', () => {
      const ptKeys = Object.keys(ptBr).sort();
      const enKeys = Object.keys(en).sort();

      expect(enKeys).toEqual(ptKeys);

      for (const key of ptKeys) {
        expect(ptBr[key as keyof typeof ptBr].trim().length).toBeGreaterThan(0);
        expect(en[key as keyof typeof en].trim().length).toBeGreaterThan(0);
      }
    });

    it('keeps English hero studio image alt text aligned with cool ocean-blue lighting', () => {
      expect(en['home.heroImageAlt']).not.toMatch(/warm amber/i);
      expect(en['home.heroImageAlt']).toMatch(/ocean-blue/i);
    });

    it('validates supported locale strings via isLocale', () => {
      expect(isLocale('pt-br')).toBe(true);
      expect(isLocale('en')).toBe(true);
      expect(isLocale('es')).toBe(false);
      expect(isLocale(null)).toBe(false);
    });
  });

  describe('translation helper t()', () => {
    it('resolves pt-br and en translations accurately', () => {
      expect(t('pt-br', 'nav.episodes')).toBe('Episódios');
      expect(t('en', 'nav.episodes')).toBe('Episodes');
    });

    it('interpolates named variables into translated templates', () => {
      expect(t('pt-br', 'episode.numberLabel', { number: 12 })).toBe('Episódio #12');
      expect(t('en', 'episode.numberLabel', { number: 12 })).toBe('Episode #12');
    });
  });

  describe('localized route helpers', () => {
    it('builds unprefixed pt-br routes and /en-prefixed English routes', () => {
      expect(getPagePath('pt-br', 'home')).toBe('/');
      expect(getPagePath('pt-br', 'episodes')).toBe('/episodios/');
      expect(getPagePath('pt-br', 'about')).toBe('/sobre/');
      expect(getPagePath('pt-br', 'privacy')).toBe('/privacidade/');

      expect(getPagePath('en', 'home')).toBe('/en/');
      expect(getPagePath('en', 'episodes')).toBe('/en/episodes/');
      expect(getPagePath('en', 'about')).toBe('/en/about/');
      expect(getPagePath('en', 'privacy')).toBe('/en/privacy/');
    });

    it('builds localized episode detail paths', () => {
      expect(getEpisodePath('pt-br', 'ep-001-cloud')).toBe('/episodios/ep-001-cloud/');
      expect(getEpisodePath('en', 'ep-001-cloud')).toBe('/en/episodes/ep-001-cloud/');
    });
  });

  describe('date and duration formatters', () => {
    it('formats dates using UTC in the requested locale', () => {
      const date = new Date('2026-03-15T00:00:00.000Z');
      const ptFormatted = formatEpisodeDate('pt-br', date);
      const enFormatted = formatEpisodeDate('en', date);

      expect(ptFormatted).toContain('2026');
      expect(ptFormatted).toContain('15');
      expect(enFormatted).toContain('2026');
      expect(enFormatted).toContain('15');
    });

    it('formats seconds into MM:SS or H:MM:SS and handles invalid/negative inputs safely', () => {
      expect(formatDurationFromSeconds(0)).toBe('00:00');
      expect(formatDurationFromSeconds(-42)).toBe('00:00');
      expect(formatDurationFromSeconds(Number.NaN)).toBe('00:00');
      expect(formatDurationFromSeconds(Number.POSITIVE_INFINITY)).toBe('00:00');
      expect(formatDurationFromSeconds(65)).toBe('01:05');
      expect(formatDurationFromSeconds(3665)).toBe('1:01:05');
    });
  });
});
