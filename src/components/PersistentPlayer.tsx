import { useEffect, useRef, useState } from 'preact/hooks';
import type { Locale } from '../i18n/config';
import { formatDurationFromSeconds, t } from '../i18n/utils';
import {
  playerStore,
  type PlaySourceSurface,
  type PlayerSnapshot,
  type PlayerStore,
} from '../lib/playerStore';
import type { ActiveEpisodeSnapshot } from '../lib/storage';

interface PersistentPlayerProps {
  locale: Locale;
}

declare global {
  interface Window {
    __ccPlayerStore?: PlayerStore;
  }
}

function isValidEpisodeSnapshot(value: unknown): value is ActiveEpisodeSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.slug === 'string' &&
    candidate.slug.trim().length > 0 &&
    typeof candidate.title === 'string' &&
    candidate.title.trim().length > 0 &&
    typeof candidate.audioUrl === 'string' &&
    candidate.audioUrl.trim().length > 0 &&
    typeof candidate.episodeNumber === 'number' &&
    Number.isInteger(candidate.episodeNumber) &&
    candidate.episodeNumber >= 0 &&
    typeof candidate.coverImage === 'string' &&
    typeof candidate.episodePath === 'string'
  );
}

function syncBodyPlayerFlag(isActive: boolean): void {
  if (typeof document !== 'undefined' && document.body) {
    document.body.dataset.playerActive = isActive ? 'true' : 'false';
  }
}

function syncExternalPlayButtons(snapshot: PlayerSnapshot, locale: Locale): void {
  if (typeof document === 'undefined') {
    return;
  }
  const activeSlug = snapshot.activeEpisode?.slug ?? null;
  document.querySelectorAll<HTMLButtonElement>('[data-play-episode-slug]').forEach((btn) => {
    const slug = btn.dataset.playEpisodeSlug;
    const isPlayingThis = Boolean(slug && slug === activeSlug && snapshot.isPlaying);
    btn.dataset.playing = isPlayingThis ? 'true' : 'false';
    btn.setAttribute('aria-pressed', String(isPlayingThis));

    const labelEl = btn.querySelector<HTMLElement>('[data-play-label]');
    if (labelEl) {
      const pauseLabel = btn.dataset.labelPause ?? t(locale, 'episodes.pauseEpisode');
      const playLabel = btn.dataset.labelPlay ?? t(locale, 'episodes.playEpisode');
      labelEl.textContent = isPlayingThis ? pauseLabel : playLabel;
    }
  });
}

