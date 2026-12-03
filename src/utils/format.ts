import type { LyricLine, Track } from '../types/music';

/** Format seconds into m:ss (or h:mm:ss for long mixes). */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const secStr = seconds < 10 ? `0${seconds}` : `${seconds}`;
  if (hours > 0) {
    const minStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${hours}:${minStr}:${secStr}`;
  }
  return `${minutes}:${secStr}`;
}

/** Parse LRC timestamped lyrics into sorted { timeSeconds, text } lines. */
export function parseLrcLyrics(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    timeTagRegex.lastIndex = 0;
    while ((match = timeTagRegex.exec(rawLine)) !== null) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const fracRaw = match[3] ?? '0';
      const frac = Number(fracRaw.padEnd(3, '0')) / 1000;
      timestamps.push(min * 60 + sec + frac);
    }
    if (timestamps.length === 0) continue;
    const text = rawLine.replace(timeTagRegex, '').trim();
    if (!text) continue;
    for (const timeSeconds of timestamps) {
      lines.push({ timeSeconds, text });
    }
  }

  return lines.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

/** Return the active lyric line index for the current playback position. */
export function findActiveLyricIndex(lines: LyricLine[], currentTimeSeconds: number): number {
  if (lines.length === 0 || currentTimeSeconds < lines[0].timeSeconds) return -1;
  let low = 0;
  let high = lines.length - 1;
  let best = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].timeSeconds <= currentTimeSeconds) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

/** Fisher-Yates shuffle that optionally keeps the current track first. */
export function buildShuffledQueue(tracks: Track[], currentTrackId?: string): Track[] {
  if (tracks.length <= 1) return [...tracks];
  const rest = currentTrackId ? tracks.filter((t) => t.id !== currentTrackId) : [...tracks];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  if (!currentTrackId) return rest;
  const current = tracks.find((t) => t.id === currentTrackId);
  return current ? [current, ...rest] : rest;
}

/** Move an item in an array immutably; used for playlist reordering. */
export function reorderList<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}
