import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MediaToggle, {
  buildYoutubeEmbedUrl,
  buildYoutubeWatchUrl,
  computeVideoMilestones,
  resetYoutubeApiLoaderForTests,
} from '../../src/components/MediaToggle';
import { playerStore } from '../../src/lib/playerStore';
import { resetMemoryStorageFallback, type ActiveEpisodeSnapshot } from '../../src/lib/storage';

const sampleEpisode: ActiveEpisodeSnapshot = {
  slug: 'ep-001-bem-vindo',
  episodeNumber: 1,
  title: 'Bem-vindo ao Cloud Casters',
  audioUrl: 'https://cdn.example.com/ep-001.mp3',
  coverImage: '/images/podcast-cover.svg',
  episodePath: '/episodios/ep-001-bem-vindo/',
};

async function flushTicks(): Promise<void> {
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 30));
  await Promise.resolve();
}

describe('MediaToggle (src/components/MediaToggle.tsx)', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStorageFallback();
    playerStore.close();
    resetYoutubeApiLoaderForTests();
    delete (window as unknown as { YT?: unknown }).YT;
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    render(null, container);
    container.remove();
    vi.restoreAllMocks();
  });

  describe('pure helpers', () => {
    it('builds privacy-enhanced YouTube embed and direct watch URLs', () => {
      expect(buildYoutubeEmbedUrl('dQw4w9WgXcQ')).toBe(
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1&rel=0',
      );
      expect(buildYoutubeWatchUrl('dQw4w9WgXcQ')).toBe(
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      );
    });

    it('computes deduplicated video quartile milestones (25, 50, 75, 100)', () => {
      const emitted = new Set<25 | 50 | 75 | 100>();

      expect(computeVideoMilestones(0, 0, emitted)).toEqual([]);
      expect(computeVideoMilestones(10, 100, emitted)).toEqual([]);
      expect(computeVideoMilestones(25, 100, emitted)).toEqual([25]);
      expect(computeVideoMilestones(40, 100, emitted)).toEqual([]);
      expect(computeVideoMilestones(80, 100, emitted)).toEqual([50, 75]);
      expect(computeVideoMilestones(99, 100, emitted)).toEqual([100]);
      expect(computeVideoMilestones(100, 100, emitted)).toEqual([]);
    });
  });

  describe('interactive behavior and Audio/Video mutual pause', () => {
    it('defaults to Audio mode, switches to Video via click or ArrowRight, and supports keyboard navigation', async () => {
      const pauseVideoSpy = vi.fn();
      (window as unknown as { YT: unknown }).YT = {
        PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 },
        Player: class {
          pauseVideo = pauseVideoSpy;
          destroy = vi.fn();
          getCurrentTime = () => 0;
          getDuration = () => 100;
        },
      };

      render(
        <MediaToggle
          locale="pt-br"
          episode={sampleEpisode}
          youtubeId="dQw4w9WgXcQ"
          duration="38:45"
        />,
        container,
      );

      const audioTab = container.querySelector<HTMLButtonElement>('[data-media-tab="audio"]')!;
      const videoTab = container.querySelector<HTMLButtonElement>('[data-media-tab="video"]')!;

      expect(audioTab.getAttribute('aria-selected')).toBe('true');
      expect(videoTab.getAttribute('aria-selected')).toBe('false');
      expect(container.querySelector('iframe')).toBeNull();

      // Switch to Video via keyboard ArrowRight
      audioTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await flushTicks();

      expect(videoTab.getAttribute('aria-selected')).toBe('true');
      const iframe = container.querySelector('iframe');
      expect(iframe?.getAttribute('src')).toBe(
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1&rel=0',
      );

      // Switch back via ArrowLeft
      videoTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      await flushTicks();
      expect(audioTab.getAttribute('aria-selected')).toBe('true');
    });

    it('pauses PersistentPlayer when YouTube starts playing, and pauses YouTube when audio starts', async () => {
      let stateChangeHandler: ((ev: { data: number }) => void) | undefined;
      const pauseVideoSpy = vi.fn();

      (window as unknown as { YT: unknown }).YT = {
        PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 },
        Player: class {
          pauseVideo = pauseVideoSpy;
          destroy = vi.fn();
          getCurrentTime = () => 30;
          getDuration = () => 100;
          constructor(
            _el: unknown,
            opts: { events?: { onStateChange?: (ev: { data: number }) => void } },
          ) {
            stateChangeHandler = opts.events?.onStateChange;
          }
        },
      };

      render(
        <MediaToggle
          locale="pt-br"
          episode={sampleEpisode}
          youtubeId="dQw4w9WgXcQ"
          duration="38:45"
        />,
        container,
      );

      // Start audio playback first
      playerStore.playEpisode(sampleEpisode, 'detail');
      expect(playerStore.getSnapshot().isPlaying).toBe(true);

      // Switch to Video tab
      container.querySelector<HTMLButtonElement>('[data-media-tab="video"]')!.click();
      await flushTicks();

      // Simulate YouTube transitioning to PLAYING (state 1) -> must pause audio!
      stateChangeHandler?.({ data: 1 });
      expect(playerStore.getSnapshot().isPlaying).toBe(false);

      // Now start audio again -> must pause YouTube!
      playerStore.playEpisode(sampleEpisode, 'player');
      expect(pauseVideoSpy).toHaveBeenCalledTimes(1);
    });

    it('renders pt-BR fallback watch link when the YouTube IFrame API fails to load', async () => {
      render(
        <MediaToggle
          locale="pt-br"
          episode={sampleEpisode}
          youtubeId="dQw4w9WgXcQ"
          duration="38:45"
          youtubeApiLoader={() => Promise.reject(new Error('Blocked by extension'))}
        />,
        container,
      );

      container.querySelector<HTMLButtonElement>('[data-media-tab="video"]')!.click();
      await flushTicks();

      const fallback = container.querySelector('[data-video-fallback]');
      expect(fallback).not.toBeNull();
      expect(fallback?.textContent).toContain('Não foi possível carregar o player do YouTube');
      const link = fallback?.querySelector('a');
      expect(link?.getAttribute('href')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    });
  });
});
