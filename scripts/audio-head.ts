import {
  AUDIO_MIME_TYPES,
  MAX_AUDIO_LENGTH_BYTES,
  type AudioMimeType,
} from '../src/content/schema';

export const DEFAULT_HEAD_TIMEOUT_MS = 15_000;
export const DEFAULT_HEAD_CONCURRENCY = 5;
export const MAX_HEAD_RETRIES = 3;

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /^0\.0\.0\.0$/,
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^\[?::1\]?$/,
  /^\[?f[cd][0-9a-f]{2}:/i,
  /^\[?fe80:/i,
];

export function assertPublicHttpsAudioUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    throw new Error(`Invalid audio URL (empty or whitespace): "${raw}"`);
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Audio URL must use https:// protocol: "${trimmed}"`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`Audio URL must not contain embedded credentials: "${trimmed}"`);
  }
  if (PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(parsed.hostname))) {
    throw new Error(`Refusing to probe private/loopback audio host: "${parsed.hostname}"`);
  }
  return parsed;
}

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
  try {
    assertPublicHttpsAudioUrl(url);
  } catch (err) {
    return {
      ok: false,
      status: 0,
      acceptRanges: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = Math.min(60_000, Math.max(100, options.timeoutMs ?? DEFAULT_HEAD_TIMEOUT_MS));
  const maxRetries = Math.min(5, Math.max(0, Math.floor(options.maxRetries ?? MAX_HEAD_RETRIES)));
  const baseDelayMs = Math.min(10_000, Math.max(0, options.baseDelayMs ?? 300));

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

      if (response.url) {
        assertPublicHttpsAudioUrl(response.url);
      }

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

      const rawLength = response.headers.get('content-length')?.trim() ?? '';
      const parsedLength = /^\d+$/.test(rawLength) ? Number.parseInt(rawLength, 10) : Number.NaN;
      const validLength =
        Number.isSafeInteger(parsedLength) &&
        parsedLength > 0 &&
        parsedLength <= MAX_AUDIO_LENGTH_BYTES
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
