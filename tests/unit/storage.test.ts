import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_STORED_EPISODE_POSITIONS,
  STORAGE_KEYS,
  clearConsent,
  createDefaultPlayerState,
  getConsent,
  getPlayerState,
  getTheme,
  parseActiveEpisodeSnapshot,
  resetMemoryStorageFallback,
  setConsent,
  setPlayerState,
  setTheme,
  subscribeConsentChange,
  subscribeThemeChange,
  type ActiveEpisodeSnapshot,
  type PlayerPersistedState,
} from '../../src/lib/storage';

const sampleEpisode: ActiveEpisodeSnapshot = {
  slug: 'ep-001-bem-vindo-ao-cloud-casters',
  episodeNumber: 1,
  title: 'Bem-vindo ao Cloud Casters',
  audioUrl: 'https://cdn.example.com/ep-001.mp3',
  coverImage: '/images/ep-001.jpg',
  episodePath: '/episodios/ep-001-bem-vindo-ao-cloud-casters/',
};

describe('storage (src/lib/storage.ts)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStorageFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('cc-theme', () => {
    it('defaults to dark when cc-theme is absent', () => {
      expect(getTheme()).toBe('dark');
    });

    it('persists and reads light and dark theme values', () => {
      setTheme('light');
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('light');
      expect(getTheme()).toBe('light');

      setTheme('dark');
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');
      expect(getTheme()).toBe('dark');
    });

    it('falls back to dark when cc-theme holds an invalid string', () => {
      window.localStorage.setItem(STORAGE_KEYS.theme, 'sepia');
      expect(getTheme()).toBe('dark');
    });
  });

  describe('cc-consent', () => {
    it('returns null when consent has not been recorded', () => {
      expect(getConsent()).toBeNull();
    });

    it('persists granted and denied consent records with version 1 and ISO timestamp', () => {
      const fixedDate = new Date('2026-12-19T15:30:00.000Z');
      const record = setConsent('granted', fixedDate);

      expect(record).toEqual({
        version: 1,
        analytics: 'granted',
        updatedAt: '2026-12-19T15:30:00.000Z',
      });
      expect(getConsent()).toEqual(record);

      const denied = setConsent('denied', fixedDate);
      expect(denied.analytics).toBe('denied');
      expect(getConsent()).toEqual(denied);
    });

    it('clears stored consent when clearConsent is called', () => {
      setConsent('granted');
      clearConsent();
      expect(getConsent()).toBeNull();
      expect(window.localStorage.getItem(STORAGE_KEYS.consent)).toBeNull();
    });

    it('returns null on corrupted JSON in cc-consent', () => {
      window.localStorage.setItem(STORAGE_KEYS.consent, '{not-valid-json');
      expect(getConsent()).toBeNull();
    });

    it('returns null when cc-consent parses to a non-object value', () => {
      window.localStorage.setItem(STORAGE_KEYS.consent, JSON.stringify(['granted']));
      expect(getConsent()).toBeNull();
    });

    it('returns null when consent schema version mismatches', () => {
      window.localStorage.setItem(
        STORAGE_KEYS.consent,
        JSON.stringify({
          version: 2,
          analytics: 'granted',
          updatedAt: '2026-12-19T15:30:00.000Z',
        }),
      );
      expect(getConsent()).toBeNull();
    });

    it('returns null when consent fields have invalid values', () => {
      window.localStorage.setItem(
        STORAGE_KEYS.consent,
        JSON.stringify({
          version: 1,
          analytics: 'maybe',
          updatedAt: '2026-12-19T15:30:00.000Z',
        }),
      );
      expect(getConsent()).toBeNull();

      window.localStorage.setItem(
        STORAGE_KEYS.consent,
        JSON.stringify({
          version: 1,
          analytics: 'granted',
          updatedAt: 'not-a-date',
        }),
      );
      expect(getConsent()).toBeNull();
    });
  });

  describe('cc-player-state', () => {
    it('returns a fresh default player state when cc-player-state is absent', () => {
      const state = getPlayerState();
      expect(state).toEqual(createDefaultPlayerState());
      expect(state).toEqual({
        version: 1,
        activeEpisode: null,
        playbackRate: 1,
        volume: 1,
        muted: false,
        isMinimized: false,
        positions: {},
      });
    });

    it('persists and restores a valid player state including episode positions', () => {
      const state: PlayerPersistedState = {
        version: 1,
        activeEpisode: sampleEpisode,
        playbackRate: 1.5,
        volume: 0.75,
        muted: false,
        isMinimized: true,
        positions: {
          [sampleEpisode.slug]: {
            currentTimeSec: 420.5,
            durationSec: 1800,
            completed: false,
            updatedAt: '2026-12-19T15:00:00.000Z',
          },
        },
      };

      setPlayerState(state);
      expect(getPlayerState()).toEqual(state);
    });

    it('resets to defaults on malformed JSON or mismatched version', () => {
      window.localStorage.setItem(STORAGE_KEYS.playerState, '<<<corrupt>>>');
      expect(getPlayerState()).toEqual(createDefaultPlayerState());

      window.localStorage.setItem(
        STORAGE_KEYS.playerState,
        JSON.stringify({ version: 99, playbackRate: 2 }),
      );
      expect(getPlayerState()).toEqual(createDefaultPlayerState());
    });

    it('sanitizes out-of-range volume, invalid playbackRate, and non-boolean flags', () => {
      window.localStorage.setItem(
        STORAGE_KEYS.playerState,
        JSON.stringify({
          version: 1,
          activeEpisode: null,
          playbackRate: 3.5,
          volume: 1.8,
          muted: 'yes',
          isMinimized: 1,
          positions: {},
        }),
      );

      expect(getPlayerState()).toEqual({
        version: 1,
        activeEpisode: null,
        playbackRate: 1,
        volume: 1,
        muted: false,
        isMinimized: false,
        positions: {},
      });

      window.localStorage.setItem(
        STORAGE_KEYS.playerState,
        JSON.stringify({
          version: 1,
          activeEpisode: null,
          playbackRate: 1.25,
          volume: -0.5,
          muted: true,
          isMinimized: false,
          positions: {},
        }),
      );

      expect(getPlayerState().volume).toBe(0);
      expect(getPlayerState().playbackRate).toBe(1.25);
      expect(getPlayerState().muted).toBe(true);
    });

    it('drops corrupt activeEpisode and corrupt position entries while preserving valid ones', () => {
      window.localStorage.setItem(
        STORAGE_KEYS.playerState,
        JSON.stringify({
          version: 1,
          activeEpisode: { slug: '', episodeNumber: -1 },
          playbackRate: 1,
          volume: Number.NaN,
          muted: false,
          isMinimized: false,
          positions: {
            'ep-valid': {
              currentTimeSec: 120,
              durationSec: 600,
              completed: false,
              updatedAt: '2026-12-19T12:00:00.000Z',
            },
            'ep-negative-time': {
              currentTimeSec: -5,
              durationSec: 600,
              completed: false,
              updatedAt: '2026-12-19T12:00:00.000Z',
            },
            'ep-bad-duration': {
              currentTimeSec: 10,
              durationSec: -10,
              completed: false,
              updatedAt: '2026-12-19T12:00:00.000Z',
            },
            'ep-bad-date': {
              currentTimeSec: 10,
              durationSec: 100,
              completed: false,
              updatedAt: 'invalid',
            },
            'ep-null': null,
          },
        }),
      );

      const state = getPlayerState();
      expect(state.activeEpisode).toBeNull();
      expect(state.volume).toBe(1);
      expect(Object.keys(state.positions)).toEqual(['ep-valid']);
    });

    it('sanitizes non-object positions and blank episode slugs to empty object', () => {
      window.localStorage.setItem(
        STORAGE_KEYS.playerState,
        JSON.stringify({
          version: 1,
          activeEpisode: null,
          playbackRate: 1,
          volume: 1,
          muted: false,
          isMinimized: false,
          positions: ['not-a-map'],
        }),
      );
      expect(getPlayerState().positions).toEqual({});

      window.localStorage.setItem(
        STORAGE_KEYS.playerState,
        JSON.stringify({
          version: 1,
          activeEpisode: null,
          playbackRate: 1,
          volume: 1,
          muted: false,
          isMinimized: false,
          positions: {
            '   ': {
              currentTimeSec: 10,
              durationSec: 100,
              completed: false,
              updatedAt: '2026-12-19T12:00:00.000Z',
            },
          },
        }),
      );
      expect(getPlayerState().positions).toEqual({});
    });

    it('prunes positions to at most 200 entries by evicting oldest updatedAt timestamps', () => {
      const positions: PlayerPersistedState['positions'] = {};
      const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

      for (let i = 0; i < MAX_STORED_EPISODE_POSITIONS + 5; i += 1) {
        positions[`ep-${String(i).padStart(3, '0')}`] = {
          currentTimeSec: i,
          durationSec: 1000,
          completed: false,
          updatedAt: new Date(baseTime + i * 60_000).toISOString(),
        };
      }

      const saved = setPlayerState({
        ...createDefaultPlayerState(),
        positions,
      });

      const slugs = Object.keys(saved.positions);
      expect(slugs).toHaveLength(MAX_STORED_EPISODE_POSITIONS);
      expect(saved.positions['ep-000']).toBeUndefined();
      expect(saved.positions['ep-004']).toBeUndefined();
      expect(saved.positions['ep-005']).toBeDefined();
      expect(saved.positions['ep-204']).toBeDefined();
    });
  });

  describe('storage error resilience (private browsing & quota limits)', () => {
    it('falls back to in-memory storage when localStorage throws SecurityError', () => {
      const storageProto = Object.getPrototypeOf(window.localStorage) as Storage;
      const getItemSpy = vi.spyOn(storageProto, 'getItem').mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      const setItemSpy = vi.spyOn(storageProto, 'setItem').mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      const removeItemSpy = vi.spyOn(storageProto, 'removeItem').mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });

      expect(getTheme()).toBe('dark');
      setTheme('light');
      expect(getTheme()).toBe('light');

      const consent = setConsent('granted', new Date('2026-12-19T10:00:00.000Z'));
      expect(getConsent()).toEqual(consent);
      clearConsent();
      expect(getConsent()).toBeNull();

      setPlayerState({
        ...createDefaultPlayerState(),
        activeEpisode: sampleEpisode,
        playbackRate: 2,
      });
      expect(getPlayerState().activeEpisode).toEqual(sampleEpisode);
      expect(getPlayerState().playbackRate).toBe(2);

      expect(getItemSpy).toHaveBeenCalled();
      expect(setItemSpy).toHaveBeenCalled();
      expect(removeItemSpy).toHaveBeenCalled();
    });

    it('falls back to in-memory storage when setItem throws QuotaExceededError', () => {
      const storageProto = Object.getPrototypeOf(window.localStorage) as Storage;
      const setItemSpy = vi.spyOn(storageProto, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      expect(() => setTheme('light')).not.toThrow();
      expect(getTheme()).toBe('light');
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBeNull();

      expect(() =>
        setPlayerState({
          ...createDefaultPlayerState(),
          playbackRate: 1.5,
        }),
      ).not.toThrow();
      expect(getPlayerState().playbackRate).toBe(1.5);
      expect(setItemSpy).toHaveBeenCalled();
    });

    it('intercepts localStorage writes via Storage prototype without creating named storage keys', () => {
      const storageProto = Object.getPrototypeOf(window.localStorage) as Storage;
      const setItemSpy = vi.spyOn(storageProto, 'setItem');

      setTheme('dark');

      expect(setItemSpy).toHaveBeenCalledWith(STORAGE_KEYS.theme, 'dark');
      expect(window.localStorage.getItem('setItem')).toBeNull();
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');
    });

    it('handles throwing window.localStorage getter without crashing', () => {
      const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('Access denied', 'SecurityError');
        },
      });

      try {
        expect(getTheme()).toBe('dark');
        setTheme('light');
        expect(getTheme()).toBe('light');
      } finally {
        if (originalDescriptor) {
          Object.defineProperty(window, 'localStorage', originalDescriptor);
        }
      }
    });

    it('returns safe defaults and no-op unsubscribers when window is undefined (SSR)', () => {
      vi.stubGlobal('window', undefined);
      try {
        expect(getTheme()).toBe('dark');
        setTheme('light');
        expect(getTheme()).toBe('light');
        clearConsent();
        expect(getConsent()).toBeNull();

        const unsubTheme = subscribeThemeChange(() => {});
        const unsubConsent = subscribeConsentChange(() => {});
        expect(() => unsubTheme()).not.toThrow();
        expect(() => unsubConsent()).not.toThrow();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('cross-tab storage event subscriptions', () => {
    it('notifies theme subscribers on cc-theme storage events and stops after unsubscribe', () => {
      const received: string[] = [];
      const unsubscribe = subscribeThemeChange((theme) => received.push(theme));

      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.theme, newValue: 'light' }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.theme, newValue: 'invalid' }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'unrelated-key', newValue: 'light' }),
      );
      window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }));

      unsubscribe();
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.theme, newValue: 'light' }),
      );

      expect(received).toEqual(['light', 'dark', 'dark']);
    });

    it('notifies consent subscribers on cc-consent storage events and stops after unsubscribe', () => {
      const received: Array<ReturnType<typeof getConsent>> = [];
      const unsubscribe = subscribeConsentChange((consent) => received.push(consent));

      const validRecord = {
        version: 1 as const,
        analytics: 'granted' as const,
        updatedAt: '2026-12-19T15:30:00.000Z',
      };

      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEYS.consent,
          newValue: JSON.stringify(validRecord),
        }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEYS.consent,
          newValue: 'corrupt',
        }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.theme, newValue: 'dark' }),
      );
      window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }));

      unsubscribe();
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEYS.consent,
          newValue: JSON.stringify(validRecord),
        }),
      );

      expect(received).toEqual([validRecord, null, null]);
    });
  });

  describe('parseActiveEpisodeSnapshot security boundary', () => {
    it('rejects javascript:, data:, and protocol-relative or off-origin episodePath payloads', () => {
      expect(parseActiveEpisodeSnapshot(sampleEpisode)).toEqual(sampleEpisode);
      expect(
        parseActiveEpisodeSnapshot({ ...sampleEpisode, episodePath: 'javascript:alert(1)' }),
      ).toBeNull();
      expect(
        parseActiveEpisodeSnapshot({ ...sampleEpisode, episodePath: 'https://evil.example/phish' }),
      ).toBeNull();
      expect(
        parseActiveEpisodeSnapshot({ ...sampleEpisode, episodePath: '//evil.example/phish' }),
      ).toBeNull();
      expect(
        parseActiveEpisodeSnapshot({ ...sampleEpisode, audioUrl: 'javascript:alert(1)' }),
      ).toBeNull();
      expect(
        parseActiveEpisodeSnapshot({ ...sampleEpisode, coverImage: 'data:text/html,<script>' }),
      ).toBeNull();
    });
  });
});
