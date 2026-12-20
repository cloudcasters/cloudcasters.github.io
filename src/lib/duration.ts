const DURATION_PATTERN = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;

export function isValidClockDuration(duration: string): boolean {
  const trimmed = duration.trim();
  if (trimmed.length > 16 || !DURATION_PATTERN.test(trimmed)) {
    return false;
  }
  const parts = trimmed.split(':').map((part) => Number.parseInt(part, 10));
  if (parts.length === 2) {
    const [, seconds] = parts as [number, number];
    return seconds >= 0 && seconds < 60;
  }
  if (parts.length === 3) {
    const [, minutes, seconds] = parts as [number, number, number];
    return minutes >= 0 && minutes < 60 && seconds >= 0 && seconds < 60;
  }
  return false;
}

export function parseDurationToSeconds(duration: string): number {
  if (!isValidClockDuration(duration)) {
    return 0;
  }
  const parts = duration
    .trim()
    .split(':')
    .map((part) => Number.parseInt(part, 10));
  if (parts.length === 2) {
    const [minutes, seconds] = parts as [number, number];
    return minutes * 60 + seconds;
  }
  const [hours, minutes, seconds] = parts as [number, number, number];
  return hours * 3600 + minutes * 60 + seconds;
}
