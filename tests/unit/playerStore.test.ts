import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PERSIST_THROTTLE_MS,
  createPlayerStore,
  type PlayerTelemetryEvent,
} from '../../src/lib/playerStore';
import {
  MAX_STORED_EPISODE_POSITIONS,
  createDefaultPlayerState,
  getPlayerState,
  resetMemoryStorageFallback,
  setPlayerState,
  type ActiveEpisodeSnapshot,
} from '../../src/lib/storage';

const ep1: ActiveEpisodeSnapshot = {
  slug: 'ep-001-bem-vindo',
  episodeNumber: 1,
  title: 'Bem-vindo ao Cloud Casters',
  audioUrl: 'https://cdn.example.com/ep-001.mp3',
  coverImage: '/images/podcast-cover.svg',
  episodePath: '/episodios/ep-001-bem-vindo/',
};

const ep2: ActiveEpisodeSnapshot = {
  slug: 'ep-002-arquitetura',
  episodeNumber: 2,
  title: 'Arquitetura Cloud-Native',
  audioUrl: 'https://cdn.example.com/ep-002.mp3',
  coverImage: '/images/podcast-cover.svg',
  episodePath: '/episodios/ep-002-arquitetura/',
};

describe('playerStore (src/lib/playerStore.ts)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStorageFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('hydration and initial state', () => {
    it('hydrates from persisted cc-player-state including saved resume position', () => {
      setPlayerState({
        version: 1,
        activeEpisode: ep1,
        playbackRate: 1.5,
        volume: 0.6,
        muted: true,
        isMinimized: true,
        positions: {
          [ep1.slug]: {
            currentTimeSec: 120,
            durationSec: 600,
            completed: false,
            updatedAt: '2026-12-19T12:00:00.000Z',
          },
        },
      });

      const store = createPlayerStore();
      const snap = store.getSnapshot();

      expect(snap.activeEpisode).toEqual(ep1);
      expect(snap.isPlaying).toBe(false);
      expect(snap.playbackRate).toBe(1.5);
      expect(snap.volume).toBe(0.6);
      expect(snap.muted).toBe(true);
      expect(snap.isMinimized).toBe(true);
      expect(snap.currentTimeSec).toBe(120);
      expect(snap.durationSec).toBe(600);
    });

    it('restarts hydrated currentTimeSec at 0 if the active episode was completed', () => {
      setPlayerState({
        version: 1,
        activeEpisode: ep1,
        playbackRate: 1,
        volume: 1,
        muted: false,
        isMinimized: false,
        positions: {
          [ep1.slug]: {
            currentTimeSec: 595,
            durationSec: 600,
            completed: true,
            updatedAt: '2026-12-19T12:00:00.000Z',
          },
        },
      });

      const store = createPlayerStore();
      expect(store.getSnapshot().currentTimeSec).toBe(0);
    });
  });

  describe('resume, completion reset, and playback controls', () => {
    it('resumes an in-progress episode clamped below durationSec - 2 and resets completed ones to 0', () => {
      setPlayerState({
        ...createDefaultPlayerState(),
        positions: {
          [ep1.slug]: {
            currentTimeSec: 599,
            durationSec: 600,
            completed: false,
            updatedAt: '2026-12-19T12:00:00.000Z',
          },
          [ep2.slug]: {
            currentTimeSec: 595,
            durationSec: 600,
            completed: true,
            updatedAt: '2026-12-19T12:05:00.000Z',
          },
        },
      });

      const store = createPlayerStore();

      expect(store.getResumeTime(ep1.slug, 600)).toBe(598);
      expect(store.getResumeTime(ep1.slug, 0)).toBe(599);
      expect(store.getResumeTime(ep2.slug, 600)).toBe(0);
      expect(store.getResumeTime('unknown-slug', 600)).toBe(0);
    });

    it('starts playback, unminimizes, toggles play/pause on same episode, and persists immediately', () => {
      const store = createPlayerStore();

      store.playEpisode(ep1, 'hero');
      expect(store.getSnapshot().activeEpisode).toEqual(ep1);
      expect(store.getSnapshot().isPlaying).toBe(true);
      expect(store.getSnapshot().isLoading).toBe(true);
      expect(getPlayerState().activeEpisode).toEqual(ep1);

      store.toggleEpisode(ep1, 'card');
      expect(store.getSnapshot().isPlaying).toBe(false);

      store.toggleEpisode(ep1, 'card');
      expect(store.getSnapshot().isPlaying).toBe(true);

      store.toggleEpisode(ep2, 'detail');
      expect(store.getSnapshot().activeEpisode).toEqual(ep2);
      expect(store.getSnapshot().isPlaying).toBe(true);
    });

    it('cycles playback rate (1 -> 1.25 -> 1.5 -> 2 -> 1), clamps volume/seek, and skips by delta', () => {
      const store = createPlayerStore();
      store.playEpisode(ep1, 'detail');
      store.updateTime(50, 300, 10_000);

      expect(store.cyclePlaybackRate()).toBe(1.25);
      expect(store.cyclePlaybackRate()).toBe(1.5);
      expect(store.cyclePlaybackRate()).toBe(2);
      expect(store.cyclePlaybackRate()).toBe(1);
      expect(getPlayerState().playbackRate).toBe(1);

      store.setVolume(1.5);
      expect(store.getSnapshot().volume).toBe(1);
      store.setVolume(-0.2);
      expect(store.getSnapshot().volume).toBe(0);
      expect(store.getSnapshot().muted).toBe(true);
      store.setVolume(0.5);
      expect(store.getSnapshot().muted).toBe(false);
      store.toggleMute();
      expect(store.getSnapshot().muted).toBe(true);

      store.skipBy(-15);
      expect(store.getSnapshot().currentTimeSec).toBe(35);
      store.skipBy(-100);
      expect(store.getSnapshot().currentTimeSec).toBe(0);
      store.skipBy(500);
      expect(store.getSnapshot().currentTimeSec).toBe(300);

      // Edge cases: NaN seek, unknown duration, invalid playbackRate
      store.seekTo(Number.NaN);
      expect(store.getSnapshot().currentTimeSec).toBe(0);
      store.setPlaybackRate(99 as 1);
      expect(store.getSnapshot().playbackRate).toBe(1);
      store.updateTime(12, 0, 20_000);
      expect(store.getSnapshot().currentTimeSec).toBe(12);
    });

    it('marks episode completed within last 10 seconds or on ended and resets on replay', () => {
      const store = createPlayerStore();
      store.playEpisode(ep1, 'hero');
      store.updateTime(291, 300, 10_000);
      store.persistNow();

      expect(getPlayerState().positions[ep1.slug]?.completed).toBe(true);

      store.markEnded();
      expect(store.getSnapshot().isPlaying).toBe(false);
      expect(getPlayerState().positions[ep1.slug]?.completed).toBe(true);

      store.playEpisode(ep1, 'player');
      expect(store.getSnapshot().currentTimeSec).toBe(0);
    });

    it('handles error, retry, minimize, and close transitions cleanly', () => {
      const store = createPlayerStore();
      store.playEpisode(ep1, 'hero');

      store.setError(true);
      expect(store.getSnapshot().hasError).toBe(true);
      expect(store.getSnapshot().isPlaying).toBe(false);
      expect(store.getSnapshot().isLoading).toBe(false);

      store.retry();
      expect(store.getSnapshot().hasError).toBe(false);
      expect(store.getSnapshot().isPlaying).toBe(true);
      expect(store.getSnapshot().isLoading).toBe(true);

      store.setMinimized(true);
      expect(store.getSnapshot().isMinimized).toBe(true);
      expect(getPlayerState().isMinimized).toBe(true);

      store.close();
      expect(store.getSnapshot().activeEpisode).toBeNull();
      expect(store.getSnapshot().isPlaying).toBe(false);
      expect(getPlayerState().activeEpisode).toBeNull();

      // Safe no-ops when no episode is active
      store.resume();
      store.togglePlayPause();
      store.retry();
      store.markEnded();
      store.pause();
      expect(store.getSnapshot().activeEpisode).toBeNull();
    });

    it('notifies subscribers on state changes and supports togglePlayPause and setLoading', () => {
      const store = createPlayerStore();
      const snapshots: boolean[] = [];
      const unsub = store.subscribe((snap) => snapshots.push(snap.isPlaying));

      store.playEpisode(ep1, 'hero');
      store.setLoading(false);
      store.setLoading(false); // idempotent no-op
      store.togglePlayPause('player');
      store.togglePlayPause('player');
      unsub();

      expect(snapshots).toEqual([true, true, false, true]);
    });
  });

  describe('throttled persistence, 200-entry LRU, and quartile milestones', () => {
    it('throttles localStorage writes to once every 5 seconds during timeupdate', () => {
      const store = createPlayerStore();
      store.playEpisode(ep1, 'hero');

      // Spy on the Storage prototype (not the window.localStorage WebIDL Proxy instance,
      // where defineProperty writes a named storage key under jsdom on Node 22).
      const storageProto = Object.getPrototypeOf(window.localStorage) as Storage;
      const setItemSpy = vi.spyOn(storageProto, 'setItem');
      setItemSpy.mockClear();

      store.updateTime(10, 400, 1_000);
      store.updateTime(12, 400, 3_000);
      store.updateTime(14, 400, 5_999);
      expect(setItemSpy).toHaveBeenCalledTimes(1);
      expect(getPlayerState().positions[ep1.slug]?.currentTimeSec).toBe(10);

      store.updateTime(16, 400, 1_000 + PERSIST_THROTTLE_MS);
      expect(setItemSpy).toHaveBeenCalledTimes(2);
      expect(getPlayerState().positions[ep1.slug]?.currentTimeSec).toBe(16);
      expect(window.localStorage.getItem('setItem')).toBeNull();
    });

    it('emits each quartile milestone (25, 50, 75, 100) at most once per episode playback session', () => {
      const events: PlayerTelemetryEvent[] = [];
      const store = createPlayerStore();
      const unsub = store.onTelemetry((event) => events.push(event));

      store.playEpisode(ep1, 'hero');
      store.updateTime(100, 400, 10_000); // 25%
      store.updateTime(120, 400, 16_000); // still 30% -> no duplicate 25
      store.updateTime(210, 400, 22_000); // 52.5% -> 50
      store.updateTime(310, 400, 28_000); // 77.5% -> 75
      store.updateTime(396, 400, 34_000); // 99% -> completed / 100
      store.markEnded(); // already emitted 100 -> no duplicate

      unsub();

      const milestones = events
        .filter(
          (e): e is Extract<PlayerTelemetryEvent, { type: 'progress' }> => e.type === 'progress',
        )
        .map((e) => e.milestone);
      expect(milestones).toEqual([25, 50, 75, 100]);
    });

    it('prunes stored positions to at most 200 entries via storage LRU', () => {
      const positions = createDefaultPlayerState().positions;
      const base = Date.parse('2026-01-01T00:00:00.000Z');
      for (let i = 0; i < MAX_STORED_EPISODE_POSITIONS; i += 1) {
        positions[`ep-old-${String(i).padStart(3, '0')}`] = {
          currentTimeSec: 30,
          durationSec: 600,
          completed: false,
          updatedAt: new Date(base + i * 1_000).toISOString(),
        };
      }
      setPlayerState({ ...createDefaultPlayerState(), positions });

      const store = createPlayerStore();
      store.playEpisode(ep1, 'hero');
      store.updateTime(45, 600, 10_000);
      store.persistNow();

      const savedPositions = getPlayerState().positions;
      expect(Object.keys(savedPositions)).toHaveLength(MAX_STORED_EPISODE_POSITIONS);
      expect(savedPositions['ep-old-000']).toBeUndefined();
      expect(savedPositions[ep1.slug]?.currentTimeSec).toBe(45);
    });
  });

  describe('mutual Audio/Video pause coordination', () => {
    it('pauses audio when notifyVideoStarted is called and notifies video when audio starts', () => {
      const store = createPlayerStore();
      const audioStartedSpy = vi.fn();
      const unsub = store.onAudioStarted(audioStartedSpy);

      store.playEpisode(ep1, 'detail');
      expect(store.getSnapshot().isPlaying).toBe(true);
      expect(audioStartedSpy).toHaveBeenCalledTimes(1);

      store.notifyVideoStarted();
      expect(store.getSnapshot().isPlaying).toBe(false);

      store.resume('player');
      expect(store.getSnapshot().isPlaying).toBe(true);
      expect(audioStartedSpy).toHaveBeenCalledTimes(2);

      unsub();
    });
  });

  describe('atomic chapter playback via playEpisodeAt()', () => {
    it('activates an inactive episode at the requested chapter timestamp with pendingSeekSec set', () => {
      const store = createPlayerStore();
      const audioStartedSpy = vi.fn();
      const unsub = store.onAudioStarted(audioStartedSpy);

      store.playEpisodeAt(ep1, 330, 'detail');
      const snap = store.getSnapshot();

      expect(snap.activeEpisode).toEqual(ep1);
      expect(snap.isPlaying).toBe(true);
      expect(snap.currentTimeSec).toBe(330);
      expect(snap.pendingSeekSec).toBe(330);
      expect(snap.seekRequestId).toBeGreaterThan(0);
      expect(audioStartedSpy).toHaveBeenCalledTimes(1);
      expect(getPlayerState().positions[ep1.slug]?.currentTimeSec).toBe(330);
      expect(getPlayerState().positions[ep1.slug]?.completed).toBe(false);

      store.clearPendingSeek();
      expect(store.getSnapshot().pendingSeekSec).toBeNull();
      unsub();
    });

    it('seeks an already-completed or paused active episode to the chapter timestamp instead of resetting to 0', () => {
      const store = createPlayerStore();
      store.playEpisode(ep1, 'detail');
      store.updateTime(295, 300, 10_000);
      store.markEnded();
      expect(getPlayerState().positions[ep1.slug]?.completed).toBe(true);

      store.playEpisodeAt(ep1, 180, 'detail');
      const snap = store.getSnapshot();

      expect(snap.isPlaying).toBe(true);
      expect(snap.currentTimeSec).toBe(180);
      expect(snap.pendingSeekSec).toBe(180);
      expect(getPlayerState().positions[ep1.slug]?.completed).toBe(false);
    });

    it('clamps negative, NaN, and past-duration chapter timestamps safely', () => {
      const store = createPlayerStore();
      store.playEpisode(ep1, 'detail');
      store.updateTime(10, 300, 10_000);

      store.playEpisodeAt(ep1, -50, 'detail');
      expect(store.getSnapshot().currentTimeSec).toBe(0);

      store.playEpisodeAt(ep1, Number.NaN, 'detail');
      expect(store.getSnapshot().currentTimeSec).toBe(0);

      store.playEpisodeAt(ep1, 999, 'detail');
      expect(store.getSnapshot().currentTimeSec).toBe(300);
    });
  });
});
