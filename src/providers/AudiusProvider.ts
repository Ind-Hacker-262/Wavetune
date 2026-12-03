import type { AlbumSummary, Artist, ArtworkSet, SearchResults, Track } from '../types/music';
import { ProviderError, type MusicProvider } from './MusicProvider';

type AudiusArtwork = {
  '150x150'?: unknown;
  '480x480'?: unknown;
  '1000x1000'?: unknown;
};

type AudiusUserRaw = {
  id?: unknown;
  name?: unknown;
  handle?: unknown;
  is_verified?: unknown;
  follower_count?: unknown;
  track_count?: unknown;
  profile_picture?: AudiusArtwork | null;
};

type AudiusTrackRaw = {
  id?: unknown;
  title?: unknown;
  duration?: unknown;
  genre?: unknown;
  mood?: unknown;
  play_count?: unknown;
  permalink?: unknown;
  is_streamable?: unknown;
  is_delete?: unknown;
  stream_conditions?: unknown;
  access?: { stream?: unknown } | null;
  artwork?: AudiusArtwork | null;
  user?: AudiusUserRaw | null;
};

type AudiusPlaylistRaw = {
  id?: unknown;
  playlist_name?: unknown;
  is_album?: unknown;
  track_count?: unknown;
  artwork?: AudiusArtwork | null;
  user?: AudiusUserRaw | null;
  tracks?: unknown;
};

const DEFAULT_BASE_URL = 'https://api.audius.co/v1';
const REQUEST_TIMEOUT_MS = 12000;

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function mapArtwork(raw: AudiusArtwork | null | undefined): ArtworkSet | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const small = asString(raw['150x150']);
  const medium = asString(raw['480x480']);
  const large = asString(raw['1000x1000']);
  if (!small && !medium && !large) return undefined;
  return { small, medium, large };
}

function buildTrackStreamUrl(baseUrl: string, trackId: string, appName: string): string {
  const params = new URLSearchParams({ app_name: appName });
  return `${baseUrl}/tracks/${encodeURIComponent(trackId)}/stream?${params.toString()}`;
}

export function mapAudiusTrack(
  raw: unknown,
  baseUrl = DEFAULT_BASE_URL,
  appName = 'WaveTune'
): Track | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as AudiusTrackRaw;
  const id = asString(item.id);
  const title = asString(item.title);
  const artistName = asString(item.user?.name) ?? asString(item.user?.handle);
  if (!id || !title || !artistName) return null;

  const isDeleted = item.is_delete === true;
  const hasStreamGate = item.stream_conditions != null && item.access?.stream !== true;
  // Audius omits is_streamable on some sub-resources; only false explicitly blocks streaming.
  const explicitlyBlocked = item.is_streamable === false;
  const isPlayable = !isDeleted && !hasStreamGate && !explicitlyBlocked;

  let unplayableReason: string | undefined;
  if (isDeleted) unplayableReason = 'Track removed by artist';
  else if (hasStreamGate) unplayableReason = 'Gated stream requires artist access';
  else if (explicitlyBlocked) unplayableReason = 'Streaming disabled by rightsholder';

  const permalink = asString(item.permalink);

  return {
    id,
    provider: 'audius',
    title,
    artist: artistName,
    artistId: asString(item.user?.id),
    genre: asString(item.genre),
    mood: asString(item.mood),
    durationSeconds: Math.max(0, asNumber(item.duration) ?? 0),
    artwork: mapArtwork(item.artwork),
    streamUrl: isPlayable ? buildTrackStreamUrl(baseUrl, id, appName) : undefined,
    permalinkUrl: permalink ? `https://audius.co${permalink}` : undefined,
    playCount: asNumber(item.play_count),
    isPlayable,
    unplayableReason,
  };
}

export function mapAudiusArtist(raw: unknown): Artist | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as AudiusUserRaw;
  const id = asString(item.id);
  const name = asString(item.name) ?? asString(item.handle);
  if (!id || !name) return null;
  return {
    id,
    provider: 'audius',
    name,
    handle: asString(item.handle),
    artwork: mapArtwork(item.profile_picture),
    followerCount: asNumber(item.follower_count),
    trackCount: asNumber(item.track_count),
    isVerified: item.is_verified === true,
  };
}

