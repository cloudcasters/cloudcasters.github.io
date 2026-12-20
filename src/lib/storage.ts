export const STORAGE_KEYS = {
  theme: 'cc-theme',
  consent: 'cc-consent',
  playerState: 'cc-player-state',
} as const;

export const MAX_STORED_EPISODE_POSITIONS = 200;

export type Theme = 'light' | 'dark';
export type ConsentAnalyticsStatus = 'granted' | 'denied';
export type PlaybackRate = 1 | 1.25 | 1.5 | 2;

export interface ConsentRecord {
  version: 1;
  analytics: ConsentAnalyticsStatus;
  updatedAt: string;
}

export interface EpisodePlaybackProgress {
  currentTimeSec: number;
  durationSec: number;
  completed: boolean;
  updatedAt: string;
}

export interface ActiveEpisodeSnapshot {
  slug: string;
  episodeNumber: number;
  title: string;
  audioUrl: string;
  coverImage: string;
  episodePath: string;
}

export interface PlayerPersistedState {
  version: 1;
  activeEpisode: ActiveEpisodeSnapshot | null;
  playbackRate: PlaybackRate;
  volume: number;
  muted: boolean;
  isMinimized: boolean;
  positions: Record<string, EpisodePlaybackProgress>;
}

const VALID_PLAYBACK_RATES: readonly PlaybackRate[] = [1, 1.25, 1.5, 2];

const memoryFallback = new Map<string, string>();

export function resetMemoryStorageFallback(): void {
  memoryFallback.clear();
}

export function createDefaultPlayerState(): PlayerPersistedState {
  return {
    version: 1,
    activeEpisode: null,
    playbackRate: 1,
    volume: 1,
    muted: false,
    isMinimized: false,
    positions: {},
  };
}

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const storage = window.localStorage;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  if (memoryFallback.has(key)) {
    return memoryFallback.get(key) ?? null;
  }

  const storage = getBrowserStorage();
  if (!storage) {
    return null;
  }

  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  const storage = getBrowserStorage();
  if (!storage) {
    memoryFallback.set(key, value);
    return;
  }

  try {
    storage.setItem(key, value);
    memoryFallback.delete(key);
  } catch {
    memoryFallback.set(key, value);
  }
}

function removeRaw(key: string): void {
  memoryFallback.delete(key);
  const storage = getBrowserStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage restriction errors when clearing
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value));
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseThemeValue(raw: string | null): Theme {
  return raw === 'light' ? 'light' : 'dark';
}

function parseConsentValue(raw: string | null): ConsentRecord | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return null;
    }
    if (parsed.version !== 1) {
      return null;
    }
    if (parsed.analytics !== 'granted' && parsed.analytics !== 'denied') {
      return null;
    }
    if (!isValidIsoTimestamp(parsed.updatedAt)) {
      return null;
    }

    return {
      version: 1,
      analytics: parsed.analytics,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

function sanitizePlaybackRate(value: unknown): PlaybackRate {
  return VALID_PLAYBACK_RATES.includes(value as PlaybackRate) ? (value as PlaybackRate) : 1;
}

function sanitizeVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 1;
  }
  return Math.min(1, Math.max(0, value));
}

function isSafeUrlOrPath(value: unknown): value is string {
  if (!isNonEmptyString(value)) {
    return false;
  }
  const trimmed = value.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  );
}

