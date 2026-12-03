import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useLibrary } from '@/database/LibraryContext';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';

type PlaylistModalProps = {
  visible: boolean;
  track: Track | null;
  onClose: () => void;
};

export function PlaylistModal({ visible, track, onClose }: PlaylistModalProps) {
  const { playlists, createPlaylist, addTrackToPlaylist } = useLibrary();
  const [newName, setNewName] = useState('');

  const handleCreateAndAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    createPlaylist(trimmed, track ?? undefined);
    setNewName('');
    onClose();
  };

  const handleSelectPlaylist = (playlistId: string) => {
    if (track) {
      addTrackToPlaylist(playlistId, track);
    }
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{track ? 'Add to Playlist' : 'New Playlist'}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close modal">
              <Ionicons name="close" size={24} color={WaveTheme.colors.textSecondary} />
            </Pressable>
          </View>

          {track ? (
            <Text numberOfLines={1} style={styles.trackHint}>
              {track.title} · {track.artist}
            </Text>
          ) : null}

          <View style={styles.createRow}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="New playlist name..."
              placeholderTextColor={WaveTheme.colors.textMuted}
              returnKeyType="done"
              onSubmitEditing={handleCreateAndAdd}
              style={styles.input}
            />
            <Pressable
              onPress={handleCreateAndAdd}
              disabled={!newName.trim()}
              style={[styles.createBtn, !newName.trim() && styles.createBtnDisabled]}
            >
              <Text style={styles.createBtnText}>Create</Text>
            </Pressable>
          </View>

          {track ? (
            <FlatList
              data={playlists}
              keyExtractor={(item) => item.id}
              style={styles.list}
              ListEmptyComponent={
                <Text style={styles.emptyText}>No playlists yet. Create one above.</Text>
              }
              renderItem={({ item }) => {
                const alreadyIn = item.tracks.some((t) => t.id === track.id);
                return (
                  <Pressable
                    onPress={() => handleSelectPlaylist(item.id)}
                    style={styles.playlistRow}
                  >
                    <View style={styles.playlistIcon}>
                      <Ionicons
                        name="musical-notes"
                        size={18}
                        color={WaveTheme.colors.accentBright}
                      />
                    </View>
                    <View style={styles.playlistMeta}>
                      <Text numberOfLines={1} style={styles.playlistName}>
                        {item.name}
                      </Text>
                      <Text style={styles.playlistCount}>
                        {item.tracks.length} track{item.tracks.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <Ionicons
                      name={alreadyIn ? 'checkmark-circle' : 'add-circle-outline'}
                      size={22}
                      color={alreadyIn ? WaveTheme.colors.success : WaveTheme.colors.textSecondary}
                    />
                  </Pressable>
                );
              }}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: WaveTheme.colors.surface,
    borderTopLeftRadius: WaveTheme.radius.xl,
    borderTopRightRadius: WaveTheme.radius.xl,
    borderTopWidth: 1,
    borderColor: WaveTheme.colors.border,
    padding: WaveTheme.spacing.xl,
    maxHeight: '72%',
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: WaveTheme.colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  trackHint: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
  },
  createRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    paddingHorizontal: 12,
    color: WaveTheme.colors.text,
    fontSize: 15,
  },
  createBtn: {
    paddingHorizontal: 16,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.accent,
    justifyContent: 'center',
  },
  createBtnDisabled: {
    opacity: 0.45,
  },
  createBtnText: {
    color: WaveTheme.colors.text,
    fontWeight: '700',
    fontSize: 14,
  },
  list: {
    marginTop: 4,
  },
  emptyText: {
    color: WaveTheme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  playlistIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: WaveTheme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistMeta: {
    flex: 1,
    gap: 2,
  },
  playlistName: {
    color: WaveTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  playlistCount: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
});
