import type { LyricsResult, Track } from '../types/music';
import { parseLrcLyrics } from '../utils/format';

const LRCLIB_BASE_URL = 'https://lrclib.net';
const LYRICS_TIMEOUT_MS = 10000;
const LYRICS_CLIENT_HEADER = 'WaveTune/1.0.0 (https://audius.co)';

type LrclibRecord = {
  id?: unknown;
  trackName?: unknown;
  artistName?: unknown;
  plainLyrics?: unknown;
  syncedLyrics?: unknown;
  instrumental?: unknown;
};

export class LyricsError extends Error {
  readonly code: 'RATE_LIMIT' | 'NETWORK' | 'TIMEOUT' | 'HTTP_ERROR';
  readonly retryAfterSeconds?: number;

  constructor(message: string, code: LyricsError['code'], retryAfterSeconds?: number) {
    super(message);
    this.name = 'LyricsError';
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Strip common mix/feat tags so LRCLIB search matches indie titles more reliably. */
export function cleanTrackTitleForLyrics(title: string): string {
  return title
    .replace(/\s*[\(\[][^)\]]*(feat\.|ft\.|prod\.|remix|edit|vip|mix)[^)\]]*[\)\]]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapLrclibRecord(raw: LrclibRecord, fallbackTrack: Track): LyricsResult | null {
  const plainLyrics =
    typeof raw.plainLyrics === 'string' && raw.plainLyrics.trim().length > 0
      ? raw.plainLyrics.trim()
      : null;
  const syncedRaw =
    typeof raw.syncedLyrics === 'string' && raw.syncedLyrics.trim().length > 0
      ? raw.syncedLyrics
      : null;
  const syncedLyrics = syncedRaw ? parseLrcLyrics(syncedRaw) : [];
  const instrumental = raw.instrumental === true;

  if (!instrumental && !plainLyrics && syncedLyrics.length === 0) {
    return null;
  }

  return {
    trackName:
      typeof raw.trackName === 'string' && raw.trackName.trim()
        ? raw.trackName.trim()
        : fallbackTrack.title,
    artistName:
      typeof raw.artistName === 'string' && raw.artistName.trim()
        ? raw.artistName.trim()
        : fallbackTrack.artist,
    plainLyrics,
    syncedLyrics,
    instrumental,
    source: 'lrclib',
  };
}

async function fetchLrclibJson<T>(path: string, fetchFn: typeof fetch): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LYRICS_TIMEOUT_MS);

  try {
    const res = await fetchFn(`${LRCLIB_BASE_URL}${path}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': LYRICS_CLIENT_HEADER,
        'Lrclib-Client': LYRICS_CLIENT_HEADER,
      },
      signal: controller.signal,
    });

    if (res.status === 404) return null;
    if (res.status === 429) {
      const retryRaw = res.headers.get('Retry-After');
      const retryAfter = retryRaw ? Number(retryRaw) : undefined;
      throw new LyricsError(
        'LRCLIB rate limit reached. Please wait a moment and retry.',
        'RATE_LIMIT',
        Number.isFinite(retryAfter) ? retryAfter : undefined
      );
    }
    if (!res.ok) {
      throw new LyricsError(`LRCLIB error (${res.status}).`, 'HTTP_ERROR');
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof LyricsError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new LyricsError('Lyrics request timed out.', 'TIMEOUT');
    }
    throw new LyricsError('Unable to reach LRCLIB. Check your connection.', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

const memoryCache = new Map<string, LyricsResult | null>();

export function clearLyricsCache(): void {
  memoryCache.clear();
}

export async function fetchLyricsForTrack(
  track: Track,
  options: { fetchFn?: typeof fetch; bypassCache?: boolean } = {}
): Promise<LyricsResult | null> {
  const fetchFn = options.fetchFn ?? fetch;
  if (!options.bypassCache && memoryCache.has(track.id)) {
    return memoryCache.get(track.id) ?? null;
  }

  const cleanedTitle = cleanTrackTitleForLyrics(track.title) || track.title;
  const getParams = new URLSearchParams({
    track_name: cleanedTitle,
    artist_name: track.artist,
  });
  if (track.albumTitle) getParams.set('album_name', track.albumTitle);
  if (track.durationSeconds > 0) {
    getParams.set('duration', String(Math.round(track.durationSeconds)));
  }

  const exact = await fetchLrclibJson<LrclibRecord>(`/api/get?${getParams.toString()}`, fetchFn);
  if (exact) {
    const mapped = mapLrclibRecord(exact, track);
    if (mapped) {
      memoryCache.set(track.id, mapped);
      return mapped;
    }
  }

  const searchParams = new URLSearchParams({
    track_name: cleanedTitle,
    artist_name: track.artist,
  });
  const candidates = await fetchLrclibJson<LrclibRecord[]>(
    `/api/search?${searchParams.toString()}`,
    fetchFn
  );

  if (Array.isArray(candidates)) {
    const mappedCandidates = candidates
      .map((item) => mapLrclibRecord(item, track))
      .filter((item): item is LyricsResult => item !== null);

    const best =
      mappedCandidates.find((c) => c.syncedLyrics.length > 0) ?? mappedCandidates[0] ?? null;
    memoryCache.set(track.id, best);
    return best;
  }

  memoryCache.set(track.id, null);
  return null;
}
