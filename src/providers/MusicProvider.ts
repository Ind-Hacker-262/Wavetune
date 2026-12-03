import type { AlbumSummary, ProviderId, SearchResults, Track } from '../types/music';

export class ProviderError extends Error {
  readonly code: 'NETWORK' | 'RATE_LIMIT' | 'UNAVAILABLE' | 'INVALID_RESPONSE' | 'TIMEOUT';
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    code: ProviderError['code'],
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface MusicProvider {
  readonly id: ProviderId;
  readonly displayName: string;
  readonly attributionNote: string;

  getTrendingTracks(limit?: number, genre?: string): Promise<Track[]>;
  getTracksByQuery(query: string, limit?: number): Promise<Track[]>;
  getFeaturedPlaylists(limit?: number): Promise<AlbumSummary[]>;
  getPlaylistTracks(playlistId: string): Promise<Track[]>;
  getArtistTracks(artistId: string, limit?: number): Promise<Track[]>;
  getRecommendedTracks(seedTrack?: Track, limit?: number): Promise<Track[]>;
  search(query: string, limit?: number): Promise<SearchResults>;
  getStreamUrl(track: Track): string;
}
