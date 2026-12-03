import type { AlbumSummary, SearchResults, Track } from '../types/music';
import { ProviderError, type MusicProvider } from './MusicProvider';

type YouTubeSearchItem = {
  id?: { videoId?: unknown } | null;
  snippet?: {
    title?: unknown;
    channelTitle?: unknown;
    thumbnails?: {
      default?: { url?: unknown };
      medium?: { url?: unknown };
      high?: { url?: unknown };
    };
  } | null;
};

type YouTubeVideoItem = {
  id?: unknown;
  contentDetails?: { duration?: unknown } | null;
  status?: { embeddable?: unknown } | null;
};

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const REQUEST_TIMEOUT_MS = 10000;

/** Parse ISO 8601 duration strings like PT3M45S or PT1H2M5S into seconds. */
export function parseIso8601Duration(iso: string | undefined): number {
  if (!iso) return 0;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const mins = Number(match[2] ?? 0);
  const secs = Number(match[3] ?? 0);
  return hours * 3600 + mins * 60 + secs;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function isYouTubeConfigured(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_YOUTUBE_API_KEY?.trim());
}

export class YouTubeEmbedProvider implements MusicProvider {
  readonly id = 'youtube' as const;
  readonly displayName = 'YouTube Music (Official Embed)';
  readonly attributionNote = 'Full tracks played via official YouTube IFrame Player.';

  private readonly apiKey?: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: { apiKey?: string; fetchFn?: typeof fetch } = {}) {
    this.apiKey = options.apiKey ?? process.env.EXPO_PUBLIC_YOUTUBE_API_KEY?.trim();
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  private assertKey(): string {
    if (!this.apiKey) {
      throw new ProviderError(
        'Missing EXPO_PUBLIC_YOUTUBE_API_KEY. Add a free Google YouTube Data API v3 key in .env.',
        'UNAVAILABLE'
      );
    }
    return this.apiKey;
  }

  private async requestJson<T>(path: string, params: URLSearchParams): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await this.fetchFn(`${YOUTUBE_API_BASE}${path}?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (res.status === 429) {
        throw new ProviderError('YouTube API rate limit reached.', 'RATE_LIMIT');
      }
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        if (bodyText.includes('quotaExceeded')) {
          throw new ProviderError(
            'Daily free YouTube API search quota reached. Try again tomorrow.',
            'RATE_LIMIT'
          );
        }
        throw new ProviderError(`YouTube API error (${res.status}).`, 'UNAVAILABLE');
      }
      return (await res.json()) as T;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ProviderError('YouTube search timed out.', 'TIMEOUT');
      }
      throw new ProviderError('Unable to reach YouTube API.', 'NETWORK');
    } finally {
      clearTimeout(timer);
    }
  }

  async getTrendingTracks(): Promise<Track[]> {
    return [];
  }

  async getTracksByQuery(query: string, limit = 12): Promise<Track[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const key = this.assertKey();

    const searchParams = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoCategoryId: '10',
      videoEmbeddable: 'true',
      maxResults: String(Math.min(limit, 20)),
      q: trimmed,
      key,
    });

    const searchPayload = await this.requestJson<{ items?: YouTubeSearchItem[] }>(
      '/search',
      searchParams
    );
    const items = Array.isArray(searchPayload.items) ? searchPayload.items : [];
    const videoIds = items
      .map((i) => (typeof i.id?.videoId === 'string' ? i.id.videoId : null))
      .filter((id): id is string => Boolean(id));

    if (videoIds.length === 0) return [];

    // Fetch exact durations and embeddability status (costs 1 quota unit).
    const detailMap = new Map<string, { duration: number; embeddable: boolean }>();
    try {
      const detailsParams = new URLSearchParams({
        part: 'contentDetails,status',
        id: videoIds.join(','),
        key,
      });
      const detailsPayload = await this.requestJson<{ items?: YouTubeVideoItem[] }>(
        '/videos',
        detailsParams
      );
      for (const v of detailsPayload.items ?? []) {
        if (typeof v.id !== 'string') continue;
        const duration = parseIso8601Duration(
          typeof v.contentDetails?.duration === 'string' ? v.contentDetails.duration : undefined
        );
        const embeddable = v.status?.embeddable !== false;
        detailMap.set(v.id, { duration, embeddable });
      }
    } catch {
      // Non-fatal: keep search items even if detail lookup fails.
    }

    const tracks: Track[] = [];
    for (const item of items) {
      const videoId = typeof item.id?.videoId === 'string' ? item.id.videoId : undefined;
      const rawTitle = typeof item.snippet?.title === 'string' ? item.snippet.title : undefined;
      const rawChannel =
        typeof item.snippet?.channelTitle === 'string' ? item.snippet.channelTitle : undefined;
      if (!videoId || !rawTitle) continue;

      const detail = detailMap.get(videoId);
      const isPlayable = detail ? detail.embeddable : true;

      const thumbs = item.snippet?.thumbnails;
      tracks.push({
        id: `yt_${videoId}`,
        provider: 'youtube',
        title: decodeHtmlEntities(rawTitle),
        artist: rawChannel ? decodeHtmlEntities(rawChannel.replace(/ - Topic$/i, '')) : 'YouTube',
        durationSeconds: detail?.duration ?? 0,
        artwork: {
          small: typeof thumbs?.default?.url === 'string' ? thumbs.default.url : undefined,
          medium: typeof thumbs?.medium?.url === 'string' ? thumbs.medium.url : undefined,
          large: typeof thumbs?.high?.url === 'string' ? thumbs.high.url : undefined,
        },
        youtubeVideoId: videoId,
        streamUrl: `https://www.youtube.com/embed/${videoId}?playsinline=1&enablejsapi=1`,
        permalinkUrl: `https://music.youtube.com/watch?v=${videoId}`,
        isPlayable,
        unplayableReason: isPlayable ? undefined : 'Embedding disabled by rights holder',
      });
    }

    return tracks;
  }

  async getFeaturedPlaylists(): Promise<AlbumSummary[]> {
    return [];
  }

  async getPlaylistTracks(): Promise<Track[]> {
    return [];
  }

  async getArtistTracks(): Promise<Track[]> {
    return [];
  }

  async getRecommendedTracks(): Promise<Track[]> {
    return [];
  }

  async search(query: string, limit = 12): Promise<SearchResults> {
    const tracks = await this.getTracksByQuery(query, limit);
    return { tracks, artists: [], albums: [] };
  }

  getStreamUrl(track: Track): string {
    if (!track.isPlayable || !track.youtubeVideoId) {
      throw new ProviderError(
        track.unplayableReason ?? 'This YouTube track cannot be embedded.',
        'UNAVAILABLE'
      );
    }
    return `https://www.youtube.com/embed/${track.youtubeVideoId}?playsinline=1&enablejsapi=1`;
  }
}