export function mapAudiusAlbumOrPlaylist(
  raw: unknown,
  baseUrl = DEFAULT_BASE_URL,
  appName = 'WaveTune'
): AlbumSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as AudiusPlaylistRaw;
  const id = asString(item.id);
  const title = asString(item.playlist_name);
  if (!id || !title) return null;
  const artistName = asString(item.user?.name) ?? asString(item.user?.handle) ?? 'Audius Creator';
  const rawTracks = Array.isArray(item.tracks) ? item.tracks : undefined;
  const tracks = rawTracks
    ?.map((t) => mapAudiusTrack(t, baseUrl, appName))
    .filter((t): t is Track => t !== null);

  return {
    id,
    provider: 'audius',
    title,
    artistName,
    artistId: asString(item.user?.id),
    artwork: mapArtwork(item.artwork),
    trackCount: asNumber(item.track_count) ?? tracks?.length,
    isAlbum: item.is_album === true,
    tracks,
  };
}

export type AudiusProviderOptions = {
  baseUrl?: string;
  appName?: string;
  apiKey?: string;
  fetchFn?: typeof fetch;
};

function isHostedHttpsWeb(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    window.location?.protocol === 'https:'
  );
}

export class AudiusProvider implements MusicProvider {
  readonly id = 'audius' as const;
  readonly displayName = 'Audius';
  readonly attributionNote = 'Streams & metadata powered by Audius Open Audio Network.';

