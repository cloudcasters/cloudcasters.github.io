import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  importEpisodes,
  normalizeDuration,
  parsePodcastRss,
  parseYoutubeFeed,
  renderEpisodeMdx,
  slugifyTitle,
} from '../../scripts/import-episodes';
import { episodeSchema } from '../../src/content/schema';

const sampleRssXml = readFileSync(
  resolve(process.cwd(), 'tests/scripts/fixtures/sample-rss.xml'),
  'utf-8',
);
const sampleYtXml = readFileSync(
  resolve(process.cwd(), 'tests/scripts/fixtures/sample-yt.xml'),
  'utf-8',
);

describe('import-episodes script (scripts/import-episodes.ts)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'cc-import-test-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  describe('helpers', () => {
    it('generates clean ASCII kebab-case slugs with zero-padded episode numbers', () => {
      expect(slugifyTitle('Kubernetes sem Dor: Operação em Produção!', 4)).toBe(
        'ep-004-kubernetes-sem-dor-operacao-em-producao',
      );
      expect(slugifyTitle('   ', 12)).toBe('ep-012');
    });

    it('normalizes numeric seconds, MM:SS, HH:MM:SS, and invalid durations', () => {
      expect(normalizeDuration(2730)).toEqual({ duration: '45:30', durationSeconds: 2730 });
      expect(normalizeDuration('01:02:15')).toEqual({ duration: '1:02:15', durationSeconds: 3735 });
      expect(normalizeDuration('38:45')).toEqual({ duration: '38:45', durationSeconds: 2325 });
      expect(normalizeDuration(undefined)).toEqual({ duration: '00:00', durationSeconds: 0 });
    });
  });

  describe('RSS + YouTube parsing', () => {
    it('parses RSS episodes, matches YouTube video IDs, and satisfies episodeSchema', () => {
      const ytMap = parseYoutubeFeed(sampleYtXml);
      const episodes = parsePodcastRss(sampleRssXml, ytMap);

      expect(episodes).toHaveLength(2);

      const ep4 = episodes.find((e) => e.episodeNumber === 4)!;
      const ep5 = episodes.find((e) => e.episodeNumber === 5)!;

      expect(ep4.youtubeId).toBe('AbCdEf12345');
      expect(ep4.duration).toBe('45:30');
      expect(ep4.coverImage).toBe('https://cdn.cloudcasters.example/cover.jpg');
      expect(ep4.summary).toBe(
        'Boas práticas reais de Kubernetes em produção com foco em simplicidade.',
      );
      expect(ep4.tags).toEqual(['kubernetes', 'devops', 'producao']);

      expect(ep5.youtubeId).toBeUndefined();
      expect(ep5.duration).toBe('1:02:15');
      expect(ep5.season).toBe(2);
      expect(ep5.coverImage).toBe('https://cdn.cloudcasters.example/ep-005.jpg');
      expect(ep5.tags).toEqual(['finops', 'cloud']);

      // Validate both against the production Zod Content Collection schema
      for (const ep of episodes) {
        expect(() => episodeSchema.parse(ep.frontmatter)).not.toThrow();
      }
    });

    it('renders clean YAML frontmatter and markdown show notes body', () => {
      const [ep] = parsePodcastRss(sampleRssXml, parseYoutubeFeed(sampleYtXml));
      const mdx = renderEpisodeMdx(ep!);

      expect(mdx).toContain('---');
      expect(mdx).toContain("locale: 'pt-br'");
      expect(mdx).toContain("youtubeId: 'AbCdEf12345'");
      expect(mdx).toContain('## Notas do episódio');
    });
  });

  describe('idempotency, non-overwrite protection, and dry-run', () => {
    it('scaffolds new MDX files on first run and is strictly idempotent on second run', () => {
      const firstRun = importEpisodes({
        rssXml: sampleRssXml,
        youtubeXml: sampleYtXml,
        outputDir: tempDir,
      });

      expect(firstRun.created).toHaveLength(2);
      expect(firstRun.skipped).toHaveLength(0);

      // Simulate host hand-editing episode #4 show notes
      const ep4Path = firstRun.created.find((p) => p.includes('ep-004'))!;
      const customContent = `${readFileSync(ep4Path, 'utf-8')}\n<!-- custom host notes -->\n`;
      writeFileSync(ep4Path, customContent, 'utf-8');

      // Second run must create 0 files and preserve hand-edited content byte-for-byte
      const secondRun = importEpisodes({
        rssXml: sampleRssXml,
        youtubeXml: sampleYtXml,
        outputDir: tempDir,
      });

      expect(secondRun.created).toHaveLength(0);
      expect(secondRun.skipped).toHaveLength(2);
      expect(readFileSync(ep4Path, 'utf-8')).toBe(customContent);
    });

    it('reports planned files in dryRun mode without writing anything to disk', () => {
      const dryResult = importEpisodes({
        rssXml: sampleRssXml,
        youtubeXml: sampleYtXml,
        outputDir: tempDir,
        dryRun: true,
      });

      expect(dryResult.created).toHaveLength(2);

      // Actual run immediately after dryRun still creates both files (proving dryRun wrote nothing)
      const realResult = importEpisodes({
        rssXml: sampleRssXml,
        youtubeXml: sampleYtXml,
        outputDir: tempDir,
        dryRun: false,
      });
      expect(realResult.created).toHaveLength(2);
    });
  });
});
