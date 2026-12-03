import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePreferences } from '@/database/PreferencesContext';
import { WaveTheme } from '@/theme/tokens';
import type { Track } from '@/types/music';
import { formatDuration } from '@/utils/format';
import { ArtworkImage } from './ArtworkImage';

type TrackRowProps = {
  track: Track;
  isActive?: boolean;
  isPlaying?: boolean;
  onPress: () => void;
  rightAccessory?: React.ReactNode;
};

export function TrackRow({
  track,
  isActive = false,
  isPlaying = false,
  onPress,
  rightAccessory,
}: TrackRowProps) {
  const { preferences } = usePreferences();
  const compact = preferences.compactRows;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${track.title} by ${track.artist}${track.isPlayable ? '' : ', not streamable'}`}
      style={({ pressed }) => [
        styles.row,
        compact && styles.rowCompact,
        isActive && styles.rowActive,
        !track.isPlayable && styles.rowUnplayable,
        pressed && { opacity: 0.8 },
      ]}
    >
      <ArtworkImage artwork={track.artwork} size={compact ? 42 : 52} radius={compact ? 8 : 10} />

      <View style={styles.meta}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            style={[styles.title, isActive && { color: WaveTheme.colors.accentBright }]}
          >
            {track.title}
          </Text>
          {!track.isPlayable ? (
            <View style={styles.unavailableBadge}>
              <Text style={styles.unavailableText}>Restricted</Text>
            </View>
          ) : track.provider === 'youtube' ? (
            <View style={styles.ytBadge}>
              <Text style={styles.ytText}>Full · YT</Text>
            </View>
          ) : null}
        </View>

        <Text numberOfLines={1} style={styles.subtitle}>
          {track.artist}
          {track.genre ? ` · ${track.genre}` : ''}
        </Text>
      </View>

      <View style={styles.right}>
        {isActive ? (
          <Ionicons
            name={isPlaying ? 'volume-high' : 'pause-circle'}
            size={18}
            color={WaveTheme.colors.accentBright}
          />
        ) : (
          <Text style={styles.duration}>{formatDuration(track.durationSeconds)}</Text>
        )}
        {rightAccessory}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: WaveTheme.radius.md,
    gap: 12,
  },
  rowCompact: {
    paddingVertical: 5,
    gap: 10,
  },
  rowActive: {
    backgroundColor: WaveTheme.colors.accentSoft,
  },
  rowUnplayable: {
    opacity: 0.62,
  },
  meta: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flexShrink: 1,
    color: WaveTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
  },
  unavailableBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
  },
  unavailableText: {
    color: WaveTheme.colors.warning,
    fontSize: 10,
    fontWeight: '700',
  },
  ytBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
  },
  ytText: {
    color: WaveTheme.colors.success,
    fontSize: 10,
    fontWeight: '700',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  duration: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