export default function PersistentPlayer({ locale }: PersistentPlayerProps) {
  const [snapshot, setSnapshot] = useState<PlayerSnapshot>(() => playerStore.getSnapshot());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedUrlRef = useRef<string | null>(null);
  const lastSeekIdRef = useRef<number>(snapshot.seekRequestId);
  const lastRetryIdRef = useRef<number>(snapshot.retryRequestId);
  const pendingResumeSlugRef = useRef<string | null>(snapshot.activeEpisode?.slug ?? null);

  // Subscribe to playerStore and coordinate page-level play buttons + Astro View Transitions
  useEffect(() => {
    window.__ccPlayerStore = playerStore;

    const handleState = (next: PlayerSnapshot) => {
      setSnapshot(next);
      syncBodyPlayerFlag(Boolean(next.activeEpisode && !next.isMinimized));
      syncExternalPlayButtons(next, locale);
    };

    const unsubscribe = playerStore.subscribe(handleState);
    handleState(playerStore.getSnapshot());

    const handleDelegatedClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest<HTMLButtonElement>('[data-play-episode]');
      if (!button) {
        return;
      }
      const payload = button.dataset.playEpisode;
      if (!payload) {
        return;
      }
      try {
        const parsed: unknown = JSON.parse(payload);
        if (!isValidEpisodeSnapshot(parsed)) {
          return;
        }
        const surface = (button.dataset.playSurface as PlaySourceSurface | undefined) ?? 'card';
        playerStore.toggleEpisode(parsed, surface);
      } catch {
        // Ignore malformed play button payloads
      }
    };

    const handleAfterSwap = () => {
      const current = playerStore.getSnapshot();
      syncBodyPlayerFlag(Boolean(current.activeEpisode && !current.isMinimized));
      syncExternalPlayButtons(current, locale);
    };

    const handlePageHide = () => {
      playerStore.persistNow();
    };

    document.addEventListener('click', handleDelegatedClick);
    document.addEventListener('astro:after-swap', handleAfterSwap);
    document.addEventListener('astro:page-load', handleAfterSwap);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      unsubscribe();
      document.removeEventListener('click', handleDelegatedClick);
      document.removeEventListener('astro:after-swap', handleAfterSwap);
      document.removeEventListener('astro:page-load', handleAfterSwap);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [locale]);

  // Synchronize HTML5 <audio> element with store state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const active = snapshot.activeEpisode;
    if (!active) {
      audio.pause();
      if (loadedUrlRef.current) {
        audio.removeAttribute('src');
        audio.load();
        loadedUrlRef.current = null;
      }
      return;
    }

    const retryTriggered = snapshot.retryRequestId !== lastRetryIdRef.current;
    const urlChanged = loadedUrlRef.current !== active.audioUrl;
    if (urlChanged || retryTriggered) {
      lastRetryIdRef.current = snapshot.retryRequestId;
      loadedUrlRef.current = active.audioUrl;
      pendingResumeSlugRef.current = active.slug;
      audio.src = active.audioUrl;
      audio.load();
    }

    if (audio.playbackRate !== snapshot.playbackRate) {
      audio.playbackRate = snapshot.playbackRate;
    }
    if (audio.volume !== snapshot.volume) {
      audio.volume = snapshot.volume;
    }
    if (audio.muted !== snapshot.muted) {
      audio.muted = snapshot.muted;
    }

    if (snapshot.seekRequestId !== lastSeekIdRef.current) {
      lastSeekIdRef.current = snapshot.seekRequestId;
      if (!urlChanged && audio.readyState >= 1 && Number.isFinite(snapshot.currentTimeSec)) {
        try {
          const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
          const target =
            duration > 0
              ? Math.min(snapshot.currentTimeSec, Math.max(0, duration - 0.5))
              : snapshot.currentTimeSec;
          audio.currentTime = target;
          if (snapshot.pendingSeekSec !== null) {
            playerStore.clearPendingSeek();
          }
        } catch {
          // Audio metadata not ready; loadedmetadata handler will apply pending seek
        }
      }
    }

    if (snapshot.isPlaying && audio.paused && !snapshot.hasError) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          playerStore.setLoading(false);
        });
      }
    } else if (!snapshot.isPlaying && !audio.paused) {
      audio.pause();
    }
  }, [
    snapshot.activeEpisode,
    snapshot.isPlaying,
    snapshot.playbackRate,
    snapshot.volume,
    snapshot.muted,
    snapshot.seekRequestId,
    snapshot.retryRequestId,
    snapshot.hasError,
    snapshot.currentTimeSec,
    snapshot.pendingSeekSec,
  ]);

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    const current = playerStore.getSnapshot();
    const active = current.activeEpisode;
    if (!audio || !active) {
      return;
    }

    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;

    if (current.pendingSeekSec !== null) {
      pendingResumeSlugRef.current = null;
      const target =
        duration > 0
          ? Math.min(current.pendingSeekSec, Math.max(0, duration - 0.5))
          : current.pendingSeekSec;
      if (target >= 0 && Math.abs(audio.currentTime - target) > 0.25) {
        try {
          audio.currentTime = target;
        } catch {
          // Ignore seek errors on unseekable streams
        }
      }
      playerStore.clearPendingSeek();
    } else if (pendingResumeSlugRef.current === active.slug) {
      pendingResumeSlugRef.current = null;
      const resumeAt = playerStore.getResumeTime(active.slug, duration);
      if (resumeAt > 0 && Math.abs(audio.currentTime - resumeAt) > 1) {
        audio.currentTime = resumeAt;
      }
    }

    playerStore.setLoading(false);
    playerStore.updateTime(audio.currentTime, duration);
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    const current = playerStore.getSnapshot();
    if (current.pendingSeekSec !== null && audio.readyState < 1) {
      return;
    }
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    playerStore.updateTime(audio.currentTime, duration);
  };

  const handleError = () => {
    if (!playerStore.getSnapshot().activeEpisode) {
      return;
    }
    playerStore.setError(true);
  };

  const active = snapshot.activeEpisode;
  const maxDuration = snapshot.durationSec > 0 ? snapshot.durationSec : 1;
  const clampedCurrent = Math.min(snapshot.currentTimeSec, maxDuration);

  return (
    <div data-persistent-player-root>
      <audio
        ref={audioRef}
        preload="metadata"
        data-persistent-audio
        onLoadedMetadata={handleLoadedMetadata}
        onCanPlay={() => playerStore.setLoading(false)}
        onWaiting={() => {
          if (playerStore.getSnapshot().isPlaying) {
            playerStore.setLoading(true);
          }
        }}
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => playerStore.markEnded()}
        onError={handleError}
      />

      {active && snapshot.isMinimized && (
        <aside
          aria-label={t(locale, 'player.regionLabel')}
          data-player-minimized
          class="fixed right-4 bottom-4 z-50 flex items-center gap-2.5 rounded-full border border-[var(--cc-accent-border)] bg-[var(--cc-bg-player)] p-2 pr-3 shadow-[var(--cc-shadow-md)] backdrop-blur-md"
        >
          <img
            src={active.coverImage}
            alt={active.title}
            width={36}
            height={36}
            class="h-9 w-9 rounded-full object-cover"
          />
          <button
            type="button"
            onClick={() => playerStore.togglePlayPause('player')}
            aria-label={snapshot.isPlaying ? t(locale, 'player.pause') : t(locale, 'player.play')}
            aria-busy={snapshot.isLoading ? 'true' : undefined}
            class="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[var(--cc-accent-primary)] text-[var(--cc-text-on-accent)] hover:bg-[var(--cc-accent-primary-hover)]"
          >
            {snapshot.isPlaying ? '❚❚' : '▶'}
          </button>
          <button
            type="button"
            onClick={() => playerStore.setMinimized(false)}
            aria-label={t(locale, 'player.expand')}
            class="cursor-pointer rounded-full px-2 py-1 text-xs font-semibold text-[var(--cc-text-primary)] hover:bg-[var(--cc-bg-surface-subtle)]"
          >
            ▲
          </button>
        </aside>
      )}

      {active && !snapshot.isMinimized && (
        <aside
          role="region"
          aria-label={t(locale, 'player.regionLabel')}
          data-player-dock
          class="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--cc-accent-border)] bg-[var(--cc-bg-player)] shadow-[var(--cc-shadow-player)] backdrop-blur-md"
        >
          <div class="cc-container py-3">
            {snapshot.hasError && (
              <div
                role="alert"
                data-player-error
                class="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--cc-status-error-bg)] px-3.5 py-2 text-sm text-[var(--cc-status-error)]"
              >
                <span>{t(locale, 'player.errorMessage')}</span>
                <div class="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => playerStore.retry()}
                    class="cursor-pointer rounded-lg bg-[var(--cc-status-error-solid)] px-3 py-1 text-xs font-medium text-white"
                  >
                    {t(locale, 'player.retry')}
                  </button>
                  <a href={active.episodePath} class="text-xs font-medium underline">
                    {t(locale, 'player.openEpisode')}
                  </a>
                </div>
              </div>
            )}

            <div class="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between md:gap-4">
              {/* Episode identity */}
              <div class="flex min-w-0 items-center gap-3 md:w-64">
                <img
                  src={active.coverImage}
                  alt={active.title}
                  width={48}
                  height={48}
                  class="h-12 w-12 shrink-0 rounded-lg border border-[var(--cc-border-subtle)] object-cover"
                />
                <div class="min-w-0 flex-1">
                  <p class="m-0 text-xs font-medium text-[var(--cc-accent-text)]">
                    {t(locale, 'episode.numberLabel', { number: active.episodeNumber })}
                  </p>
                  <a
                    href={active.episodePath}
                    class="block truncate text-sm font-medium text-[var(--cc-text-primary)] no-underline hover:text-[var(--cc-accent-text)]"
                  >
                    {active.title}
                  </a>
                </div>
              </div>

              {/* Transport + Scrubber */}
              <div class="flex flex-1 flex-col gap-1.5">
                <div class="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => playerStore.skipBy(-15)}
                    aria-label={`-15s · ${t(locale, 'player.skipBack')}`}
                    class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
                  >
                    -15s
                  </button>

                  <button
                    type="button"
                    data-player-play-toggle
                    onClick={() => playerStore.togglePlayPause('player')}
                    aria-label={
                      snapshot.isLoading
                        ? t(locale, 'player.loading')
                        : snapshot.isPlaying
                          ? t(locale, 'player.pause')
                          : t(locale, 'player.play')
                    }
                    aria-busy={snapshot.isLoading ? 'true' : undefined}
                    class="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--cc-accent-primary)] text-sm font-semibold text-[var(--cc-text-on-accent)] shadow-sm hover:bg-[var(--cc-accent-primary-hover)]"
                  >
                    {snapshot.isLoading ? '…' : snapshot.isPlaying ? '❚❚' : '▶'}
                  </button>

                  <button
                    type="button"
                    onClick={() => playerStore.skipBy(15)}
                    aria-label={`+15s · ${t(locale, 'player.skipForward')}`}
                    class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
                  >
                    +15s
                  </button>
                </div>

                <div class="flex items-center gap-2 text-xs font-medium text-[var(--cc-text-muted)]">
                  <span data-player-elapsed class="w-11 text-right tabular-nums">
                    {formatDurationFromSeconds(snapshot.currentTimeSec)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={maxDuration}
                    step={1}
                    value={Math.floor(clampedCurrent)}
                    aria-label={t(locale, 'player.seekLabel')}
                    onInput={(event) => {
                      const val = Number((event.currentTarget as HTMLInputElement).value);
                      playerStore.seekTo(val);
                    }}
                    class="h-1.5 flex-1 cursor-pointer accent-[var(--cc-accent-primary)]"
                  />
                  <span data-player-duration class="w-11 tabular-nums">
                    {formatDurationFromSeconds(snapshot.durationSec)}
                  </span>
                </div>
              </div>

              {/* Speed, Volume, Minimize & Close */}
              <div class="flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-player-speed
                  onClick={() => playerStore.cyclePlaybackRate()}
                  aria-label={`${t(locale, 'player.speedLabel')}: ${snapshot.playbackRate}x`}
                  class="min-w-[3.25rem] cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
                >
                  {snapshot.playbackRate}x
                </button>

                <div class="hidden items-center gap-1.5 md:flex">
                  <button
                    type="button"
                    onClick={() => playerStore.toggleMute()}
                    aria-label={
                      snapshot.muted ? t(locale, 'player.unmute') : t(locale, 'player.mute')
                    }
                    class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2 py-1 text-xs text-[var(--cc-text-primary)]"
                  >
                    {snapshot.muted || snapshot.volume === 0 ? '🔇' : '🔊'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={snapshot.muted ? 0 : snapshot.volume}
                    aria-label={t(locale, 'player.volumeLabel')}
                    onInput={(event) => {
                      const val = Number((event.currentTarget as HTMLInputElement).value);
                      playerStore.setVolume(val);
                    }}
                    class="w-20 cursor-pointer accent-[var(--cc-accent-primary)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => playerStore.setMinimized(true)}
                  aria-label={t(locale, 'player.minimize')}
                  class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2 py-1 text-xs text-[var(--cc-text-secondary)] hover:border-[var(--cc-border-strong)]"
                >
                  ▼
                </button>
                <button
                  type="button"
                  onClick={() => playerStore.close()}
                  aria-label={t(locale, 'player.close')}
                  class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2 py-1 text-xs text-[var(--cc-text-secondary)] hover:border-[var(--cc-border-strong)]"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
