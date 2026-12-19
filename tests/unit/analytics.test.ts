import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  initAnalyticsTelemetry,
  initViewTransitionPageViews,
  resetAnalyticsForTests,
  setAnalyticsConsent,
  trackEvent,
  trackPageView,
} from '../../src/lib/analytics';
import { createPlayerStore } from '../../src/lib/playerStore';
import { resetMemoryStorageFallback } from '../../src/lib/storage';

describe('analytics (src/lib/analytics.ts)', () => {
  let gtagMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetAnalyticsForTests();
    gtagMock = vi.fn();
    window.gtag = gtagMock as unknown as typeof window.gtag;
  });

  afterEach(() => {
    resetAnalyticsForTests();
    delete window.gtag;
    vi.restoreAllMocks();
  });

  describe('trackEvent', () => {
    it('forwards typed custom events to window.gtag', () => {
      trackEvent('audio_play', {
        episode_slug: 'ep-001',
        episode_number: 1,
        source_surface: 'hero',
      });
      trackEvent('subscribe_click', {
        platform: 'spotify',
        placement: 'hero',
      });
      trackEvent('theme_toggle', { theme: 'dark' });

      expect(gtagMock).toHaveBeenNthCalledWith(1, 'event', 'audio_play', {
        episode_slug: 'ep-001',
        episode_number: 1,
        source_surface: 'hero',
      });
      expect(gtagMock).toHaveBeenNthCalledWith(2, 'event', 'subscribe_click', {
        platform: 'spotify',
        placement: 'hero',
      });
      expect(gtagMock).toHaveBeenNthCalledWith(3, 'event', 'theme_toggle', {
        theme: 'dark',
      });
    });

    it('safely no-ops when window.gtag is unavailable or blocked', () => {
      delete window.gtag;

      expect(() =>
        trackEvent('resource_click', {
          episode_slug: 'ep-001',
          link_url: 'https://www.cncf.io/',
          link_title: 'CNCF',
        }),
      ).not.toThrow();
    });
  });

  describe('setAnalyticsConsent', () => {
    it('updates Google Consent Mode v2 analytics_storage while keeping ad signals denied', () => {
      setAnalyticsConsent('granted');
      expect(gtagMock).toHaveBeenCalledWith('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });

      setAnalyticsConsent('denied');
      expect(gtagMock).toHaveBeenLastCalledWith('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    });

    it('no-ops safely when window.gtag is absent', () => {
      delete window.gtag;
      expect(() => setAnalyticsConsent('granted')).not.toThrow();
    });
  });

  describe('View Transitions pageview tracking', () => {
    it('skips the initial astro:page-load to avoid double-counting and tracks subsequent navigations', () => {
      const cleanup = initViewTransitionPageViews();
      // Calling twice is idempotent
      const secondCleanup = initViewTransitionPageViews();

      // First astro:page-load corresponds to initial document load already tracked by gtag config
      document.dispatchEvent(new Event('astro:page-load'));
      expect(gtagMock).not.toHaveBeenCalled();

      // Subsequent navigation fires page_view once
      window.history.pushState({}, '', '/episodios/');
      document.title = 'Todos os episódios | Cloud Casters';
      document.dispatchEvent(new Event('astro:page-load'));

      expect(gtagMock).toHaveBeenCalledTimes(1);
      expect(gtagMock).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/episodios/',
        page_title: 'Todos os episódios | Cloud Casters',
      });

      cleanup();
      secondCleanup();

      // After cleanup, further events do not fire
      document.dispatchEvent(new Event('astro:page-load'));
      expect(gtagMock).toHaveBeenCalledTimes(1);
    });

    it('supports explicit trackPageView calls and safely no-ops without gtag', () => {
      trackPageView('/sobre/', 'Sobre | Cloud Casters');
      expect(gtagMock).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/sobre/',
        page_title: 'Sobre | Cloud Casters',
      });

      delete window.gtag;
      expect(() => trackPageView('/sobre/', 'Sobre')).not.toThrow();
    });

    it('returns a safe no-op cleanup during SSR when document is undefined', () => {
      vi.stubGlobal('document', undefined);
      try {
        const cleanup = initViewTransitionPageViews();
        const telemetryCleanup = initAnalyticsTelemetry();
        expect(() => cleanup()).not.toThrow();
        expect(() => telemetryCleanup()).not.toThrow();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('initAnalyticsTelemetry (all 10 custom events)', () => {
    it('wires player, media toggle, video watch, theme toggle, subscribe, and resource events', () => {
      window.localStorage.clear();
      resetMemoryStorageFallback();

      const store = createPlayerStore();
      const cleanup = initAnalyticsTelemetry(store);
      initAnalyticsTelemetry(store); // idempotent

      const ep = {
        slug: 'ep-001',
        episodeNumber: 1,
        title: 'Episódio 1',
        audioUrl: 'https://cdn.example.com/ep-001.mp3',
        coverImage: '/images/podcast-cover.svg',
        episodePath: '/episodios/ep-001/',
      };

      // Audio events via playerStore
      store.playEpisode(ep, 'hero');
      store.updateTime(100, 400, 10_000);
      store.setPlaybackRate(1.5);
      store.pause();

      // Media toggle, video start/progress, and theme toggle events
      window.dispatchEvent(
        new CustomEvent('cc:media-mode-toggle', {
          detail: { episodeSlug: 'ep-001', mode: 'video' },
        }),
      );
      window.dispatchEvent(
        new CustomEvent('cc:video-telemetry', {
          detail: { type: 'watch_start', episodeSlug: 'ep-001', youtubeId: 'dQw4w9WgXcQ' },
        }),
      );
      window.dispatchEvent(
        new CustomEvent('cc:video-telemetry', {
          detail: {
            type: 'watch_progress',
            episodeSlug: 'ep-001',
            youtubeId: 'dQw4w9WgXcQ',
            milestone: 50,
          },
        }),
      );
      window.dispatchEvent(
        new CustomEvent('cc:theme-change', {
          detail: { theme: 'dark' },
        }),
      );

      // Declarative outbound subscribe and resource link clicks
      const subLink = document.createElement('a');
      subLink.dataset.trackSubscribe = 'spotify';
      subLink.dataset.trackPlacement = 'hero';
      document.body.appendChild(subLink);
      subLink.click();
      subLink.remove();

      const resLink = document.createElement('a');
      resLink.dataset.trackResource = '';
      resLink.dataset.episodeSlug = 'ep-001';
      resLink.dataset.linkUrl = 'https://www.cncf.io/';
      resLink.dataset.linkTitle = 'CNCF';
      document.body.appendChild(resLink);
      resLink.click();
      resLink.remove();

      cleanup();

      const firedNames = gtagMock.mock.calls.map((call) => call[1]);
      expect(firedNames).toEqual([
        'audio_play',
        'audio_progress',
        'audio_speed_change',
        'audio_pause',
        'media_mode_toggle',
        'video_watch_start',
        'video_watch_progress',
        'theme_toggle',
        'subscribe_click',
        'resource_click',
      ]);
    });
  });
});
