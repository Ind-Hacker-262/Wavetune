import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';
import { YouTubeEmbedView } from './YouTubeEmbedView';

export function getYouTubeHeroDimensions(screenWidth: number) {
  const playerShellWidth = Math.min(screenWidth, 640);
  const contentWidth = Math.max(240, playerShellWidth - WaveTheme.spacing.xl * 2);
  // Enforce >= 200px height per YouTube IFrame API minimum viewport guidelines.
  const height = Math.max(200, Math.min(260, Math.round((contentWidth * 9) / 16)));
  return { width: contentWidth, height };
}

const TAB_DOCK_BOTTOM = (Platform.OS === 'ios' ? 84 : 64) + 10;

export function GlobalYouTubeHost() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const {
    currentTrack,
    ytCommand,
    reportYouTubeStatus,
    reportYouTubeError,
    handleYouTubeEnded,
    stopPlayback,
  } = usePlayer();

  if (!currentTrack || currentTrack.provider !== 'youtube' || !currentTrack.youtubeVideoId) {
    return null;
  }

  const isPlayerScreen = pathname === '/player';
  const hero = getYouTubeHeroDimensions(width);

  // Single persistent tree keeps the YouTube player mounted across navigation transitions.
  return (
    <View
      pointerEvents="box-none"
      style={
        isPlayerScreen
          ? [styles.heroOverlay, { top: insets.top + 60 }]
          : [styles.dockCard, { bottom: TAB_DOCK_BOTTOM }]
      }
    >
      <View
        key="yt-player-slot"
        style={
          isPlayerScreen
            ? { width: hero.width, height: hero.height }
            : styles.dockVideoWrap
        }
      >
        <YouTubeEmbedView
          videoId={currentTrack.youtubeVideoId}
          command={ytCommand}
          onStatus={reportYouTubeStatus}
          onEnded={handleYouTubeEnded}
          onError={reportYouTubeError}
        />
      </View>

      {!isPlayerScreen ? (
        <Pressable
          onPress={() => router.push('/player')}
          style={styles.dockBar}
          accessibilityRole="button"
          accessibilityLabel="Expand YouTube player"
        >
          <Text numberOfLines={1} style={styles.dockTitle}>
            {currentTrack.title}
          </Text>
          <View style={styles.dockActions}>
            <Ionicons name="expand-outline" size={14} color={WaveTheme.colors.textSecondary} />
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                stopPlayback();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close YouTube player"
            >
              <Ionicons name="close" size={16} color={WaveTheme.colors.textSecondary} />
            </Pressable>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heroOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  dockCard: {
    position: 'absolute',
    right: 12,
    width: 216,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    overflow: 'hidden',
    zIndex: 30,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  dockBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
    backgroundColor: WaveTheme.colors.surface,
  },
  dockTitle: {
    flex: 1,
    color: WaveTheme.colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  dockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dockVideoWrap: {
    width: 214,
    height: 200,
  },
});
