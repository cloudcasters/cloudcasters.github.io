import { useEffect, useRef, useState } from 'preact/hooks';
import { parseDurationToSeconds } from '../lib/duration';
import type { Locale } from '../i18n/config';
import { formatDurationFromSeconds, t } from '../i18n/utils';
import { playerStore, type PlayerSnapshot, type ProgressMilestone } from '../lib/playerStore';
import type { ActiveEpisodeSnapshot } from '../lib/storage';

export type MediaMode = 'audio' | 'video';

interface YouTubePlayerInstance {
  pauseVideo(): void;
  destroy(): void;
  getCurrentTime(): number;
  getDuration(): number;
}

interface YouTubeNamespace {
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
  Player: new (
    element: HTMLElement | string,
    options: {
      events?: {
        onStateChange?: (event: { data: number }) => void;
      };
    },
  ) => YouTubePlayerInstance;
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface MediaToggleProps {
  locale: Locale;
  episode: ActiveEpisodeSnapshot;
  youtubeId?: string;
  duration: string;
  youtubeApiLoader?: () => Promise<YouTubeNamespace>;
}

const VIDEO_MILESTONES: readonly ProgressMilestone[] = [25, 50, 75, 100];
const YT_API_SCRIPT_URL = 'https://www.youtube.com/iframe_api';
const YT_LOAD_TIMEOUT_MS = 8_000;

let ytApiPromise: Promise<YouTubeNamespace> | null = null;

export function resetYoutubeApiLoaderForTests(): void {
  ytApiPromise = null;
}

export function buildYoutubeEmbedUrl(youtubeId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?enablejsapi=1&rel=0`;
}

export function buildYoutubeWatchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
}

export function computeVideoMilestones(
  currentTimeSec: number,
  durationSec: number,
  emitted: Set<ProgressMilestone>,
): ProgressMilestone[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || !Number.isFinite(currentTimeSec)) {
    return [];
  }

  const percent = (currentTimeSec / durationSec) * 100;
  const reached: ProgressMilestone[] = [];

  for (const milestone of VIDEO_MILESTONES) {
    if (emitted.has(milestone)) {
      continue;
    }
    const threshold = milestone === 100 ? 98 : milestone;
    if (percent >= threshold) {
      emitted.add(milestone);
      reached.push(milestone);
    }
  }

  return reached;
}

export function loadYoutubeIframeApi(): Promise<YouTubeNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube API unavailable during SSR'));
  }

  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YouTubeNamespace>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error('Timed out loading YouTube IFrame API'));
    }, YT_LOAD_TIMEOUT_MS);

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeoutId);
      if (typeof prevCallback === 'function') {
        prevCallback();
      }
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API did not expose YT.Player'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${YT_API_SCRIPT_URL}"]`,
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = YT_API_SCRIPT_URL;
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeoutId);
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API script'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export default function MediaToggle({
  locale,
  episode,
  youtubeId,
  duration,
  youtubeApiLoader = loadYoutubeIframeApi,
}: MediaToggleProps) {
  const hasVideo = Boolean(youtubeId);
  const [mode, setMode] = useState<MediaMode>('audio');
  const [videoFailed, setVideoFailed] = useState(false);
  const [playerSnap, setPlayerSnap] = useState<PlayerSnapshot>(() => playerStore.getSnapshot());

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytPlayerRef = useRef<YouTubePlayerInstance | null>(null);
  const audioTabRef = useRef<HTMLButtonElement | null>(null);
  const videoTabRef = useRef<HTMLButtonElement | null>(null);
  const watchStartedRef = useRef(false);
  const emittedMilestonesRef = useRef<Set<ProgressMilestone>>(new Set());

  // Strictly scope inline player state to THIS episode so another active episode never leaks in
  const isThisEpisodeActive = playerSnap.activeEpisode?.slug === episode.slug;
  const isPlayingThisEpisode = isThisEpisodeActive && playerSnap.isPlaying;
  const fallbackDurationSec = parseDurationToSeconds(duration);
  const displayDurationSec =
    isThisEpisodeActive && playerSnap.durationSec > 0
      ? playerSnap.durationSec
      : fallbackDurationSec;
  const savedResumeSec = playerStore.getResumeTime(episode.slug, fallbackDurationSec);
  const displayCurrentSec = isThisEpisodeActive ? playerSnap.currentTimeSec : savedResumeSec;
  const sliderMax = displayDurationSec > 0 ? displayDurationSec : 1;
  const sliderValue = Math.min(Math.floor(displayCurrentSec), sliderMax);

  // Keep synced with playerStore and pause YouTube immediately if audio starts
  useEffect(() => {
    const unsubState = playerStore.subscribe(setPlayerSnap);
    const unsubAudioStarted = playerStore.onAudioStarted(() => {
      try {
        ytPlayerRef.current?.pauseVideo();
      } catch {
        // Ignore if YT player not yet ready
      }
    });

    return () => {
      unsubState();
      unsubAudioStarted();
    };
  }, []);

  // Lazy-mount YouTube IFrame API only when Video mode is selected
  useEffect(() => {
    if (!youtubeId || mode !== 'video') {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy errors during mode switch
        }
        ytPlayerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let pollInterval: number | undefined;
    setVideoFailed(false);

    const stopPolling = () => {
      if (pollInterval !== undefined) {
        window.clearInterval(pollInterval);
        pollInterval = undefined;
      }
    };

    youtubeApiLoader()
      .then((YT) => {
        if (cancelled || !iframeRef.current) {
          return;
        }

        ytPlayerRef.current = new YT.Player(iframeRef.current, {
          events: {
            onStateChange: (event) => {
              if (event.data === YT.PlayerState.PLAYING) {
                playerStore.notifyVideoStarted();

                if (!watchStartedRef.current) {
                  watchStartedRef.current = true;
                  window.dispatchEvent(
                    new CustomEvent('cc:video-telemetry', {
                      detail: {
                        type: 'watch_start',
                        episodeSlug: episode.slug,
                        youtubeId,
                      },
                    }),
                  );
                }

                stopPolling();
                pollInterval = window.setInterval(() => {
                  const player = ytPlayerRef.current;
                  if (!player) {
                    return;
                  }
                  const reached = computeVideoMilestones(
                    player.getCurrentTime(),
                    player.getDuration(),
                    emittedMilestonesRef.current,
                  );
                  for (const milestone of reached) {
                    window.dispatchEvent(
                      new CustomEvent('cc:video-telemetry', {
                        detail: {
                          type: 'watch_progress',
                          episodeSlug: episode.slug,
                          youtubeId,
                          milestone,
                        },
                      }),
                    );
                  }
                }, 1_000);
              } else {
                stopPolling();
                if (event.data === YT.PlayerState.ENDED && !emittedMilestonesRef.current.has(100)) {
                  emittedMilestonesRef.current.add(100);
                  window.dispatchEvent(
                    new CustomEvent('cc:video-telemetry', {
                      detail: {
                        type: 'watch_progress',
                        episodeSlug: episode.slug,
                        youtubeId,
                        milestone: 100,
                      },
                    }),
                  );
                }
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setVideoFailed(true);
        }
      });

    return () => {
      cancelled = true;
      stopPolling();
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy errors on unmount
        }
        ytPlayerRef.current = null;
      }
    };
  }, [mode, episode.slug, youtubeId, youtubeApiLoader]);

  const switchMode = (nextMode: MediaMode) => {
    if (nextMode === mode) {
      return;
    }
    setMode(nextMode);
    window.dispatchEvent(
      new CustomEvent('cc:media-mode-toggle', {
        detail: { episodeSlug: episode.slug, mode: nextMode },
      }),
    );
  };

  const handleTabKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight' || event.key === 'End') {
      event.preventDefault();
      switchMode('video');
      videoTabRef.current?.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'Home') {
      event.preventDefault();
      switchMode('audio');
      audioTabRef.current?.focus();
    }
  };

  const handleInlineSeek = (targetSeconds: number) => {
    const current = playerStore.getSnapshot();
    const isActive = current.activeEpisode?.slug === episode.slug;
    const maxSec =
      isActive && current.durationSec > 0 ? current.durationSec : fallbackDurationSec || 1;
    const safeTarget = Math.max(0, Math.min(targetSeconds, maxSec));
    if (isActive) {
      playerStore.seekTo(safeTarget);
    } else {
      playerStore.playEpisodeAt(episode, safeTarget, 'detail');
    }
  };

  const handleInlineSkip = (deltaSeconds: number) => {
    const current = playerStore.getSnapshot();
    const isActive = current.activeEpisode?.slug === episode.slug;
    const maxSec =
      isActive && current.durationSec > 0 ? current.durationSec : fallbackDurationSec || 1;
    const baseSec = isActive
      ? current.currentTimeSec
      : playerStore.getResumeTime(episode.slug, fallbackDurationSec);
    const nextTarget = Math.max(0, Math.min(baseSec + deltaSeconds, maxSec));
    if (isActive) {
      playerStore.skipBy(deltaSeconds);
    } else {
      playerStore.playEpisodeAt(episode, nextTarget, 'detail');
    }
  };

  const renderInlineAudioPlayer = (isAudioOnly: boolean) => (
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex min-w-0 items-center gap-3.5">
          <button
            type="button"
            data-media-audio-play={isAudioOnly ? undefined : true}
            data-detail-audio-play={isAudioOnly ? true : undefined}
            onClick={() => playerStore.toggleEpisode(episode, 'detail')}
            aria-pressed={isPlayingThisEpisode}
            aria-label={
              isPlayingThisEpisode
                ? t(locale, 'episodes.pauseEpisode')
                : t(locale, 'episodes.playEpisode')
            }
            class="inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--cc-accent-primary)] text-base font-semibold text-[var(--cc-text-on-accent)] shadow-[var(--cc-shadow-btn)] transition hover:bg-[var(--cc-accent-primary-hover)]"
          >
            <span aria-hidden="true">{isPlayingThisEpisode ? '❚❚' : '▶'}</span>
          </button>

          <div class="min-w-0">
            <p class="m-0 text-xs font-medium text-[var(--cc-accent-text)]">
              {t(locale, 'episode.numberLabel', { number: episode.episodeNumber })}
            </p>
            <p class="m-0 truncate text-sm font-medium text-[var(--cc-text-primary)] sm:text-base">
              {episode.title}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            data-inline-player-skip-back
            onClick={() => handleInlineSkip(-15)}
            aria-label={`-15s · ${t(locale, 'player.skipBack')}`}
            class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
          >
            -15s
          </button>
          <button
            type="button"
            data-inline-player-skip-forward
            onClick={() => handleInlineSkip(15)}
            aria-label={`+15s · ${t(locale, 'player.skipForward')}`}
            class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
          >
            +15s
          </button>
        </div>
      </div>

      {/* Seek Scrubber */}
      <div class="flex items-center gap-3 text-xs font-medium text-[var(--cc-text-muted)]">
        <span data-inline-player-elapsed class="w-11 text-right tabular-nums">
          {formatDurationFromSeconds(displayCurrentSec)}
        </span>
        <input
          type="range"
          data-inline-player-seek
          min={0}
          max={sliderMax}
          step={1}
          value={sliderValue}
          aria-label={t(locale, 'player.seekLabel')}
          onInput={(event) => {
            const val = Number((event.currentTarget as HTMLInputElement).value);
            handleInlineSeek(val);
          }}
          class="h-1.5 flex-1 cursor-pointer accent-[var(--cc-accent-primary)]"
        />
        <span data-inline-player-duration class="w-11 tabular-nums">
          {displayDurationSec > 0 ? formatDurationFromSeconds(displayDurationSec) : duration}
        </span>
      </div>

      {/* Volume & Speed Utility Row */}
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cc-border-subtle)] pt-3">
        <div class="flex items-center gap-2">
          <button
            type="button"
            data-inline-player-mute
            onClick={() => playerStore.toggleMute()}
            aria-label={playerSnap.muted ? t(locale, 'player.unmute') : t(locale, 'player.mute')}
            class="cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-2.5 py-1 text-xs text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
          >
            {playerSnap.muted || playerSnap.volume === 0 ? '🔇' : '🔊'}
          </button>
          <input
            type="range"
            data-inline-player-volume
            min={0}
            max={1}
            step={0.05}
            value={playerSnap.muted ? 0 : playerSnap.volume}
            aria-label={t(locale, 'player.volumeLabel')}
            onInput={(event) => {
              const val = Number((event.currentTarget as HTMLInputElement).value);
              playerStore.setVolume(val);
            }}
            class="w-24 cursor-pointer accent-[var(--cc-accent-primary)]"
          />
        </div>

        <button
          type="button"
          data-inline-player-speed
          onClick={() => playerStore.cyclePlaybackRate()}
          aria-label={`${t(locale, 'player.speedLabel')}: ${playerSnap.playbackRate}x`}
          class="min-w-[3.25rem] cursor-pointer rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface)] px-3 py-1 text-xs font-medium text-[var(--cc-text-primary)] hover:border-[var(--cc-border-strong)]"
        >
          {playerSnap.playbackRate}x
        </button>
      </div>
    </div>
  );

  if (!hasVideo) {
    return (
      <div class="cc-focal-card p-5 sm:p-6" data-audio-only-card>
        {renderInlineAudioPlayer(true)}
      </div>
    );
  }

  return (
    <div class="cc-focal-card p-5 sm:p-6" data-media-toggle>
      <div
        role="tablist"
        aria-label={t(locale, 'episode.modeGroupLabel')}
        class="inline-flex rounded-full border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface-subtle)] p-1"
      >
        <button
          ref={audioTabRef}
          type="button"
          role="tab"
          id="cc-tab-audio"
          data-media-tab="audio"
          aria-selected={mode === 'audio'}
          aria-controls="cc-panel-audio"
          tabIndex={mode === 'audio' ? 0 : -1}
          onClick={() => switchMode('audio')}
          onKeyDown={handleTabKeyDown}
          class={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition ${
            mode === 'audio'
              ? 'bg-[var(--cc-accent-primary)] text-[var(--cc-text-on-accent)] shadow-sm'
              : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text-primary)]'
          }`}
        >
          {t(locale, 'episode.modeAudio')}
        </button>
        <button
          ref={videoTabRef}
          type="button"
          role="tab"
          id="cc-tab-video"
          data-media-tab="video"
          aria-selected={mode === 'video'}
          aria-controls="cc-panel-video"
          tabIndex={mode === 'video' ? 0 : -1}
          onClick={() => switchMode('video')}
          onKeyDown={handleTabKeyDown}
          class={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition ${
            mode === 'video'
              ? 'bg-[var(--cc-accent-primary)] text-[var(--cc-text-on-accent)] shadow-sm'
              : 'text-[var(--cc-text-secondary)] hover:text-[var(--cc-text-primary)]'
          }`}
        >
          {t(locale, 'episode.modeVideo')}
        </button>
      </div>

      {mode === 'audio' && (
        <div id="cc-panel-audio" role="tabpanel" aria-labelledby="cc-tab-audio" class="mt-5">
          {renderInlineAudioPlayer(false)}
        </div>
      )}

      {mode === 'video' && youtubeId && (
        <div id="cc-panel-video" role="tabpanel" aria-labelledby="cc-tab-video" class="mt-5">
          {videoFailed ? (
            <div
              data-video-fallback
              class="rounded-xl border border-[var(--cc-border-subtle)] bg-[var(--cc-bg-surface-subtle)] p-6 text-center"
            >
              <p class="m-0 text-sm text-[var(--cc-text-secondary)]">
                {t(locale, 'episode.videoFallbackText')}
              </p>
              <a
                href={buildYoutubeWatchUrl(youtubeId)}
                target="_blank"
                rel="noopener noreferrer"
                class="cc-btn-primary mt-4"
              >
                {t(locale, 'episode.videoFallbackLink')}
              </a>
            </div>
          ) : (
            <div class="aspect-video w-full overflow-hidden rounded-xl border border-[var(--cc-border-subtle)] bg-black">
              <iframe
                ref={iframeRef}
                src={buildYoutubeEmbedUrl(youtubeId)}
                title={episode.title}
                class="h-full w-full border-0"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
