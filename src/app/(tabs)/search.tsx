import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { TAB_BAR_HEIGHT } from '@/components/MiniPlayer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { TrackActions } from '@/components/TrackActions';
import { TrackRow } from '@/components/TrackRow';
import { usePlayer } from '@/player/PlayerContext';
import { getMusicProvider, isYouTubeConfigured } from '@/providers';
import { WaveTheme } from '@/theme/tokens';
import type { AlbumSummary, Artist, SearchResults, Track } from '@/types/music';

type FilterTab = 'all' | 'tracks' | 'artists' | 'albums';

const QUICK_SEARCH_TOPICS = [
  'Dhurandhar',
  'Hindi',
  'Bollywood',
  'Hindi Lo-Fi',
  'Punjabi',
  'Arijit Singh',
  'Indian Indie',
  'Synthwave',
] as const;

export default function SearchScreen() {
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [results, setResults] = useState<SearchResults>({ tracks: [], artists: [], albums: [] });
  const [ytTracks, setYtTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const youtubeEnabled = isYouTubeConfigured();

  const runSearch = useCallback(async (searchTerm: string) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setResults({ tracks: [], artists: [], albums: [] });
      setYtTracks([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [audiusRes, ytRes] = await Promise.allSettled([
        getMusicProvider('audius').search(trimmed, 15),
        isYouTubeConfigured()
          ? getMusicProvider('youtube').getTracksByQuery(trimmed, 12)
          : Promise.resolve([] as Track[]),
      ]);

      const nextResults: SearchResults =
        audiusRes.status === 'fulfilled'
          ? audiusRes.value
          : { tracks: [], artists: [], albums: [] };
      const nextYt: Track[] = ytRes.status === 'fulfilled' ? ytRes.value : [];

      if (
        audiusRes.status === 'rejected' &&
        (!isYouTubeConfigured() || ytRes.status === 'rejected')
      ) {
        throw audiusRes.reason instanceof Error
          ? audiusRes.reason
          : new Error('Search failed. Please try again.');
      }

      setResults(nextResults);
      setYtTracks(nextYt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    const timer = setTimeout(() => {
      if (!active) return;
      if (!trimmed) {
        setResults({ tracks: [], artists: [], albums: [] });
        setYtTracks([]);
        setError(null);
        setLoading(false);
        return;
      }
      void runSearch(trimmed);
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, runSearch]);

  const handleTrackPress = (track: Track, list: Track[]) => {
    if (!track.isPlayable) {
      Alert.alert(
        'Track Not Streamable',
        track.unplayableReason ?? 'This track is not licensed for open streaming.'
      );
      return;
    }
    void playTrack(track, list);
  };

  const openArtist = (artist: Artist) => {
    router.push({
      pathname: '/discover-detail',
      params: {
        kind: 'artist',
        id: artist.id,
        title: artist.name,
        subtitle: artist.handle ? `@${artist.handle}` : 'Audius Artist',
        artworkUrl: artist.artwork?.large ?? artist.artwork?.medium ?? artist.artwork?.small ?? '',
      },
    });
  };

  const openAlbum = (album: AlbumSummary) => {
    router.push({
      pathname: '/discover-detail',
      params: {
        kind: 'playlist',
        id: album.id,
        title: album.title,
        subtitle: album.artistName,
        artworkUrl: album.artwork?.large ?? album.artwork?.medium ?? album.artwork?.small ?? '',
      },
    });
  };

  const hasQuery = query.trim().length > 0;
  const totalCount =
    results.tracks.length +
    ytTracks.length +
    results.artists.length +
    results.albums.length;
  const bottomPadding = (currentTrack ? TAB_BAR_HEIGHT + 78 : TAB_BAR_HEIGHT) + 24;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Search</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="search" size={18} color={WaveTheme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              if (text.trim().length > 0) setLoading(true);
            }}
            placeholder="Songs, Hindi OSTs, artists, or albums"
            placeholderTextColor={WaveTheme.colors.textMuted}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => {
                setQuery('');
                setResults({ tracks: [], artists: [], albums: [] });
                setYtTracks([]);
                setLoading(false);
              }}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={WaveTheme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              ['all', 'All'],
              ['tracks', 'Songs'],
              ['artists', 'Artists'],
              ['albums', 'Albums'],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
      >
        {!hasQuery ? (
          <View style={styles.discoverWrap}>
            <Text style={styles.discoverTitle}>Quick Searches</Text>
            <View style={styles.quickGrid}>
              {QUICK_SEARCH_TOPICS.map((topic) => (
                <Pressable
                  key={topic}
                  onPress={() => {
                    setLoading(true);
                    setQuery(topic);
                  }}
                  style={styles.quickChip}
                >
                  <Ionicons name="trending-up" size={15} color={WaveTheme.colors.accentBright} />
                  <Text style={styles.quickChipText}>{topic}</Text>
                </Pressable>
              ))}
            </View>
            <EmptyState
              icon="sparkles-outline"
              title="Search full-length tracks"
              subtitle="Play full YouTube embeds in-app (foreground) or background-ready independent streams from Audius."
            />
          </View>
        ) : loading ? (
          <LoadingState label={`Searching for "${query.trim()}"...`} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void runSearch(query)} />
        ) : totalCount === 0 ? (
          <View style={styles.discoverWrap}>
            <EmptyState
              icon="search-outline"
              title="No matches found"
              subtitle={`Nothing matched "${query.trim()}". Try opening the query directly on YouTube Music.`}
            />
            <Pressable
              onPress={() =>
                void Linking.openURL(
                  `https://music.youtube.com/search?q=${encodeURIComponent(query.trim())}`
                )
              }
              style={styles.externalBtn}
            >
              <Ionicons name="open-outline" size={16} color={WaveTheme.colors.text} />
              <Text style={styles.externalBtnText}>Search on YouTube Music</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {(filter === 'all' || filter === 'tracks') && ytTracks.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Full Songs (YouTube · In-App Player)</Text>
                  <Text style={styles.sectionNote}>
                    Plays full song inside WaveTune (foreground only per YouTube terms).
                  </Text>
                </View>
                <View style={styles.trackList}>
                  {ytTracks.map((track) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      isActive={currentTrack?.id === track.id}
                      isPlaying={isPlaying && currentTrack?.id === track.id}
                      onPress={() => handleTrackPress(track, ytTracks)}
                      rightAccessory={
                        <TrackActions track={track} onAddToPlaylist={setPlaylistModalTrack} />
                      }
                    />
                  ))}
                </View>
              </View>
            ) : !youtubeEnabled ? (
              <View style={styles.ytSetupCard}>
                <Text style={styles.ytSetupTitle}>
                  Play Full Commercial Songs Inside WaveTune (₹0)
                </Text>
                <Text style={styles.ytSetupBody}>
                  Add a free Google `EXPO_PUBLIC_YOUTUBE_API_KEY` in `.env` to unlock full-length
                  official songs inside WaveTune&apos;s YouTube embed player (no redirect needed).
                </Text>
              </View>
            ) : null}

            {(filter === 'all' || filter === 'tracks') && results.tracks.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Full Streams (Audius)</Text>
                </View>
                <View style={styles.trackList}>
                  {results.tracks.map((track) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      isActive={currentTrack?.id === track.id}
                      isPlaying={isPlaying && currentTrack?.id === track.id}
                      onPress={() => handleTrackPress(track, results.tracks)}
                      rightAccessory={
                        <TrackActions track={track} onAddToPlaylist={setPlaylistModalTrack} />
                      }
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {(filter === 'all' || filter === 'artists') && results.artists.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, styles.sectionTitlePadded]}>Artists (Audius)</Text>
                <View style={styles.entityList}>
                  {results.artists.map((artist) => (
                    <Pressable
                      key={artist.id}
                      onPress={() => openArtist(artist)}
                      style={styles.entityRow}
                    >
                      <ArtworkImage artwork={artist.artwork} size={50} radius={25} />
                      <View style={styles.entityMeta}>
                        <Text numberOfLines={1} style={styles.entityTitle}>
                          {artist.name}
                        </Text>
                        <Text numberOfLines={1} style={styles.entitySub}>
                          {artist.handle ? `@${artist.handle}` : 'Artist'}
                          {artist.trackCount ? ` · ${artist.trackCount} tracks` : ''}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={WaveTheme.colors.textMuted}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {(filter === 'all' || filter === 'albums') && results.albums.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, styles.sectionTitlePadded]}>
                  Albums & Playlists (Audius)
                </Text>
                <View style={styles.entityList}>
                  {results.albums.map((album) => (
                    <Pressable
                      key={album.id}
                      onPress={() => openAlbum(album)}
                      style={styles.entityRow}
                    >
                      <ArtworkImage artwork={album.artwork} size={50} radius={10} />
                      <View style={styles.entityMeta}>
                        <Text numberOfLines={1} style={styles.entityTitle}>
                          {album.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.entitySub}>
                          {album.isAlbum ? 'Album' : 'Playlist'} · {album.artistName}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={WaveTheme.colors.textMuted}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={() =>
                void Linking.openURL(
                  `https://music.youtube.com/search?q=${encodeURIComponent(query.trim())}`
                )
              }
              style={styles.externalBtn}
            >
              <Ionicons name="open-outline" size={16} color={WaveTheme.colors.text} />
              <Text style={styles.externalBtnText}>Open Full Catalog on YouTube Music</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <PlaylistModal
        visible={playlistModalTrack !== null}
        track={playlistModalTrack}
        onClose={() => setPlaylistModalTrack(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: WaveTheme.colors.background },
  header: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingHorizontal: WaveTheme.spacing.lg,
    paddingTop: WaveTheme.spacing.sm,
    paddingBottom: WaveTheme.spacing.md,
    gap: 12,
  },
  title: {
    color: WaveTheme.colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    borderRadius: WaveTheme.radius.md,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  input: {
    flex: 1,
    color: WaveTheme.colors.text,
    fontSize: 15,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surface,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  filterPillActive: {
    backgroundColor: WaveTheme.colors.accentSoft,
    borderColor: WaveTheme.colors.accent,
  },
  filterText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  filterTextActive: {
    color: WaveTheme.colors.accentBright,
    fontWeight: '700',
  },
  scrollContent: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    gap: WaveTheme.spacing.lg,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    paddingHorizontal: WaveTheme.spacing.lg,
    gap: 2,
  },
  sectionTitle: {
    color: WaveTheme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionTitlePadded: {
    paddingHorizontal: WaveTheme.spacing.lg,
  },
  sectionNote: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
  },
  trackList: {
    paddingHorizontal: WaveTheme.spacing.sm,
    gap: 2,
  },
  entityList: {
    paddingHorizontal: WaveTheme.spacing.lg,
    gap: 8,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surface,
    gap: 12,
  },
  entityMeta: {
    flex: 1,
    gap: 2,
  },
  entityTitle: {
    color: WaveTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  entitySub: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
  discoverWrap: {
    paddingHorizontal: WaveTheme.spacing.lg,
    gap: 12,
  },
  discoverTitle: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  quickChipText: {
    color: WaveTheme.colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  externalBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  externalBtnText: {
    color: WaveTheme.colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  ytSetupCard: {
    marginHorizontal: WaveTheme.spacing.lg,
    padding: 12,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.accentSoft,
    borderWidth: 1,
    borderColor: WaveTheme.colors.accent,
    gap: 4,
  },
  ytSetupTitle: {
    color: WaveTheme.colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  ytSetupBody: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
