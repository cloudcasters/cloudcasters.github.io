import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { episodeSchema } from '../../src/content/schema';
import { normalizeAudioContentType, probeAudioHead } from '../../scripts/audio-head';
import { verifyAudioMetadata } from '../../scripts/verify-audio-metadata';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cc-verify-audio-'));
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

function makeMdx(overrides: {
  title: string;
  slugKey: string;
  audioLength?: number;
  draft?: boolean;
}): string {
  const lengthLine =
    overrides.audioLength !== undefined ? `audioLength: ${overrides.audioLength}\n` : '';
  return `---
title: "${overrides.title}"
episodeNumber: 1
pubDate: 2026-01-15
duration: "30:00"
summary: "Resumo de teste."
coverImage: "/images/podcast-cover.png"
audioUrl: "https://pub-7ed25cc5e9064788bdd225755fb863d9.r2.dev/cloudcasters/${overrides.slugKey}.mp3"
${lengthLine}category: "cloudcasters"
guid: "cloudcasters:cloudcasters/${overrides.slugKey}.mp3"
locale: "pt-br"
draft: ${overrides.draft ? 'true' : 'false'}
---

Corpo do episódio com audioLength: 999 no texto que não deve ser tocado.
`;
}

describe('scripts/audio-head.ts & scripts/verify-audio-metadata.ts', () => {
  it('normalizes Content-Type headers safely without corrupting schema enum on octet-stream', () => {
    expect(normalizeAudioContentType('audio/mpeg; charset=binary', 'ep.mp3')).toEqual({
      mimeType: 'audio/mpeg',
      warning: undefined,
    });
    expect(normalizeAudioContentType('AUDIO/MP3', 'ep.mp3')).toEqual({
      mimeType: 'audio/mpeg',
      warning: undefined,
    });
    expect(normalizeAudioContentType('application/octet-stream', 'ep.m4a')).toEqual({
      mimeType: 'audio/x-m4a',
      warning: expect.stringMatching(/octet-stream/i),
    });
  });

  it('retries HTTP 429/503 with exponential backoff in probeAudioHead', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(
        new Response(null, {
          status: 200,
          headers: {
            'content-length': '123456',
            'content-type': 'audio/mpeg',
            'accept-ranges': 'bytes',
          },
        }),
      );

    const result = await probeAudioHead('https://example.com/ep.mp3', {
      fetchImpl: fetchMock,
      baseDelayMs: 1,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    expect(result.audioLength).toBe(123_456);
    expect(result.acceptRanges).toBe(true);
  });

  it('fails when Accept-Ranges: bytes is absent and skips draft episodes', async () => {
    const dir = createTempDir();
    writeFileSync(
      join(dir, 'ep-001.mdx'),
      makeMdx({ title: 'Published', slugKey: 'ep-001', audioLength: 1000 }),
      'utf8',
    );
    writeFileSync(
      join(dir, 'ep-draft.mdx'),
      makeMdx({ title: 'Draft', slugKey: 'ep-draft', draft: true }),
      'utf8',
    );

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, {
        status: 200,
        headers: {
          'content-length': '1000',
          'content-type': 'audio/mpeg',
        },
      }),
    );

    const report = await verifyAudioMetadata({
      episodesDir: dir,
      update: false,
      fetchImpl: fetchMock,
      baseDelayMs: 1,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => /accept-ranges/i.test(e))).toBe(true);
  });

  it('stages --update atomically: zero partial writes if any episode fails, and updates only YAML fence when all succeed', async () => {
    const dir = createTempDir();
    const ep1Path = join(dir, 'ep-001.mdx');
    const ep2Path = join(dir, 'ep-002.mdx');
    const ep1Original = makeMdx({ title: 'Ep 1', slugKey: 'ep-001', audioLength: 1000 });
    const ep2Original = makeMdx({ title: 'Ep 2', slugKey: 'ep-002', audioLength: 2000 });
    writeFileSync(ep1Path, ep1Original, 'utf8');
    writeFileSync(ep2Path, ep2Original, 'utf8');

    // Failure on ep-002 must leave ep-001 completely untouched on disk
    const failFetch = vi.fn<typeof fetch>(async (url) => {
      if (String(url).includes('ep-001')) {
        return new Response(null, {
          status: 200,
          headers: {
            'content-length': '55555',
            'content-type': 'audio/mpeg',
            'accept-ranges': 'bytes',
          },
        });
      }
      return new Response(null, { status: 404 });
    });

    const failedReport = await verifyAudioMetadata({
      episodesDir: dir,
      update: true,
      fetchImpl: failFetch,
      baseDelayMs: 1,
    });
    expect(failedReport.ok).toBe(false);
    expect(readFileSync(ep1Path, 'utf8')).toBe(ep1Original);

    // When all succeed, updates strictly within frontmatter fence and re-validates via episodeSchema
    const okFetch = vi.fn<typeof fetch>(async (url) => {
      const length = String(url).includes('ep-001') ? '55555' : '66666';
      return new Response(null, {
        status: 200,
        headers: {
          'content-length': length,
          'content-type': 'audio/mpeg',
          'accept-ranges': 'bytes',
        },
      });
    });

    const okReport = await verifyAudioMetadata({
      episodesDir: dir,
      update: true,
      fetchImpl: okFetch,
      baseDelayMs: 1,
    });
    expect(okReport.ok).toBe(true);
    expect(okReport.updated).toHaveLength(2);

    const updatedEp1 = readFileSync(ep1Path, 'utf8');
    const fmMatch = updatedEp1.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    expect(fmMatch).not.toBeNull();
    const parsed = episodeSchema.parse(parseYaml(fmMatch?.[1] ?? ''));
    expect(parsed.audioLength).toBe(55_555);
    expect(parsed.audioMimeType).toBe('audio/mpeg');
    expect(fmMatch?.[2]).toContain('audioLength: 999 no texto que não deve ser tocado');
  });

  it('blocks non-HTTPS, private/metadata hosts, credentials in URL, and non-numeric Content-Length', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    for (const unsafeUrl of [
      'http://example.com/ep.mp3',
      'https://127.0.0.1/ep.mp3',
      'https://169.254.169.254/latest/meta-data/',
      'https://localhost/ep.mp3',
      'https://user:pass@example.com/ep.mp3',
    ]) {
      const res = await probeAudioHead(unsafeUrl, { fetchImpl: fetchMock, baseDelayMs: 1 });
      expect(res.ok).toBe(false);
    }
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 200,
        headers: {
          'content-length': '12345bytes',
          'content-type': 'audio/mpeg',
          'accept-ranges': 'bytes',
        },
      }),
    );
    const badLen = await probeAudioHead('https://example.com/ep.mp3', {
      fetchImpl: fetchMock,
      baseDelayMs: 1,
    });
    expect(badLen.ok).toBe(false);
    expect(badLen.error).toMatch(/content-length/i);
  });
});
