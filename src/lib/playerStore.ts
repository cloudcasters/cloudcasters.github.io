import {
  getPlayerState,
  setPlayerState,
  type ActiveEpisodeSnapshot,
  type EpisodePlaybackProgress,
  type PlaybackRate,
  type PlayerPersistedState,
} from './storage';

export const PERSIST_THROTTLE_MS = 5_000;
export const COMPLETION_THRESHOLD_SEC = 10;
export const RESUME_END_MARGIN_SEC = 2;

const PLAYBACK_RATES: readonly PlaybackRate[] = [1, 1.25, 1.5, 2];
const PROGRESS_MILESTONES = [25, 50, 75, 100] as const;

export type PlaySourceSurface = 'hero' | 'card' | 'detail' | 'player';
export type ProgressMilestone = (typeof PROGRESS_MILESTONES)[number];

export type PlayerTelemetryEvent =
  | {
      type: 'play';
      episodeSlug: string;
      episodeNumber: number;
      sourceSurface: PlaySourceSurface;
    }
  | {
      type: 'pause';
      episodeSlug: string;
      currentTimeSec: number;
      percentComplete: number;
    }
  | {
      type: 'progress';
      episodeSlug: string;
      milestone: ProgressMilestone;
    }
  | {
      type: 'speed_change';
      episodeSlug: string;
      playbackRate: PlaybackRate;
    };

export interface PlayerSnapshot {
  activeEpisode: ActiveEpisodeSnapshot | null;
  isPlaying: boolean;
  isLoading: boolean;
  hasError: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackRate: PlaybackRate;
  volume: number;
  muted: boolean;
  isMinimized: boolean;
  positions: Record<string, EpisodePlaybackProgress>;
  lastSourceSurface: PlaySourceSurface;
  seekRequestId: number;
  retryRequestId: number;
  pendingSeekSec: number | null;
}

