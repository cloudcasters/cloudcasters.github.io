import type { SubscribePlatformId } from '../data/site';
import {
  playerStore,
  type PlaySourceSurface,
  type PlayerStore,
  type ProgressMilestone,
} from './playerStore';
import type { ConsentAnalyticsStatus, PlaybackRate, Theme } from './storage';

export type SubscribePlacement = 'hero' | 'header' | 'episode' | 'footer';

export type AnalyticsEventMap = {
  audio_play: {
    episode_slug: string;
    episode_number: number;
    source_surface: PlaySourceSurface;
  };
  audio_pause: {
    episode_slug: string;
    current_time_sec: number;
    percent_complete: number;
  };
  audio_progress: {
    episode_slug: string;
    milestone: ProgressMilestone;
  };
  audio_speed_change: {
    episode_slug: string;
    playback_rate: PlaybackRate;
  };
  media_mode_toggle: {
    episode_slug: string;
    mode: 'audio' | 'video';
  };
  video_watch_start: {
    episode_slug: string;
    youtube_id: string;
  };
  video_watch_progress: {
    episode_slug: string;
    youtube_id: string;
    milestone: ProgressMilestone;
  };
  subscribe_click: {
    platform: SubscribePlatformId;
    placement: SubscribePlacement;
  };
  resource_click: {
    episode_slug: string;
    link_url: string;
    link_title: string;
  };
  theme_toggle: {
    theme: Theme;
  };
};

export type AnalyticsEventName = keyof AnalyticsEventMap;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let pageViewCleanup: (() => void) | null = null;
let telemetryCleanup: (() => void) | null = null;

function callGtag(...args: unknown[]): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return;
  }
  window.gtag(...args);
}

export function trackEvent<K extends AnalyticsEventName>(
  name: K,
  params: AnalyticsEventMap[K],
): void {
  callGtag('event', name, params);
}

export function setAnalyticsConsent(status: ConsentAnalyticsStatus): void {
  callGtag('consent', 'update', {
    analytics_storage: status,
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
}

export function trackPageView(path: string, title: string): void {
  callGtag('event', 'page_view', {
    page_path: path,
    page_title: title,
  });
}

export function initViewTransitionPageViews(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  if (pageViewCleanup) {
    return pageViewCleanup;
  }

  let initialLoadSkipped = false;

  const handler = () => {
    if (!initialLoadSkipped) {
      initialLoadSkipped = true;
      return;
    }
    trackPageView(`${window.location.pathname}${window.location.search}`, document.title);
  };

  document.addEventListener('astro:page-load', handler);

  pageViewCleanup = () => {
    document.removeEventListener('astro:page-load', handler);
    pageViewCleanup = null;
  };

  return pageViewCleanup;
}

const VALID_PLATFORMS: readonly SubscribePlatformId[] = [
  'spotify',
  'apple',
  'youtube',
  'pocket_casts',
  'rss',
];
const VALID_PLACEMENTS: readonly SubscribePlacement[] = ['hero', 'header', 'episode', 'footer'];

export function initAnalyticsTelemetry(store: PlayerStore = playerStore): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  if (telemetryCleanup) {
    return telemetryCleanup;
  }

  const unsubPlayer = store.onTelemetry((event) => {
    switch (event.type) {
      case 'play':
        trackEvent('audio_play', {
          episode_slug: event.episodeSlug,
          episode_number: event.episodeNumber,
          source_surface: event.sourceSurface,
        });
        break;
      case 'pause':
        trackEvent('audio_pause', {
          episode_slug: event.episodeSlug,
          current_time_sec: event.currentTimeSec,
          percent_complete: event.percentComplete,
        });
        break;
      case 'progress':
        trackEvent('audio_progress', {
          episode_slug: event.episodeSlug,
          milestone: event.milestone,
        });
        break;
      case 'speed_change':
        trackEvent('audio_speed_change', {
          episode_slug: event.episodeSlug,
          playback_rate: event.playbackRate,
        });
        break;
    }
  });

  const handleMediaModeToggle = (event: Event) => {
    const detail = (event as CustomEvent<{ episodeSlug?: string; mode?: 'audio' | 'video' }>)
      .detail;
    if (detail?.episodeSlug && (detail.mode === 'audio' || detail.mode === 'video')) {
      trackEvent('media_mode_toggle', {
        episode_slug: detail.episodeSlug,
        mode: detail.mode,
      });
    }
  };

  const handleVideoTelemetry = (event: Event) => {
    const detail = (
      event as CustomEvent<
        | { type: 'watch_start'; episodeSlug: string; youtubeId: string }
        | {
            type: 'watch_progress';
            episodeSlug: string;
            youtubeId: string;
            milestone: ProgressMilestone;
          }
      >
    ).detail;
    if (!detail?.episodeSlug || !detail.youtubeId) {
      return;
    }
    if (detail.type === 'watch_start') {
      trackEvent('video_watch_start', {
        episode_slug: detail.episodeSlug,
        youtube_id: detail.youtubeId,
      });
    } else if (detail.type === 'watch_progress') {
      trackEvent('video_watch_progress', {
        episode_slug: detail.episodeSlug,
        youtube_id: detail.youtubeId,
        milestone: detail.milestone,
      });
    }
  };

  const handleThemeChange = (event: Event) => {
    const detail = (event as CustomEvent<{ theme?: Theme }>).detail;
    if (detail?.theme === 'light' || detail?.theme === 'dark') {
      trackEvent('theme_toggle', { theme: detail.theme });
    }
  };

  const handleDelegatedClicks = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }

    const subscribeEl = target.closest<HTMLElement>('[data-track-subscribe]');
    if (subscribeEl) {
      const platform = subscribeEl.dataset.trackSubscribe as SubscribePlatformId | undefined;
      const placement =
        (subscribeEl.dataset.trackPlacement as SubscribePlacement | undefined) ?? 'hero';
      if (platform && VALID_PLATFORMS.includes(platform) && VALID_PLACEMENTS.includes(placement)) {
        trackEvent('subscribe_click', { platform, placement });
      }
      return;
    }

    const resourceEl = target.closest<HTMLElement>('[data-track-resource]');
    if (resourceEl) {
      const episodeSlug = resourceEl.dataset.episodeSlug;
      const linkUrl = resourceEl.dataset.linkUrl;
      const linkTitle = resourceEl.dataset.linkTitle;
      if (episodeSlug && linkUrl && linkTitle) {
        trackEvent('resource_click', {
          episode_slug: episodeSlug,
          link_url: linkUrl,
          link_title: linkTitle,
        });
      }
    }
  };

  window.addEventListener('cc:media-mode-toggle', handleMediaModeToggle);
  window.addEventListener('cc:video-telemetry', handleVideoTelemetry);
  window.addEventListener('cc:theme-change', handleThemeChange);
  document.addEventListener('click', handleDelegatedClicks);

  telemetryCleanup = () => {
    unsubPlayer();
    window.removeEventListener('cc:media-mode-toggle', handleMediaModeToggle);
    window.removeEventListener('cc:video-telemetry', handleVideoTelemetry);
    window.removeEventListener('cc:theme-change', handleThemeChange);
    document.removeEventListener('click', handleDelegatedClicks);
    telemetryCleanup = null;
  };

  return telemetryCleanup;
}

export function resetAnalyticsForTests(): void {
  if (pageViewCleanup) {
    pageViewCleanup();
  }
  if (telemetryCleanup) {
    telemetryCleanup();
  }
}
