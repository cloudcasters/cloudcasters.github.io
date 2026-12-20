import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { episodeSchema } from '../../src/content/schema';
import {
  buildPublicR2Url,
  deriveImmutableGuid,
  listR2ObjectsViaS3,
  matchSpotifyAndR2,
  parseR2Key,
  seedEpisodes,
  type SeedManifestEntry,
} from '../../scripts/seed-episodes';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cc-seed-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('scripts/seed-episodes.ts', () => {
  describe('parseR2Key, buildPublicR2Url, and deriveImmutableGuid', () => {
    it('parses top-level <category>/<audio-file> keys and skips folder markers or nested paths', () => {
      expect(parseR2Key('cloudcasters/ep-001.mp3', 1024)).toEqual({
        category: 'cloudcasters',
        filename: 'ep-001.mp3',
        audioMimeType: 'audio/mpeg',
      });
      expect(parseR2Key('xp/Carreira 01.m4a', 2048)).toEqual({
        category: 'xp',
        filename: 'Carreira 01.m4a',
        audioMimeType: 'audio/x-m4a',
      });
      expect(parseR2Key('cloudcasters/', 0)).toBeNull();
      expect(parseR2Key('cloudcasters/zero.mp3', 0)).toBeNull();
      expect(parseR2Key('cloudcasters/nested/ep.mp3', 1024)).toBeNull();
      expect(parseR2Key('cloudcasters/readme.txt', 1024)).toBeNull();
    });

    it('percent-encodes R2 URL path segments and derives immutable GUID from R2 key', () => {
      expect(
        buildPublicR2Url(
          'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/',
          'xp/Episódio 01 (final).mp3',
        ),
      ).toBe(
        'https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/xp/Epis%C3%B3dio%2001%20(final).mp3',
      );
      expect(deriveImmutableGuid('xp/Episódio 01.mp3')).toBe('cloudcasters:xp/Episódio 01.mp3');
    });
  });

  describe('seedEpisodes (manifest, HEAD resolution, non-destructive idempotency)', () => {
    it('scaffolds schema-valid MDX files from a JSON manifest, handles multi-line descriptions, and skips existing files', async () => {
      const outputDir = createTempDir();
      const entries: SeedManifestEntry[] = [
        {
          title: 'Kubernetes em Produção',
          pubDate: '2025-05-10',
          duration: '45:20',
          summary: 'Primeira linha do resumo.\n\nSegunda linha com "aspas" e detalhes.',
          spotifyUrl: 'https://open.spotify.com/episode/73T94mdXZVd1wyOaUhCy89',
          category: 'cloudcasters',
          r2Key: 'cloudcasters/kubernetes.mp3',
          audioLength: 43_000_000,
          tags: ['cloud', 'arquitetura'],
        },
        {
          title: 'Profissão: Dev Lead',
          pubDate: '2025-06-01',
          durationMs: 2_400_000,
          summary: 'Conversa sobre liderança técnica.',
          spotifyUrl: 'https://open.spotify.com/episode/0jfOPlX9qccmyXK7ky3KgH',
          category: 'xp',
          r2Key: 'xp/profissao dev lead.mp3',
          audioLength: 38_000_000,
        },
      ];

      // Dry-run writes nothing
      const dryResult = await seedEpisodes({
        entries,
        outputDir,
        dryRun: true,
      });
      expect(dryResult.created).toHaveLength(2);
      expect(existsSync(join(outputDir, `${dryResult.created[0]}.mdx`))).toBe(false);

      // Real run writes valid MDX files
      const firstRun = await seedEpisodes({
        entries,
        outputDir,
        dryRun: false,
      });
      expect(firstRun.created).toHaveLength(2);
      expect(firstRun.skipped).toEqual([]);

      const firstFile = join(outputDir, `${firstRun.created[0]}.mdx`);
      const rawMdx = readFileSync(firstFile, 'utf8');
      const fmMatch = rawMdx.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      expect(fmMatch).not.toBeNull();
      const parsedFm = episodeSchema.parse(parseYaml(fmMatch?.[1] ?? ''));
      expect(parsedFm.category).toBe('cloudcasters');
      expect(parsedFm.guid).toBe('cloudcasters:cloudcasters/kubernetes.mp3');
      expect(parsedFm.audioLength).toBe(43_000_000);
      expect(parsedFm.summary).not.toContain('\n');
      expect(fmMatch?.[2]).toContain('Segunda linha com "aspas"');

      // Hand-edit the file and re-run -> non-destructive skip
      writeFileSync(firstFile, `${rawMdx}\n<!-- manual show notes -->\n`, 'utf8');
      const secondRun = await seedEpisodes({
        entries,
        outputDir,
        dryRun: false,
      });
      expect(secondRun.created).toEqual([]);
      expect(secondRun.skipped).toHaveLength(2);
      expect(readFileSync(firstFile, 'utf8')).toContain('<!-- manual show notes -->');
    });

    it('resolves omitted audioLength via HTTP HEAD (Option b) and skips HEAD when audioLength is already supplied', async () => {
      const outputDir = createTempDir();
      const headMock = vi.fn(async () => ({
        ok: true,
        status: 200,
        audioLength: 19_500_000,
        audioMimeType: 'audio/mpeg' as const,
        acceptRanges: true,
        rawContentType: 'audio/mpeg',
      }));

      const entries: SeedManifestEntry[] = [
        {
          title: 'Episódio Sem Tamanho',
          pubDate: '2025-07-01',
          duration: '20:00',
          summary: 'Resumo.',
          category: 'xp',
          r2Key: 'xp/sem-tamanho.mp3',
        },
        {
          title: 'Episódio Com Tamanho',
          pubDate: '2025-07-10',
          duration: '25:00',
          summary: 'Resumo 2.',
          category: 'xp',
          r2Key: 'xp/com-tamanho.mp3',
          audioLength: 24_000_000,
        },
      ];

      const result = await seedEpisodes({
        entries,
        outputDir,
        dryRun: false,
        headResolver: headMock,
      });

      expect(result.created).toHaveLength(2);
      expect(headMock).toHaveBeenCalledTimes(1);
    });

    it('matches separate Spotify and R2 lists and reports unmatched items', () => {
      const matched = matchSpotifyAndR2(
        [
          {
            id: 'ep1',
            name: 'Arquiteturas Multi Tenant',
            description: 'Sobre multi-tenancy.',
            duration_ms: 1_800_000,
            release_date: '2025-04-01',
            explicit: false,
          },
          {
            id: 'ep2',
            name: 'Unmatched Spotify Episode',
            description: 'Missing audio.',
            duration_ms: 1_200_000,
            release_date: '2025-04-10',
            explicit: false,
          },
        ],
        [
          { key: 'cloudcasters/arquiteturas-multi-tenant.mp3', size: 28_000_000 },
          { key: 'xp/orphan-file.mp3', size: 12_000_000 },
        ],
      );

      expect(matched.entries).toHaveLength(1);
      expect(matched.entries[0]?.category).toBe('cloudcasters');
      expect(matched.entries[0]?.audioLength).toBe(28_000_000);
      expect(matched.unmatchedSpotify).toEqual(['Unmatched Spotify Episode']);
      expect(matched.unmatchedR2).toEqual(['xp/orphan-file.mp3']);
    });

    it('escapes raw JSX/HTML delimiters in external summaries and rejects malformed R2 host identifiers', async () => {
      const outputDir = createTempDir();
      const res = await seedEpisodes({
        outputDir,
        dryRun: false,
        entries: [
          {
            title: 'Segurança em MDX',
            pubDate: '2025-08-01',
            duration: '15:00',
            summary: 'Evite <script>alert(1)</script> e {process.env.SECRET}.',
            category: 'cloudcasters',
            r2Key: 'cloudcasters/seguranca.mp3',
            audioLength: 10_000,
          },
        ],
      });
      const written = readFileSync(join(outputDir, `${res.created[0]}.mdx`), 'utf8');
      expect(written).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(written).toContain('\\{process.env.SECRET\\}');

      await expect(
        listR2ObjectsViaS3({
          accountId: 'evil.com#',
          accessKeyId: 'key',
          secretAccessKey: 'secret',
          bucket: 'cloudcasters-episodes',
        }),
      ).rejects.toThrow(/R2_ACCOUNT_ID/);
    });
  });
});