export interface PlayerStore {
  getSnapshot(): PlayerSnapshot;
  subscribe(listener: (snapshot: PlayerSnapshot) => void): () => void;
  onAudioStarted(listener: () => void): () => void;
  onTelemetry(listener: (event: PlayerTelemetryEvent) => void): () => void;
  getResumeTime(slug: string, durationSec: number): number;
  playEpisode(episode: ActiveEpisodeSnapshot, sourceSurface: PlaySourceSurface): void;
  playEpisodeAt(
    episode: ActiveEpisodeSnapshot,
    startTimeSec: number,
    sourceSurface: PlaySourceSurface,
  ): void;
  clearPendingSeek(): void;
  toggleEpisode(episode: ActiveEpisodeSnapshot, sourceSurface: PlaySourceSurface): void;
  resume(sourceSurface?: PlaySourceSurface): void;
  pause(): void;
  togglePlayPause(sourceSurface?: PlaySourceSurface): void;
  seekTo(seconds: number): void;
  skipBy(deltaSeconds: number): void;
  setPlaybackRate(rate: PlaybackRate): void;
  cyclePlaybackRate(): PlaybackRate;
  setVolume(volume: number): void;
  toggleMute(): void;
  setMinimized(minimized: boolean): void;
  setLoading(loading: boolean): void;
  setError(hasError: boolean): void;
  retry(): void;
  updateTime(currentTimeSec: number, durationSec: number, nowMs?: number): void;
  markEnded(): void;
  notifyVideoStarted(): void;
  persistNow(): void;
  close(): void;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function isCompleted(currentTimeSec: number, durationSec: number): boolean {
  return durationSec > 0 && currentTimeSec >= Math.max(0, durationSec - COMPLETION_THRESHOLD_SEC);
}

function computeResumeSeconds(
  saved: EpisodePlaybackProgress | undefined,
  durationSec: number,
): number {
  if (!saved || saved.completed) {
    return 0;
  }
  if (durationSec > 0) {
    return clamp(saved.currentTimeSec, 0, Math.max(0, durationSec - RESUME_END_MARGIN_SEC));
  }
  return Math.max(0, saved.currentTimeSec);
}

export function createPlayerStore(): PlayerStore {
  const persisted = getPlayerState();
  const initialSaved = persisted.activeEpisode
    ? persisted.positions[persisted.activeEpisode.slug]
    : undefined;
  const initialDuration = initialSaved?.durationSec ?? 0;

  let state: PlayerSnapshot = {
    activeEpisode: persisted.activeEpisode,
    isPlaying: false,
    isLoading: false,
    hasError: false,
    currentTimeSec: computeResumeSeconds(initialSaved, initialDuration),
    durationSec: initialDuration,
    playbackRate: persisted.playbackRate,
    volume: persisted.volume,
    muted: persisted.muted,
    isMinimized: persisted.isMinimized,
    positions: { ...persisted.positions },
    lastSourceSurface: 'player',
    seekRequestId: 0,
    retryRequestId: 0,
    pendingSeekSec: null,
  };

  let lastTimePersistMs = 0;
  let emittedMilestones = new Set<ProgressMilestone>();

  const stateListeners = new Set<(snapshot: PlayerSnapshot) => void>();
  const audioStartedListeners = new Set<() => void>();
  const telemetryListeners = new Set<(event: PlayerTelemetryEvent) => void>();

  function emitState(): void {
    const snapshot = { ...state, positions: { ...state.positions } };
    stateListeners.forEach((listener) => listener(snapshot));
  }

  function emitAudioStarted(): void {
    audioStartedListeners.forEach((listener) => listener());
  }

  function emitTelemetry(event: PlayerTelemetryEvent): void {
    telemetryListeners.forEach((listener) => listener(event));
  }

  function buildPersistedState(): PlayerPersistedState {
    const positions = { ...state.positions };
    if (state.activeEpisode) {
      positions[state.activeEpisode.slug] = {
        currentTimeSec: state.currentTimeSec,
        durationSec: state.durationSec,
        completed: isCompleted(state.currentTimeSec, state.durationSec),
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      version: 1,
      activeEpisode: state.activeEpisode,
      playbackRate: state.playbackRate,
      volume: state.volume,
      muted: state.muted,
      isMinimized: state.isMinimized,
      positions,
    };
  }

  function persist(): void {
    const saved = setPlayerState(buildPersistedState());
    state = { ...state, positions: saved.positions };
  }

  function emitReachedMilestones(slug: string, currentTimeSec: number, durationSec: number): void {
    if (durationSec <= 0) {
      return;
    }

    const percent = (currentTimeSec / durationSec) * 100;
    const completed = isCompleted(currentTimeSec, durationSec);

    for (const milestone of PROGRESS_MILESTONES) {
      if (emittedMilestones.has(milestone)) {
        continue;
      }
      const crossed = milestone === 100 ? completed || percent >= 100 : percent >= milestone;
      if (crossed) {
        emittedMilestones.add(milestone);
        emitTelemetry({ type: 'progress', episodeSlug: slug, milestone });
      }
    }
  }

  function pauseInternal(emitEvent: boolean): void {
    if (!state.isPlaying) {
      return;
    }
    state = { ...state, isPlaying: false, isLoading: false };
    persist();
    if (emitEvent && state.activeEpisode) {
      const percentComplete =
        state.durationSec > 0
          ? Math.round(clamp((state.currentTimeSec / state.durationSec) * 100, 0, 100))
          : 0;
      emitTelemetry({
        type: 'pause',
        episodeSlug: state.activeEpisode.slug,
        currentTimeSec: Math.round(state.currentTimeSec),
        percentComplete,
      });
    }
    emitState();
  }

  return {
    getSnapshot(): PlayerSnapshot {
      return { ...state, positions: { ...state.positions } };
    },

    subscribe(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },

    onAudioStarted(listener) {
      audioStartedListeners.add(listener);
      return () => audioStartedListeners.delete(listener);
    },

    onTelemetry(listener) {
      telemetryListeners.add(listener);
      return () => telemetryListeners.delete(listener);
    },

    getResumeTime(slug, durationSec) {
      return computeResumeSeconds(state.positions[slug], durationSec);
    },

    playEpisode(episode, sourceSurface) {
      const isSameEpisode = state.activeEpisode?.slug === episode.slug;
      const saved = state.positions[episode.slug];
      const nextDuration = isSameEpisode ? state.durationSec : (saved?.durationSec ?? 0);
      const shouldRestart = Boolean(saved?.completed);
      const nextTime = isSameEpisode
        ? shouldRestart
          ? 0
          : state.currentTimeSec
        : computeResumeSeconds(saved, nextDuration);

      if (!isSameEpisode || shouldRestart) {
        emittedMilestones = new Set<ProgressMilestone>();
        lastTimePersistMs = 0;
      }

      const positions = { ...state.positions };
      if (shouldRestart && saved) {
        positions[episode.slug] = {
          ...saved,
          currentTimeSec: 0,
          completed: false,
          updatedAt: new Date().toISOString(),
        };
      }

      state = {
        ...state,
        activeEpisode: episode,
        isPlaying: true,
        isLoading: !isSameEpisode || state.hasError,
        hasError: false,
        isMinimized: false,
        currentTimeSec: nextTime,
        durationSec: nextDuration,
        positions,
        lastSourceSurface: sourceSurface,
        seekRequestId: shouldRestart ? state.seekRequestId + 1 : state.seekRequestId,
        pendingSeekSec: null,
      };

      persist();
      emitAudioStarted();
      emitTelemetry({
        type: 'play',
        episodeSlug: episode.slug,
        episodeNumber: episode.episodeNumber,
        sourceSurface,
      });
      emitState();
    },

    playEpisodeAt(episode, startTimeSec, sourceSurface) {
      const isSameEpisode = state.activeEpisode?.slug === episode.slug;
      const saved = state.positions[episode.slug];
      const nextDuration = isSameEpisode ? state.durationSec : (saved?.durationSec ?? 0);
      const max = nextDuration > 0 ? nextDuration : Number.POSITIVE_INFINITY;
      const safeTarget = clamp(startTimeSec, 0, max);

      if (!isSameEpisode) {
        emittedMilestones = new Set<ProgressMilestone>();
      }
      lastTimePersistMs = Date.now();

      const positions = {
        ...state.positions,
        [episode.slug]: {
          currentTimeSec: safeTarget,
          durationSec: nextDuration,
          completed: false,
          updatedAt: new Date().toISOString(),
        },
      };

      state = {
        ...state,
        activeEpisode: episode,
        isPlaying: true,
        isLoading: !isSameEpisode || state.hasError,
        hasError: false,
        isMinimized: false,
        currentTimeSec: safeTarget,
        durationSec: nextDuration,
        positions,
        lastSourceSurface: sourceSurface,
        seekRequestId: state.seekRequestId + 1,
        pendingSeekSec: safeTarget,
      };

      persist();
      emitAudioStarted();
      emitTelemetry({
        type: 'play',
        episodeSlug: episode.slug,
        episodeNumber: episode.episodeNumber,
        sourceSurface,
      });
      emitState();
    },

    clearPendingSeek() {
      if (state.pendingSeekSec === null) {
        return;
      }
      state = { ...state, pendingSeekSec: null };
      emitState();
    },

    toggleEpisode(episode, sourceSurface) {
      if (state.activeEpisode?.slug === episode.slug && state.isPlaying) {
        pauseInternal(true);
        return;
      }
      this.playEpisode(episode, sourceSurface);
    },

    resume(sourceSurface = 'player') {
      if (!state.activeEpisode) {
        return;
      }
      this.playEpisode(state.activeEpisode, sourceSurface);
    },

    pause() {
      pauseInternal(true);
    },

    togglePlayPause(sourceSurface = 'player') {
      if (!state.activeEpisode) {
        return;
      }
      if (state.isPlaying) {
        pauseInternal(true);
      } else {
        this.playEpisode(state.activeEpisode, sourceSurface);
      }
    },

    seekTo(seconds) {
      const max = state.durationSec > 0 ? state.durationSec : Number.POSITIVE_INFINITY;
      const nextTime = clamp(seconds, 0, max);
      state = {
        ...state,
        currentTimeSec: nextTime,
        seekRequestId: state.seekRequestId + 1,
      };
      persist();
      emitState();
    },

    skipBy(deltaSeconds) {
      this.seekTo(state.currentTimeSec + deltaSeconds);
    },

    setPlaybackRate(rate) {
      if (!PLAYBACK_RATES.includes(rate)) {
        return;
      }
      state = { ...state, playbackRate: rate };
      persist();
      if (state.activeEpisode) {
        emitTelemetry({
          type: 'speed_change',
          episodeSlug: state.activeEpisode.slug,
          playbackRate: rate,
        });
      }
      emitState();
    },

    cyclePlaybackRate() {
      const currentIdx = PLAYBACK_RATES.indexOf(state.playbackRate);
      const nextRate = PLAYBACK_RATES[(currentIdx + 1) % PLAYBACK_RATES.length] ?? 1;
      this.setPlaybackRate(nextRate);
      return nextRate;
    },

    setVolume(volume) {
      const nextVolume = clamp(volume, 0, 1);
      state = {
        ...state,
        volume: nextVolume,
        muted: nextVolume === 0 ? true : false,
      };
      persist();
      emitState();
    },

    toggleMute() {
      state = { ...state, muted: !state.muted };
      persist();
      emitState();
    },

    setMinimized(minimized) {
      state = { ...state, isMinimized: minimized };
      persist();
      emitState();
    },

    setLoading(loading) {
      if (state.isLoading === loading) {
        return;
      }
      state = { ...state, isLoading: loading };
      emitState();
    },

    setError(hasError) {
      state = {
        ...state,
        hasError,
        isPlaying: hasError ? false : state.isPlaying,
        isLoading: false,
      };
      emitState();
    },

    retry() {
      if (!state.activeEpisode) {
        return;
      }
      state = {
        ...state,
        hasError: false,
        isPlaying: true,
        isLoading: true,
        retryRequestId: state.retryRequestId + 1,
      };
      emitAudioStarted();
      emitState();
    },

    updateTime(currentTimeSec, durationSec, nowMs = Date.now()) {
      const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
      const safeCurrent = clamp(
        currentTimeSec,
        0,
        safeDuration > 0 ? safeDuration : Number.POSITIVE_INFINITY,
      );

      state = {
        ...state,
        currentTimeSec: safeCurrent,
        durationSec: safeDuration || state.durationSec,
      };

      if (state.activeEpisode) {
        emitReachedMilestones(state.activeEpisode.slug, safeCurrent, state.durationSec);
      }

      if (lastTimePersistMs === 0 || nowMs - lastTimePersistMs >= PERSIST_THROTTLE_MS) {
        persist();
        lastTimePersistMs = nowMs;
      }

      emitState();
    },

    markEnded() {
      const activeEpisode = state.activeEpisode;
      if (!activeEpisode) {
        return;
      }
      const finalDuration = state.durationSec > 0 ? state.durationSec : state.currentTimeSec;
      state = {
        ...state,
        isPlaying: false,
        isLoading: false,
        currentTimeSec: finalDuration,
        durationSec: finalDuration,
      };
      if (finalDuration > 0) {
        emitReachedMilestones(activeEpisode.slug, finalDuration, finalDuration);
      }
      persist();
      emitState();
    },

    notifyVideoStarted() {
      pauseInternal(true);
    },

    persistNow() {
      persist();
    },

    close() {
      state = {
        ...state,
        activeEpisode: null,
        isPlaying: false,
        isLoading: false,
        hasError: false,
        isMinimized: false,
        currentTimeSec: 0,
        durationSec: 0,
        pendingSeekSec: null,
      };
      lastTimePersistMs = 0;
      emittedMilestones = new Set<ProgressMilestone>();
      persist();
      emitState();
    },
  };
}

export const playerStore = createPlayerStore();