function isSafeRelativePath(value: unknown): value is string {
  if (!isNonEmptyString(value)) {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.startsWith('/') && !trimmed.startsWith('//');
}

export function parseActiveEpisodeSnapshot(value: unknown): ActiveEpisodeSnapshot | null {
  if (!isRecord(value)) {
    return null;
  }

  const episodeNumber = value.episodeNumber;
  if (
    !isNonEmptyString(value.slug) ||
    typeof episodeNumber !== 'number' ||
    !Number.isInteger(episodeNumber) ||
    episodeNumber < 0 ||
    !isNonEmptyString(value.title) ||
    !isSafeUrlOrPath(value.audioUrl) ||
    !isSafeUrlOrPath(value.coverImage) ||
    !isSafeRelativePath(value.episodePath)
  ) {
    return null;
  }

  return {
    slug: value.slug.trim(),
    episodeNumber,
    title: value.title.trim(),
    audioUrl: value.audioUrl.trim(),
    coverImage: value.coverImage.trim(),
    episodePath: value.episodePath.trim(),
  };
}

function sanitizeActiveEpisode(value: unknown): ActiveEpisodeSnapshot | null {
  return parseActiveEpisodeSnapshot(value);
}

function sanitizePositions(value: unknown): Record<string, EpisodePlaybackProgress> {
  if (!isRecord(value)) {
    return {};
  }

  const validEntries: Array<[string, EpisodePlaybackProgress]> = [];

  for (const [slug, entry] of Object.entries(value)) {
    if (!isNonEmptyString(slug) || !isRecord(entry)) {
      continue;
    }

    const { currentTimeSec, durationSec, completed, updatedAt } = entry;
    if (
      typeof currentTimeSec !== 'number' ||
      !Number.isFinite(currentTimeSec) ||
      currentTimeSec < 0 ||
      typeof durationSec !== 'number' ||
      !Number.isFinite(durationSec) ||
      durationSec < 0 ||
      typeof completed !== 'boolean' ||
      !isValidIsoTimestamp(updatedAt)
    ) {
      continue;
    }

    validEntries.push([
      slug,
      {
        currentTimeSec,
        durationSec,
        completed,
        updatedAt,
      },
    ]);
  }

  if (validEntries.length > MAX_STORED_EPISODE_POSITIONS) {
    validEntries.sort((a, b) => Date.parse(b[1].updatedAt) - Date.parse(a[1].updatedAt));
    validEntries.length = MAX_STORED_EPISODE_POSITIONS;
  }

  return Object.fromEntries(validEntries);
}

function sanitizePlayerState(parsed: unknown): PlayerPersistedState {
  if (!isRecord(parsed) || parsed.version !== 1) {
    return createDefaultPlayerState();
  }

  return {
    version: 1,
    activeEpisode: sanitizeActiveEpisode(parsed.activeEpisode),
    playbackRate: sanitizePlaybackRate(parsed.playbackRate),
    volume: sanitizeVolume(parsed.volume),
    muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    isMinimized: typeof parsed.isMinimized === 'boolean' ? parsed.isMinimized : false,
    positions: sanitizePositions(parsed.positions),
  };
}

export function getTheme(): Theme {
  return parseThemeValue(readRaw(STORAGE_KEYS.theme));
}

export function setTheme(theme: Theme): void {
  writeRaw(STORAGE_KEYS.theme, theme === 'dark' ? 'dark' : 'light');
}

export function getConsent(): ConsentRecord | null {
  return parseConsentValue(readRaw(STORAGE_KEYS.consent));
}

export function setConsent(
  analytics: ConsentAnalyticsStatus,
  now: Date = new Date(),
): ConsentRecord {
  const record: ConsentRecord = {
    version: 1,
    analytics,
    updatedAt: now.toISOString(),
  };
  writeRaw(STORAGE_KEYS.consent, JSON.stringify(record));
  return record;
}

export function clearConsent(): void {
  removeRaw(STORAGE_KEYS.consent);
}

export function getPlayerState(): PlayerPersistedState {
  const raw = readRaw(STORAGE_KEYS.playerState);
  if (!raw) {
    return createDefaultPlayerState();
  }

  try {
    return sanitizePlayerState(JSON.parse(raw));
  } catch {
    return createDefaultPlayerState();
  }
}

export function setPlayerState(state: PlayerPersistedState): PlayerPersistedState {
  const sanitized = sanitizePlayerState(state);
  writeRaw(STORAGE_KEYS.playerState, JSON.stringify(sanitized));
  return sanitized;
}

export function subscribeThemeChange(listener: (theme: Theme) => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handler = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEYS.theme && event.key !== null) {
      return;
    }
    listener(parseThemeValue(event.newValue));
  };

  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

export function subscribeConsentChange(
  listener: (consent: ConsentRecord | null) => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handler = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEYS.consent && event.key !== null) {
      return;
    }
    listener(parseConsentValue(event.newValue));
  };

  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
