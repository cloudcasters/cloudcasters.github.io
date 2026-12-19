import type { SubscribePlatformId } from '../data/site';
import type { PlaySourceSurface, ProgressMilestone } from './playerStore';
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

export function resetAnalyticsForTests(): void {
  if (pageViewCleanup) {
    pageViewCleanup();
  }
}
