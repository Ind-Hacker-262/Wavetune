import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';
import { ArtworkImage } from './ArtworkImage';

export const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 84 : 64;

export function MiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    error,
    togglePlayPause,
    nextTrack,
  } = usePlayer();

  if (!currentTrack || currentTrack.provider === 'youtube') return null;

  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <View pointerEvents="box-none" style={styles.outerWrap}>
      <Pressable
        onPress={() => router.push('/player')}
        accessibilityRole="button"
        accessibilityLabel={`Open player for ${currentTrack.title} by ${currentTrack.artist}`}
        style={({ pressed }) => [styles.container, pressed && { opacity: 0.92 }]}
      >
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.row}>
        <ArtworkImage artwork={currentTrack.artwork} size={44} radius={8} />

        <View style={styles.meta}>
          <Text numberOfLines={1} style={styles.title}>
            {currentTrack.title}
          </Text>
          <Text numberOfLines={1} style={error ? styles.errorText : styles.artist}>
            {error ??
              (currentTrack.provider === 'youtube'
                ? `${currentTrack.artist} · Tap to open YouTube player`
                : currentTrack.artist)}
          </Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              if (currentTrack.provider === 'youtube') {
                router.push('/player');
              } else {
                togglePlayPause();
              }
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            style={styles.iconBtn}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={22}
              color={WaveTheme.colors.text}
            />
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              nextTrack();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Next track"
            style={styles.iconBtn}
          >
            <Ionicons name="play-skip-forward" size={20} color={WaveTheme.colors.text} />
          </Pressable>
        </View>
      </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: TAB_BAR_HEIGHT + 8,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 920,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderRadius: WaveTheme.radius.md,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  progressTrack: {
    height: 2,
    backgroundColor: WaveTheme.colors.border,
    width: '100%',
  },
  progressFill: {
    height: 2,
    backgroundColor: WaveTheme.colors.accentBright,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: WaveTheme.colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  artist: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
  errorText: {
    color: WaveTheme.colors.danger,
    fontSize: 12,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