  private readonly baseUrl: string;
  private readonly appName: string;
  private readonly apiKey?: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: AudiusProviderOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.appName = options.appName ?? process.env.EXPO_PUBLIC_AUDIUS_APP_NAME ?? 'WaveTune';
    this.apiKey = options.apiKey ?? process.env.EXPO_PUBLIC_AUDIUS_API_KEY;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  private async requestJson<T>(path: string, query: Record<string, string | number | undefined> = {}): Promise<T> {
    const params = new URLSearchParams();
    params.set('app_name', this.appName);
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '') params.set(k, String(v));
    }

    const url = `${this.baseUrl}${path}?${params.toString()}`;
    const useProxy = isHostedHttpsWeb() && this.baseUrl === DEFAULT_BASE_URL;
    const proxyParams = new URLSearchParams(params);
    proxyParams.set('path', path);
    const requestUrl = useProxy ? `/api/audius?${proxyParams.toString()}` : url;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (!useProxy && this.apiKey) headers['x-api-key'] = this.apiKey;

      let res = await this.fetchFn(requestUrl, { headers, signal: controller.signal });
      if (useProxy && res.status === 404) {
        const fallbackHeaders: Record<string, string> = { Accept: 'application/json' };
        if (this.apiKey) fallbackHeaders['x-api-key'] = this.apiKey;
        res = await this.fetchFn(url, { headers: fallbackHeaders, signal: controller.signal });
      }
      if (res.status === 429) {
        const retryHeader = res.headers.get('Retry-After');
        const retryAfter = retryHeader ? Number(retryHeader) : undefined;
        throw new ProviderError(
          'Audius rate limit reached. Please wait a moment and retry.',
          'RATE_LIMIT',
          Number.isFinite(retryAfter) ? retryAfter : undefined
        );
      }
      if (!res.ok) {
        throw new ProviderError(
          `Audius request failed (${res.status}).`,
          res.status >= 500 ? 'UNAVAILABLE' : 'INVALID_RESPONSE'
        );
      }
      const payload = (await res.json()) as { data?: T } | null;
      if (!payload || typeof payload !== 'object' || !('data' in payload) || payload.data === undefined) {
        throw new ProviderError('Unexpected response format from Audius.', 'INVALID_RESPONSE');
      }
      return payload.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ProviderError('Audius request timed out. Check your connection.', 'TIMEOUT');
      }
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      throw new ProviderError(
        `Unable to reach Audius${detail}. Check your internet connection.`,
        'NETWORK'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async getTrendingTracks(limit = 20, genre?: string): Promise<Track[]> {
    const data = await this.requestJson<unknown[]>('/tracks/trending', {
      limit,
      genre,
      time: 'week',
    });
    if (!Array.isArray(data)) {
      throw new ProviderError('Invalid trending tracks payload.', 'INVALID_RESPONSE');
    }
    return data
      .map((t) => mapAudiusTrack(t, this.baseUrl, this.appName))
      .filter((t): t is Track => t !== null);
  }

  async getTracksByQuery(query: string, limit = 15): Promise<Track[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const data = await this.requestJson<unknown[]>('/tracks/search', {
      query: trimmed,
      limit,
    });
    if (!Array.isArray(data)) {
      throw new ProviderError('Invalid track search payload.', 'INVALID_RESPONSE');
    }
    return data
      .map((t) => mapAudiusTrack(t, this.baseUrl, this.appName))
      .filter((t): t is Track => t !== null);
  }

  async getFeaturedPlaylists(limit = 10): Promise<AlbumSummary[]> {
    const data = await this.requestJson<unknown[]>('/playlists/trending', {
      limit,
      time: 'week',
    });
    if (!Array.isArray(data)) {
      throw new ProviderError('Invalid featured playlists payload.', 'INVALID_RESPONSE');
    }
    return data
      .map((p) => mapAudiusAlbumOrPlaylist(p, this.baseUrl, this.appName))
      .filter((p): p is AlbumSummary => p !== null);
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    const data = await this.requestJson<unknown[]>(`/playlists/${encodeURIComponent(playlistId)}/tracks`);
    if (!Array.isArray(data)) {
      throw new ProviderError('Invalid playlist tracks payload.', 'INVALID_RESPONSE');
    }
    return data
      .map((t) => mapAudiusTrack(t, this.baseUrl, this.appName))
      .filter((t): t is Track => t !== null);
  }

  async getArtistTracks(artistId: string, limit = 20): Promise<Track[]> {
    const data = await this.requestJson<unknown[]>(`/users/${encodeURIComponent(artistId)}/tracks`, {
      limit,
    });
    if (!Array.isArray(data)) return [];
    return data
      .map((t) => mapAudiusTrack(t, this.baseUrl, this.appName))
      .filter((t): t is Track => t !== null);
  }

  async getRecommendedTracks(seedTrack?: Track, limit = 15): Promise<Track[]> {
    if (seedTrack?.genre) {
      const genreMatches = await this.getTrendingTracks(limit + 2, seedTrack.genre);
      const filtered = genreMatches.filter((t) => t.id !== seedTrack.id && t.isPlayable);
      if (filtered.length > 0) return filtered.slice(0, limit);
    }
    const trending = await this.getTrendingTracks(limit + 2);
    return trending.filter((t) => t.id !== seedTrack?.id && t.isPlayable).slice(0, limit);
  }

  async search(query: string, limit = 15): Promise<SearchResults> {
    const trimmed = query.trim();
    if (!trimmed) return { tracks: [], artists: [], albums: [] };

    const [rawTracks, rawArtists, rawPlaylists] = await Promise.all([
      this.requestJson<unknown[]>('/tracks/search', { query: trimmed, limit }),
      this.requestJson<unknown[]>('/users/search', { query: trimmed, limit: Math.min(limit, 10) }),
      this.requestJson<unknown[]>('/playlists/search', { query: trimmed, limit: Math.min(limit, 10) }),
    ]);

    const tracks = Array.isArray(rawTracks)
      ? rawTracks.map((t) => mapAudiusTrack(t, this.baseUrl, this.appName)).filter((t): t is Track => t !== null)
      : [];
    const artists = Array.isArray(rawArtists)
      ? rawArtists.map(mapAudiusArtist).filter((a): a is Artist => a !== null)
      : [];
    const albums = Array.isArray(rawPlaylists)
      ? rawPlaylists
          .map((p) => mapAudiusAlbumOrPlaylist(p, this.baseUrl, this.appName))
          .filter((a): a is AlbumSummary => a !== null)
      : [];

    return { tracks, artists, albums };
  }

  getStreamUrl(track: Track): string {
    if (!track.isPlayable) {
      throw new ProviderError(
        track.unplayableReason ?? 'This track is not licensed for streaming.',
        'UNAVAILABLE'
      );
    }
    return track.streamUrl ?? buildTrackStreamUrl(this.baseUrl, track.id, this.appName);
  }
}
