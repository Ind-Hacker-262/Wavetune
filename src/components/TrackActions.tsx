import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLibrary } from '@/database/LibraryContext';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';

type TrackActionsProps = {
  track: Track;
  onAddToPlaylist: (track: Track) => void;
};

export function TrackActions({ track, onAddToPlaylist }: TrackActionsProps) {
  const { isFavourite, toggleFavourite } = useLibrary();
  const liked = isFavourite(track.id);

  return (
    <View style={styles.row}>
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
    gap: 4,
  },
  btn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
