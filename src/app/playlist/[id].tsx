import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { EmptyState } from '@/components/StateViews';
import { TrackRow } from '@/components/TrackRow';
import { useLibrary } from '@/database/LibraryContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';

export default function PlaylistDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const playlistId = typeof params.id === 'string' ? params.id : '';

  const {
    playlists,
    renamePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
  } = useLibrary();
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const playlist = playlists.find((p) => p.id === playlistId);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [editOrder, setEditOrder] = useState(false);

  if (!playlist) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={WaveTheme.colors.text} />
          </Pressable>
        </View>
        <EmptyState title="Playlist not found" subtitle="It may have been deleted." />
      </SafeAreaView>
    );
  }

  const playableTracks = playlist.tracks.filter((t) => t.isPlayable);

  const startRename = () => {
    setDraftName(playlist.name);
    setEditingName(true);
  };

  const commitRename = () => {
    if (draftName.trim()) {
      renamePlaylist(playlist.id, draftName);
    }
    setEditingName(false);
  };

  const confirmDelete = () => {
    Alert.alert('Delete Playlist', `Delete "${playlist.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deletePlaylist(playlist.id);
          router.back();
        },
      },
    ]);
  };

  const handlePlay = (track: Track) => {
    if (!track.isPlayable) {
      Alert.alert('Track Unavailable', track.unplayableReason ?? 'This track cannot be streamed.');
      return;
    }
    void playTrack(track, playlist.tracks);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.iconBtn}
        >
          <Ionicons name="chevron-back" size={24} color={WaveTheme.colors.text} />
        </Pressable>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => setEditOrder((prev) => !prev)}
            style={[styles.pillBtn, editOrder && styles.pillBtnActive]}
          >
            <Text style={[styles.pillText, editOrder && styles.pillTextActive]}>
              {editOrder ? 'Done' : 'Edit'}
            </Text>
          </Pressable>

          <Pressable
            onPress={startRename}
            hitSlop={8}
            accessibilityLabel="Rename playlist"
            style={styles.iconBtn}
          >
            <Ionicons name="pencil" size={19} color={WaveTheme.colors.textSecondary} />
          </Pressable>

          <Pressable
            onPress={confirmDelete}
            hitSlop={8}
            accessibilityLabel="Delete playlist"
            style={styles.iconBtn}
          >
            <Ionicons name="trash-outline" size={20} color={WaveTheme.colors.danger} />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={playlist.tracks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.hero}>
            <ArtworkImage artwork={playlist.tracks[0]?.artwork} size={140} radius={18} preferLarge />
            {editingName ? (
              <View style={styles.renameRow}>
                <TextInput
                  value={draftName}
                  onChangeText={setDraftName}
                  autoFocus
                  onSubmitEditing={commitRename}
                  style={styles.renameInput}
                />
                <Pressable onPress={commitRename} style={styles.saveBtn}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.title}>{playlist.name}</Text>
            )}

            <Text style={styles.subtitle}>
              {playlist.tracks.length} track{playlist.tracks.length === 1 ? '' : 's'}
            </Text>

            {playableTracks.length > 0 ? (
              <Pressable
                onPress={() => void playTrack(playableTracks[0], playlist.tracks)}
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
            title="Playlist is empty"
            subtitle="Tap + next to any track on Home, Search, or Now Playing to add songs."
          />
        }
        renderItem={({ item, index }) => (
          <TrackRow
            track={item}
            isActive={currentTrack?.id === item.id}
            isPlaying={isPlaying && currentTrack?.id === item.id}
            onPress={() => handlePlay(item)}
            rightAccessory={
              editOrder ? (
                <View style={styles.editControls}>
                  <Pressable
                    onPress={() => reorderPlaylistTracks(playlist.id, index, index - 1)}
                    disabled={index === 0}
                    hitSlop={6}
                    style={[styles.orderBtn, index === 0 && { opacity: 0.3 }]}
                  >
                    <Ionicons name="chevron-up" size={18} color={WaveTheme.colors.text} />
                  </Pressable>
                  <Pressable
                    onPress={() => reorderPlaylistTracks(playlist.id, index, index + 1)}
                    disabled={index === playlist.tracks.length - 1}
                    hitSlop={6}
                    style={[
                      styles.orderBtn,
                      index === playlist.tracks.length - 1 && { opacity: 0.3 },
                    ]}
                  >
                    <Ionicons name="chevron-down" size={18} color={WaveTheme.colors.text} />
                  </Pressable>
                  <Pressable
                    onPress={() => removeTrackFromPlaylist(playlist.id, item.id)}
                    hitSlop={6}
                    style={styles.orderBtn}
                  >
                    <Ionicons name="close-circle" size={18} color={WaveTheme.colors.danger} />
                  </Pressable>
                </View>
              ) : undefined
            }
          />
        )}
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
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  pillBtnActive: {
    backgroundColor: WaveTheme.colors.accentSoft,
    borderColor: WaveTheme.colors.accent,
  },
  pillText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  pillTextActive: {
    color: WaveTheme.colors.accentBright,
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
  title: {
    color: WaveTheme.colors.text,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 4,
    textAlign: 'center',
  },
  subtitle: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    marginTop: 4,
  },
  renameInput: {
    flex: 1,
    height: 42,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.accent,
    paddingHorizontal: 12,
    color: WaveTheme.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  saveBtn: {
    paddingHorizontal: 14,
    height: 42,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.accent,
    justifyContent: 'center',
  },
  saveBtnText: {
    color: WaveTheme.colors.text,
    fontWeight: '700',
  },
  playAllBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.text,
  },
  playAllText: {
    color: WaveTheme.colors.background,
    fontWeight: '800',
    fontSize: 14,
  },
  editControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  orderBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
