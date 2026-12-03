import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { TAB_BAR_HEIGHT } from '@/components/MiniPlayer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { EmptyState } from '@/components/StateViews';
import { TrackActions } from '@/components/TrackActions';
import { TrackRow } from '@/components/TrackRow';
import { useLibrary } from '@/database/LibraryContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';

type LibraryTab = 'playlists' | 'liked' | 'history';

export default function LibraryScreen() {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const {
    favourites,
    playlists,
    history,
    cloudEnabled,
    syncing,
    clearHistory,
    syncWithCloud,
  } = useLibrary();

  const [activeTab, setActiveTab] = useState<LibraryTab>('playlists');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTrack, setModalTrack] = useState<Track | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const openNewPlaylist = () => {
    setModalTrack(null);
    setModalVisible(true);
  };

  const openAddTrack = (track: Track) => {
    setModalTrack(track);
    setModalVisible(true);
  };

  const handleSync = async () => {
    const result = await syncWithCloud();
    setSyncNotice(result.message);
  };

  const handlePlay = (track: Track, list: Track[]) => {
    if (!track.isPlayable) {
      Alert.alert('Track Unavailable', track.unplayableReason ?? 'This track cannot be streamed.');
      return;
    }
    void playTrack(track, list);
  };

  const bottomPadding = (currentTrack ? TAB_BAR_HEIGHT + 78 : TAB_BAR_HEIGHT) + 24;
  const historyTracks = history.map((h) => h.track);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Library</Text>
          <View style={styles.headerRight}>
            {cloudEnabled ? (
              <Pressable
                onPress={() => void handleSync()}
                disabled={syncing}
                style={styles.syncPill}
              >
                {syncing ? (
                  <ActivityIndicator size="small" color={WaveTheme.colors.accentBright} />
                ) : (
                  <Ionicons
                    name="cloud-upload-outline"
                    size={16}
                    color={WaveTheme.colors.accentBright}
                  />
                )}
                <Text style={styles.syncText}>{syncing ? 'Syncing...' : 'Sync Cloud'}</Text>
              </Pressable>
            ) : (
              <View style={styles.localBadge}>
                <Ionicons
                  name="phone-portrait-outline"
                  size={14}
                  color={WaveTheme.colors.textMuted}
                />
                <Text style={styles.localText}>Local Storage</Text>
              </View>
            )}
            <Pressable
              onPress={() => router.push('/settings')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              style={styles.settingsBtn}
            >
              <Ionicons name="settings-outline" size={22} color={WaveTheme.colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {syncNotice ? <Text style={styles.syncNotice}>{syncNotice}</Text> : null}

        <View style={styles.tabsRow}>
          {(
            [
              ['playlists', `Playlists (${playlists.length})`],
              ['liked', `Liked (${favourites.length})`],
              ['history', `History (${history.length})`],
            ] as const
          ).map(([key, label]) => {
            const active = activeTab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setActiveTab(key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}>
        {activeTab === 'playlists' ? (
          <View style={styles.section}>
            <Pressable onPress={openNewPlaylist} style={styles.newPlaylistBtn}>
              <Ionicons name="add" size={20} color={WaveTheme.colors.text} />
              <Text style={styles.newPlaylistText}>Create New Playlist</Text>
            </Pressable>

            {playlists.length === 0 ? (
              <EmptyState
                icon="albums-outline"
                title="No playlists yet"
                subtitle="Create a playlist or tap + on any track to organize your music."
              />
            ) : (
              <View style={styles.playlistList}>
                {playlists.map((pl) => (
                  <Pressable
                    key={pl.id}
                    onPress={() => router.push(`/playlist/${pl.id}`)}
                    style={styles.playlistCard}
                  >
                    <ArtworkImage artwork={pl.tracks[0]?.artwork} size={54} radius={10} />
                    <View style={styles.playlistMeta}>
                      <Text numberOfLines={1} style={styles.playlistName}>
                        {pl.name}
                      </Text>
                      <Text style={styles.playlistSub}>
                        {pl.tracks.length} track{pl.tracks.length === 1 ? '' : 's'}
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
            )}
          </View>
        ) : activeTab === 'liked' ? (
          favourites.length === 0 ? (
            <EmptyState
              icon="heart-outline"
              title="No liked songs yet"
              subtitle="Tap the heart icon on any track to save it here."
            />
          ) : (
            <View style={styles.trackSection}>
              <Pressable
                onPress={() => {
                  const first = favourites.find((t) => t.isPlayable);
                  if (first) void playTrack(first, favourites);
                }}
                style={styles.playLikedBtn}
              >
                <Ionicons name="play" size={16} color={WaveTheme.colors.background} />
                <Text style={styles.playLikedText}>Play Liked Songs</Text>
              </Pressable>

              {favourites.map((track) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  isActive={currentTrack?.id === track.id}
                  isPlaying={isPlaying && currentTrack?.id === track.id}
                  onPress={() => handlePlay(track, favourites)}
                  rightAccessory={<TrackActions track={track} onAddToPlaylist={openAddTrack} />}
                />
              ))}
            </View>
          )
        ) : history.length === 0 ? (
          <EmptyState
            icon="time-outline"
            title="No listening history"
            subtitle="Tracks you stream on WaveTune will appear here."
          />
        ) : (
          <View style={styles.trackSection}>
            <View style={styles.historyBar}>
              <Text style={styles.historyHint}>Recent plays</Text>
              <Pressable
                onPress={() =>
                  Alert.alert('Clear History', 'Remove all listening history?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Clear', style: 'destructive', onPress: () => void clearHistory() },
                  ])
                }
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            </View>

            {history.map((entry) => (
              <TrackRow
                key={`hist-${entry.track.id}`}
                track={entry.track}
                isActive={currentTrack?.id === entry.track.id}
                isPlaying={isPlaying && currentTrack?.id === entry.track.id}
                onPress={() => handlePlay(entry.track, historyTracks)}
                rightAccessory={<TrackActions track={entry.track} onAddToPlaylist={openAddTrack} />}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <PlaylistModal
        visible={modalVisible}
        track={modalTrack}
        onClose={() => setModalVisible(false)}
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: WaveTheme.colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.accentSoft,
    borderWidth: 1,
    borderColor: WaveTheme.colors.accent,
  },
  syncText: {
    color: WaveTheme.colors.accentBright,
    fontSize: 12,
    fontWeight: '700',
  },
  localBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surfaceElevated,
  },
  localText: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  syncNotice: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surface,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  tabPillActive: {
    backgroundColor: WaveTheme.colors.accent,
    borderColor: WaveTheme.colors.accentBright,
  },
  tabText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: WaveTheme.colors.text,
    fontWeight: '700',
  },
  scrollContent: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingTop: 4,
  },
  section: {
    paddingHorizontal: WaveTheme.spacing.lg,
    gap: 14,
  },
  newPlaylistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.accent,
  },
  newPlaylistText: {
    color: WaveTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  playlistList: {
    gap: 10,
  },
  playlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surface,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    gap: 12,
  },
  playlistMeta: {
    flex: 1,
    gap: 3,
  },
  playlistName: {
    color: WaveTheme.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  playlistSub: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
  },
  trackSection: {
    paddingHorizontal: WaveTheme.spacing.sm,
    gap: 4,
  },
  playLikedBtn: {
    alignSelf: 'flex-start',
    marginLeft: 10,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.text,
  },
  playLikedText: {
    color: WaveTheme.colors.background,
    fontWeight: '800',
    fontSize: 13,
  },
  historyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  historyHint: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  clearText: {
    color: WaveTheme.colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
});
