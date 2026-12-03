import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLibrary } from '@/database/LibraryContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';

type TrackActionsProps = {
  track: Track;
  onAddToPlaylist: (track: Track) => void;
};

export function TrackActions({ track, onAddToPlaylist }: TrackActionsProps) {
  const { isFavourite, toggleFavourite } = useLibrary();
  const { enqueueTrack } = usePlayer();
  const [queuedFlash, setQueuedFlash] = useState(false);
  const liked = isFavourite(track.id);

  const handleQueue = () => {
    enqueueTrack(track);
    setQueuedFlash(true);
    setTimeout(() => setQueuedFlash(false), 900);
  };

  return (
    <View style={styles.row}>
      {track.isPlayable ? (
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleQueue();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Add to queue"
          style={styles.btn}
        >
          <Ionicons
            name={queuedFlash ? 'checkmark' : 'return-down-forward-outline'}
            size={18}
            color={queuedFlash ? WaveTheme.colors.success : WaveTheme.colors.textMuted}
          />
        </Pressable>
      ) : null}

      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          toggleFavourite(track);
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={liked ? 'Remove from liked songs' : 'Add to liked songs'}
        style={styles.btn}
      >
        <Ionicons
          name={liked ? 'heart' : 'heart-outline'}
          size={19}
          color={liked ? WaveTheme.colors.accentBright : WaveTheme.colors.textMuted}
        />
      </Pressable>

      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          onAddToPlaylist(track);
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Add to playlist"
        style={styles.btn}
      >
        <Ionicons name="add-circle-outline" size={20} color={WaveTheme.colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  btn: {
    width: 28,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
