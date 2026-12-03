import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { PlaylistModal } from '@/components/PlaylistModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { TrackActions } from '@/components/TrackActions';
import { TrackRow } from '@/components/TrackRow';
import { usePlayer } from '@/player/PlayerContext';
import { getMusicProvider } from '@/providers';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';

export default function DiscoverDetailScreen() {
  const params = useLocalSearchParams<{
    kind?: string;
    id?: string;
    title?: string;
    subtitle?: string;
    artworkUrl?: string;
  }>();

  const kind = params.kind === 'artist' ? 'artist' : 'playlist';
  const id = typeof params.id === 'string' ? params.id : '';
  const title = typeof params.title === 'string' ? params.title : 'Collection';
  const subtitle = typeof params.subtitle === 'string' ? params.subtitle : '';
  const artworkUrl = typeof params.artworkUrl === 'string' ? params.artworkUrl : undefined;

  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);

  const fetchTracks = useCallback(async () => {
    if (!id) {
      throw new Error('Missing collection identifier.');
    }
    const provider = getMusicProvider();
    return kind === 'artist'
      ? await provider.getArtistTracks(id, 30)
      : await provider.getPlaylistTracks(id);
  }, [id, kind]);

  const reloadTracks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTracks();
      setTracks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tracks.');
    } finally {
      setLoading(false);
    }
  }, [fetchTracks]);

  useEffect(() => {
    let active = true;
    void fetchTracks()
      .then((data) => {
        if (!active) return;
        setError(null);
        setTracks(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load tracks.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchTracks]);

  const playableTracks = tracks.filter((t) => t.isPlayable);

  const handleSelectTrack = (track: Track) => {
    if (!track.isPlayable) {
      Alert.alert('Track Unavailable', track.unplayableReason ?? 'This track cannot be streamed.');
      return;
    }
    void playTrack(track, tracks);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={24} color={WaveTheme.colors.text} />
        </Pressable>
        <Text numberOfLines={1} style={styles.topTitle}>
          {kind === 'artist' ? 'Artist' : 'Playlist'}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <LoadingState label="Fetching tracks from Audius..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reloadTracks()} />
      ) : (
        <FlatList
          data={tracks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.hero}>
              <ArtworkImage
                artwork={artworkUrl ? { large: artworkUrl, medium: artworkUrl } : undefined}
                size={156}
                radius={kind === 'artist' ? 78 : WaveTheme.radius.lg}
                preferLarge
              />
              <Text style={styles.heroTitle}>{title}</Text>
              {subtitle ? <Text style={styles.heroSubtitle}>{subtitle}</Text> : null}
              <Text style={styles.trackCount}>
                {playableTracks.length} playable of {tracks.length} track
                {tracks.length === 1 ? '' : 's'}
              </Text>

              {playableTracks.length > 0 ? (
                <Pressable
                  onPress={() => void playTrack(playableTracks[0], tracks)}
                  style={styles.playAllBtn}
                >
                  <Ionicons name="play" size={18} color={WaveTheme.colors.background} />
                  <Text style={styles.playAllText}>Play All</Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title="No tracks found"
              subtitle="This Audius collection currently has no tracks."
            />
          }
          renderItem={({ item }) => (
            <TrackRow
              track={item}
              isActive={currentTrack?.id === item.id}
              isPlaying={isPlaying && currentTrack?.id === item.id}
              onPress={() => handleSelectTrack(item)}
              rightAccessory={
                <TrackActions track={item} onAddToPlaylist={setPlaylistModalTrack} />
              }
            />
          )}
        />
      )}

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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: WaveTheme.spacing.md,
    paddingVertical: WaveTheme.spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  listContent: {
    paddingHorizontal: WaveTheme.spacing.lg,
    paddingBottom: 120,
    gap: 4,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: WaveTheme.spacing.lg,
    gap: 8,
  },
  heroTitle: {
    color: WaveTheme.colors.text,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 6,
  },
  heroSubtitle: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  trackCount: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  playAllBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.text,
  },
  playAllText: {
    color: WaveTheme.colors.background,
    fontWeight: '800',
    fontSize: 14,
  },
});
