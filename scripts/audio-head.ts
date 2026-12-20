import {
  AUDIO_MIME_TYPES,
  MAX_AUDIO_LENGTH_BYTES,
  type AudioMimeType,
} from '../src/content/schema';

export const DEFAULT_HEAD_TIMEOUT_MS = 15_000;
export const DEFAULT_HEAD_CONCURRENCY = 5;
export const MAX_HEAD_RETRIES = 3;

export interface AudioHeadProbeResult {
  ok: boolean;
  status: number;
  audioLength?: number;
  audioMimeType?: AudioMimeType;
  acceptRanges: boolean;
  rawContentType?: string;
  warning?: string;
  error?: string;
}

export interface AudioHeadOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export function inferAudioMimeTypeFromFilename(pathOrUrl: string): AudioMimeType | null {
  const clean = pathOrUrl.split('?')[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.mp3')) return 'audio/mpeg';
  if (clean.endsWith('.m4a')) return 'audio/x-m4a';
  if (clean.endsWith('.mp4')) return 'audio/mp4';
  if (clean.endsWith('.ogg') || clean.endsWith('.oga')) return 'audio/ogg';
  if (clean.endsWith('.wav')) return 'audio/wav';
  return null;
}

export function normalizeAudioContentType(
  rawHeader: string | null | undefined,
  pathOrUrl: string,
): { mimeType?: AudioMimeType; warning?: string } {
  const base = rawHeader?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!base || base === 'application/octet-stream') {
    const inferred = inferAudioMimeTypeFromFilename(pathOrUrl);
    return {
      mimeType: inferred ?? undefined,
      warning: base
        ? `Received "${base}" for ${pathOrUrl}; fell back to extension MIME "${inferred ?? 'unknown'}"`
        : undefined,
    };
  }

  const mapped = base === 'audio/mp3' ? 'audio/mpeg' : base;
  if ((AUDIO_MIME_TYPES as readonly string[]).includes(mapped)) {
    return { mimeType: mapped as AudioMimeType, warning: undefined };
  }

  const inferred = inferAudioMimeTypeFromFilename(pathOrUrl);
  return {
    mimeType: inferred ?? undefined,
    warning: `Unexpected Content-Type "${base}" for ${pathOrUrl}; fell back to "${inferred ?? 'unknown'}"`,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function probeAudioHead(
  url: string,
  options: AudioHeadOptions = {},
): Promise<AudioHeadProbeResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_HEAD_TIMEOUT_MS;
  const maxRetries = options.maxRetries ?? MAX_HEAD_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? 300;

  let lastStatus = 0;
  let lastError: string | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timer);
      lastStatus = response.status;

      if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
        await sleep(baseDelayMs * 2 ** attempt);
        continue;
      }

      if (response.status !== 200) {
        return {
          ok: false,
          status: response.status,
          acceptRanges: false,
          error: `HTTP ${response.status} for ${url}`,
        };
      }

      const rawLength = response.headers.get('content-length');
      const parsedLength = rawLength ? Number.parseInt(rawLength, 10) : Number.NaN;
      const validLength =
        Number.isInteger(parsedLength) && parsedLength > 0 && parsedLength <= MAX_AUDIO_LENGTH_BYTES
          ? parsedLength
          : undefined;

      const acceptRangesHeader = (response.headers.get('accept-ranges') ?? '').toLowerCase();
      const acceptRanges = acceptRangesHeader.split(',').some((token) => token.trim() === 'bytes');
      const rawContentType = response.headers.get('content-type') ?? undefined;
      const { mimeType, warning } = normalizeAudioContentType(rawContentType, url);

      if (!validLength) {
        return {
          ok: false,
          status: response.status,
          acceptRanges,
          rawContentType,
          audioMimeType: mimeType,
          warning,
          error: `Missing or invalid Content-Length ("${rawLength ?? ''}") for ${url}`,
        };
      }

      return {
        ok: true,
        status: response.status,
        audioLength: validLength,
        audioMimeType: mimeType,
        acceptRanges,
        rawContentType,
        warning,
      };
    } catch (err) {
      clearTimeout(timer);
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < maxRetries) {
        await sleep(baseDelayMs * 2 ** attempt);
        continue;
      }
    }
  }

  return {
    ok: false,
    status: lastStatus,
    acceptRanges: false,
    error: lastError ?? `HTTP ${lastStatus} for ${url}`,
  };
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  const workerCount = Math.max(1, Math.min(limit, items.length));
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx] as T, idx);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}
