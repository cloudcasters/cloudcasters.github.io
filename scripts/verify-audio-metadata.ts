import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { episodeSchema, type AudioMimeType } from '../src/content/schema';
import { DEFAULT_HEAD_CONCURRENCY, mapWithConcurrency, probeAudioHead } from './audio-head';

export interface VerifyAudioOptions {
  episodesDir: string;
  update?: boolean;
  fetchImpl?: typeof fetch;
  baseDelayMs?: number;
}

export interface VerifyAudioReport {
  ok: boolean;
  checked: number;
  updated: string[];
  warnings: string[];
  errors: string[];
}

function splitFrontmatter(raw: string): { fence: string; body: string } | null {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n[\s\S]*)?$/);
  if (!match || match[1] === undefined) {
    return null;
  }
  return { fence: match[1], body: match[2] ?? '\n' };
}

function patchFrontmatterField(fence: string, key: string, renderedValue: string): string {
  const regex = new RegExp(`^(${key}:\\s*).*$`, 'm');
  if (regex.test(fence)) {
    return fence.replace(regex, `$1${renderedValue}`);
  }
  return `${fence.trimEnd()}\n${key}: ${renderedValue}`;
}

export async function verifyAudioMetadata(options: VerifyAudioOptions): Promise<VerifyAudioReport> {
  const warnings: string[] = [];
  const errors: string[] = [];
  const updated: string[] = [];

  if (!existsSync(options.episodesDir)) {
    return {
      ok: false,
      checked: 0,
      updated,
      warnings,
      errors: [`Episodes directory not found: ${options.episodesDir}`],
    };
  }

  const files = readdirSync(options.episodesDir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .sort();

  interface LoadedEpisode {
    file: string;
    fullPath: string;
    fence: string;
    body: string;
    audioUrl: string;
    audioLength?: number;
    audioMimeType: AudioMimeType;
  }

  const publishedEpisodes: LoadedEpisode[] = [];

  for (const file of files) {
    const fullPath = join(options.episodesDir, file);
    const raw = readFileSync(fullPath, 'utf8');
    const parts = splitFrontmatter(raw);
    if (!parts) {
      errors.push(`${file}: missing YAML frontmatter fence`);
      continue;
    }

    let parsedObj: unknown;
    try {
      parsedObj = parseYaml(parts.fence);
    } catch (err) {
      errors.push(`${file}: invalid YAML (${err instanceof Error ? err.message : String(err)})`);
      continue;
    }

    const parsed = episodeSchema.safeParse(parsedObj);
    if (!parsed.success) {
      errors.push(
        `${file}: schema error (${parsed.error.issues.map((i) => i.message).join('; ')})`,
      );
      continue;
    }

    if (parsed.data.draft) {
      continue;
    }

    publishedEpisodes.push({
      file,
      fullPath,
      fence: parts.fence,
      body: parts.body,
      audioUrl: parsed.data.audioUrl,
      audioLength: parsed.data.audioLength,
      audioMimeType: parsed.data.audioMimeType,
    });
  }

  if (errors.length > 0) {
    return { ok: false, checked: 0, updated, warnings, errors };
  }

  const probeResults = await mapWithConcurrency(
    publishedEpisodes,
    DEFAULT_HEAD_CONCURRENCY,
    async (ep) => {
      const probe = await probeAudioHead(ep.audioUrl, {
        fetchImpl: options.fetchImpl,
        baseDelayMs: options.baseDelayMs,
      });
      return { ep, probe };
    },
  );

  // Stage all updates in memory first -> true zero partial writes on any failure
  const stagedWrites: Array<{ fullPath: string; file: string; nextContent: string }> = [];

  for (const { ep, probe } of probeResults) {
    if (probe.warning) {
      warnings.push(`${ep.file}: ${probe.warning}`);
    }
    if (!probe.ok || !probe.audioLength) {
      errors.push(`${ep.file}: ${probe.error ?? `HTTP ${probe.status}`}`);
      continue;
    }
    if (!probe.acceptRanges) {
      errors.push(`${ep.file}: missing required "Accept-Ranges: bytes" header for ${ep.audioUrl}`);
      continue;
    }

    const nextMime = probe.audioMimeType ?? ep.audioMimeType;
    const lengthMismatch = ep.audioLength !== probe.audioLength;
    const mimeMismatch = ep.audioMimeType !== nextMime;

    if (lengthMismatch || mimeMismatch) {
      if (!options.update) {
        if (lengthMismatch) {
          errors.push(
            `${ep.file}: audioLength mismatch (frontmatter=${ep.audioLength}, remote=${probe.audioLength})`,
          );
        }
        if (mimeMismatch) {
          errors.push(
            `${ep.file}: audioMimeType mismatch (frontmatter=${ep.audioMimeType}, remote=${nextMime})`,
          );
        }
        continue;
      }

      let nextFence = patchFrontmatterField(ep.fence, 'audioLength', String(probe.audioLength));
      nextFence = patchFrontmatterField(nextFence, 'audioMimeType', JSON.stringify(nextMime));

      const revalidated = episodeSchema.safeParse(parseYaml(nextFence));
      if (!revalidated.success) {
        errors.push(
          `${ep.file}: updated frontmatter failed schema validation (${revalidated.error.issues.map((i) => i.message).join('; ')})`,
        );
        continue;
      }

      stagedWrites.push({
        fullPath: ep.fullPath,
        file: ep.file,
        nextContent: `---\n${nextFence}\n---${ep.body}`,
      });
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      checked: publishedEpisodes.length,
      updated: [],
      warnings,
      errors,
    };
  }

  for (const staged of stagedWrites) {
    writeFileSync(staged.fullPath, staged.nextContent, 'utf8');
    updated.push(staged.file);
  }

  return {
    ok: true,
    checked: publishedEpisodes.length,
    updated,
    warnings,
    errors,
  };
}

async function runCli(): Promise<void> {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const update = process.argv.slice(2).includes('--update');
  const episodesDir = resolve(process.cwd(), 'src/content/episodes/pt-br');
  const report = await verifyAudioMetadata({ episodesDir, update });

  for (const warning of report.warnings) {
    console.warn(`[warn] ${warning}`);
  }
  for (const error of report.errors) {
    console.error(`[error] ${error}`);
  }

  console.log(
    `Checked ${report.checked} published episode(s). Updated: ${report.updated.length}. Errors: ${report.errors.length}.`,
  );

  if (!report.ok) {
    process.exitCode = 1;
  }
}

const isDirectRun =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runCli().catch((err) => {
    console.error(
      '[verify-audio-metadata] Error:',
      err instanceof Error ? err.message : String(err),
    );
    process.exitCode = 1;
  });
}
