export type ProviderId = 'audius' | 'youtube' | (string & {});

export type ArtworkSet = {
  small?: string;
  medium?: string;
  large?: string;
};

export type Artist = {
  id: string;
  provider: ProviderId;
  name: string;
  handle?: string;
  artwork?: ArtworkSet;
  followerCount?: number;
  trackCount?: number;
  isVerified?: boolean;
};

export type AlbumSummary = {
  id: string;
  provider: ProviderId;
  title: string;
  artistName: string;
  artistId?: string;
  artwork?: ArtworkSet;
  trackCount?: number;
  isAlbum: boolean;
  tracks?: Track[];
};

export type Track = {
  id: string;
  provider: ProviderId;
  title: string;
  artist: string;
  artistId?: string;
  albumTitle?: string;
  genre?: string;
  mood?: string;
  durationSeconds: number;
  artwork?: ArtworkSet;
  streamUrl?: string;
  youtubeVideoId?: string;
  permalinkUrl?: string;
  playCount?: number;
  /** True only when the provider reports an unrestricted, streamable audio source. */
  isPlayable: boolean;
  unplayableReason?: string;
};

export type SearchResults = {
  tracks: Track[];
  artists: Artist[];
  albums: AlbumSummary[];
};

export type UserPlaylist = {
  id: string;
  name: string;
  tracks: Track[];
  createdAt: string;
  updatedAt: string;
};

export type HistoryEntry = {
  track: Track;
  playedAt: string;
};

export type RepeatMode = 'off' | 'all' | 'one';

export type LyricLine = {
  timeSeconds: number;
  text: string;
};

export type LyricsResult = {
  trackName: string;
  artistName: string;
  plainLyrics: string | null;
  syncedLyrics: LyricLine[];
  instrumental: boolean;
  source: 'lrclib';
};

export type UserPreferences = {
  accentMode: 'violet' | 'indigo';
  compactRows: boolean;
  compactPlayer: boolean;
  keepScreenAwakeOnLyrics: boolean;
  autoplayNext: boolean;
  skipIntervalSeconds: 10 | 15 | 30;
  defaultVolume: number;
  queuePlacement: 'next' | 'end' | 'mix10';
};
