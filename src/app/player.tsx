import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { LyricsView } from '@/components/LyricsView';
import { PlaylistModal } from '@/components/PlaylistModal';
import { SeekBar } from '@/components/SeekBar';
import { YouTubeEmbedView } from '@/components/YouTubeEmbedView';
import { useLibrary } from '@/database/LibraryContext';
import { usePreferences } from '@/database/PreferencesContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';
import { formatDuration } from '@/utils/format';

export default function NowPlayingScreen() {
  const { width } = useWindowDimensions();
  const [viewMode, setViewMode] = useState<'artwork' | 'lyrics' | 'queue'>('artwork');
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const { isFavourite, toggleFavourite } = useLibrary();
  const { preferences } = usePreferences();

  const {
    currentTrack,
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    shuffle,
    repeatMode,
    error,
    ytCommand,
    sleepTimerMinutes,
    togglePlayPause,
    nextTrack,
    previousTrack,
    skipToIndex,
    removeFromQueue,
    setSleepTimer,
    seekTo,
    setVolume,
    toggleShuffle,
    cycleRepeatMode,
    retryCurrentTrack,
    reportYouTubeStatus,
    reportYouTubeError,
    handleYouTubeEnded,
  } = usePlayer();

  const artworkSize = preferences.compactPlayer
    ? Math.min(width - 120, 200)
    : Math.min(width - 64, 340);

  const cycleSleepTimer = () => {
    const order = [null, 15, 30, 60] as const;
    const idx = order.indexOf(sleepTimerMinutes as (typeof order)[number]);
    setSleepTimer(order[(idx + 1) % order.length]);
  };

  const artworkAnimStyle = useAnimatedStyle(
    () => ({
      transform: [{ scale: withSpring(isPlaying ? 1 : 0.94, { damping: 16, stiffness: 150 }) }],
    }),
    [isPlaying]
  );

  useEffect(() => {
    if (!currentTrack && router.canGoBack()) {
      router.back();
    }
  }, [currentTrack]);

  if (!currentTrack) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Nothing playing</Text>
          <Pressable onPress={() => router.back()} style={styles.closePill}>
            <Text style={styles.closePillText}>Back to WaveTune</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.innerShell}>
        <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close player"
          style={styles.headerBtn}
        >
          <Ionicons name="chevron-down" size={26} color={WaveTheme.colors.text} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerLabel}>NOW PLAYING</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {currentTrack.provider === 'youtube' ? 'YouTube Embed · Foreground' : 'Audius'} · Track{' '}
            {currentIndex + 1} of {queue.length}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={() => router.push('/rooms')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Listening rooms"
            style={styles.headerBtn}
          >
            <Ionicons name="people-outline" size={19} color={WaveTheme.colors.text} />
          </Pressable>

          <Pressable
            onPress={cycleSleepTimer}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Sleep timer"
            style={[styles.sleepBtn, sleepTimerMinutes !== null && styles.headerBtnActive]}
          >
            <Ionicons
              name="moon-outline"
              size={16}
              color={
                sleepTimerMinutes !== null ? WaveTheme.colors.accentBright : WaveTheme.colors.text
              }
            />
            {sleepTimerMinutes !== null ? (
              <Text style={styles.sleepText}>{sleepTimerMinutes}m</Text>
            ) : null}
          </Pressable>

          <Pressable
            onPress={() => setViewMode((prev) => (prev === 'lyrics' ? 'artwork' : 'lyrics'))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={viewMode === 'lyrics' ? 'Show artwork' : 'Show lyrics'}
            style={[styles.headerBtn, viewMode === 'lyrics' && styles.headerBtnActive]}
          >
            <Ionicons
              name="chatbox-ellipses-outline"
              size={20}
              color={viewMode === 'lyrics' ? WaveTheme.colors.accentBright : WaveTheme.colors.text}
            />
          </Pressable>

          <Pressable
            onPress={() => setViewMode((prev) => (prev === 'queue' ? 'artwork' : 'queue'))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={viewMode === 'queue' ? 'Show artwork' : 'Show queue'}
            style={[styles.headerBtn, viewMode === 'queue' && styles.headerBtnActive]}
          >
            <Ionicons
              name="list"
              size={22}
              color={viewMode === 'queue' ? WaveTheme.colors.accentBright : WaveTheme.colors.text}
            />
          </Pressable>
        </View>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText} numberOfLines={2}>
            {error}
          </Text>
          <Pressable onPress={() => void retryCurrentTrack()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}

      {currentTrack.provider === 'youtube' && currentTrack.youtubeVideoId ? (
        <View style={viewMode === 'artwork' ? styles.ytHeroWrap : styles.ytCompactWrap}>
          <YouTubeEmbedView
            videoId={currentTrack.youtubeVideoId}
            command={ytCommand}
            onStatus={reportYouTubeStatus}
            onEnded={handleYouTubeEnded}
            onError={reportYouTubeError}
          />
        </View>
      ) : null}

      {viewMode === 'lyrics' ? (
        <LyricsView
          key={currentTrack.id}
          track={currentTrack}
          currentTime={currentTime}
          onSeek={(secs) => void seekTo(secs)}
        />
      ) : viewMode === 'queue' ? (
        <View style={styles.queueWrap}>
          <Text style={styles.queueHeading}>Up Next ({queue.length})</Text>
          <FlatList
            data={queue}
            keyExtractor={(item, idx) => `${item.id}-${idx}`}
            contentContainerStyle={styles.queueList}
            renderItem={({ item, index }) => {
              const active = index === currentIndex;
              return (
                <Pressable
                  onPress={() => skipToIndex(index)}
                  style={[styles.queueRow, active && styles.queueRowActive]}
                >
                  <ArtworkImage artwork={item.artwork} size={44} radius={8} />
                  <View style={styles.queueMeta}>
                    <Text
                      numberOfLines={1}
                      style={[styles.queueTitle, active && { color: WaveTheme.colors.accentBright }]}
                    >
                      {item.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.queueArtist}>
                      {item.artist}
                    </Text>
                  </View>
                  <Text style={styles.queueDur}>{formatDuration(item.durationSeconds)}</Text>
                  {!active ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        removeFromQueue(index);
                      }}
                      hitSlop={8}
                      accessibilityLabel="Remove from queue"
                      style={styles.queueRemoveBtn}
                    >
                      <Ionicons name="close" size={16} color={WaveTheme.colors.textMuted} />
                    </Pressable>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </View>
      ) : (
        <View style={styles.mainBody}>
          {currentTrack.provider === 'youtube' && currentTrack.youtubeVideoId ? null : (
            <View style={styles.artworkWrap}>
              <Animated.View style={artworkAnimStyle}>
                <ArtworkImage
                  artwork={currentTrack.artwork}
                  size={artworkSize}
                  radius={WaveTheme.radius.xl}
                  preferLarge
                  style={styles.artworkShadow}
                />
              </Animated.View>
            </View>
          )}

          <View style={styles.trackMetaRow}>
            <View style={styles.trackMeta}>
              <Text style={styles.trackTitle} numberOfLines={2}>
                {currentTrack.title}
              </Text>
              <Text style={styles.trackArtist} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
              {isBuffering ? (
                <View style={styles.genrePill}>
                  <Text style={styles.genreText}>Buffering...</Text>
                </View>
              ) : currentTrack.genre ? (
                <View style={styles.genrePill}>
                  <Text style={styles.genreText}>{currentTrack.genre}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.metaActions}>
              <Pressable
                onPress={() => toggleFavourite(currentTrack)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={
                  isFavourite(currentTrack.id) ? 'Remove from liked songs' : 'Save to liked songs'
                }
                style={styles.metaActionBtn}
              >
                <Ionicons
                  name={isFavourite(currentTrack.id) ? 'heart' : 'heart-outline'}
                  size={24}
                  color={
                    isFavourite(currentTrack.id)
                      ? WaveTheme.colors.accentBright
                      : WaveTheme.colors.textSecondary
                  }
                />
              </Pressable>
              <Pressable
                onPress={() => setPlaylistModalOpen(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Add to playlist"
                style={styles.metaActionBtn}
              >
                <Ionicons name="add-circle-outline" size={24} color={WaveTheme.colors.textSecondary} />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <View style={styles.controlsSection}>
        <SeekBar
          value={currentTime}
          max={duration}
          onSlidingComplete={(secs) => void seekTo(secs)}
          accessibilityLabel="Track playback position"
        />

        <View style={styles.transportRow}>
          <Pressable
            onPress={toggleShuffle}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            style={styles.secondaryControl}
          >
            <Ionicons
              name="shuffle"
              size={24}
              color={shuffle ? WaveTheme.colors.accentBright : WaveTheme.colors.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={previousTrack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Previous track"
            style={styles.skipBtn}
          >
            <Ionicons name="play-skip-back" size={30} color={WaveTheme.colors.text} />
          </Pressable>

          <Pressable
            onPress={togglePlayPause}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            style={styles.playBtn}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={32}
              color={WaveTheme.colors.background}
              style={!isPlaying ? { marginLeft: 3 } : undefined}
            />
          </Pressable>

          <Pressable
            onPress={nextTrack}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Next track"
            style={styles.skipBtn}
          >
            <Ionicons name="play-skip-forward" size={30} color={WaveTheme.colors.text} />
          </Pressable>

          <Pressable
            onPress={cycleRepeatMode}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Repeat mode: ${repeatMode}`}
            style={styles.secondaryControl}
          >
            <Ionicons
              name="repeat"
              size={24}
              color={
                repeatMode === 'off'
                  ? WaveTheme.colors.textMuted
                  : WaveTheme.colors.accentBright
              }
            />
            {repeatMode === 'one' && <Text style={styles.repeatOneBadge}>1</Text>}
          </Pressable>
        </View>

        {currentTrack.provider === 'youtube' && Platform.OS === 'ios' ? (
          <View style={styles.ytVolumeRow}>
            <Pressable
              onPress={() => setVolume(volume === 0 ? 1 : 0)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={volume === 0 ? 'Unmute video' : 'Mute video'}
              style={styles.muteBtn}
            >
              <Ionicons
                name={volume === 0 ? 'volume-mute' : 'volume-high'}
                size={16}
                color={WaveTheme.colors.text}
              />
              <Text style={styles.muteBtnText}>{volume === 0 ? 'Muted' : 'Mute'}</Text>
            </Pressable>
            <Text style={styles.ytVolumeHint}>
              Use iPhone side buttons to adjust YouTube embed volume
            </Text>
          </View>
        ) : (
          <View style={styles.volumeRow}>
            <Pressable
              onPress={() => setVolume(volume === 0 ? 1 : 0)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={volume === 0 ? 'Unmute' : 'Mute'}
            >
              <Ionicons
                name={volume === 0 ? 'volume-mute' : 'volume-low'}
                size={18}
                color={WaveTheme.colors.textMuted}
              />
            </Pressable>
            <View style={styles.volumeSliderWrap}>
              <SeekBar
                value={volume}
                max={1}
                onValueChange={setVolume}
                onSlidingComplete={setVolume}
                showTimestamps={false}
                accessibilityLabel="App playback volume"
              />
            </View>
            <Pressable
              onPress={() => setVolume(1)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Set maximum app volume"
            >
              <Ionicons name="volume-high" size={18} color={WaveTheme.colors.textMuted} />
            </Pressable>
          </View>
        )}
      </View>

      <PlaylistModal
        visible={playlistModalOpen}
        track={currentTrack}
        onClose={() => setPlaylistModalOpen(false)}
      />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WaveTheme.colors.background,
    alignItems: 'center',
  },
  innerShell: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    paddingHorizontal: WaveTheme.spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: WaveTheme.spacing.sm,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnActive: {
    backgroundColor: WaveTheme.colors.accentSoft,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  sleepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    height: 36,
    borderRadius: 18,
  },
  sleepText: {
    color: WaveTheme.colors.accentBright,
    fontSize: 11,
    fontWeight: '800',
  },
  queueRemoveBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headerLabel: {
    color: WaveTheme.colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  headerSub: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
    borderColor: WaveTheme.colors.danger,
    borderWidth: 1,
    borderRadius: WaveTheme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
    gap: 10,
  },
  errorText: {
    flex: 1,
    color: WaveTheme.colors.danger,
    fontSize: 13,
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: WaveTheme.radius.sm,
    backgroundColor: WaveTheme.colors.danger,
  },
  retryText: {
    color: WaveTheme.colors.background,
    fontWeight: '700',
    fontSize: 12,
  },
  mainBody: {
    flex: 1,
    justifyContent: 'space-evenly',
  },
  ytHeroWrap: {
    marginTop: WaveTheme.spacing.lg,
  },
  ytCompactWrap: {
    marginTop: WaveTheme.spacing.xs,
    maxHeight: 150,
    overflow: 'hidden',
  },
  artworkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: WaveTheme.spacing.md,
  },
  artworkShadow: {
    shadowColor: WaveTheme.colors.accent,
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  trackMeta: {
    flex: 1,
    gap: 6,
  },
  metaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 2,
  },
  metaActionBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackTitle: {
    color: WaveTheme.colors.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  trackArtist: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  genrePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.accentSoft,
  },
  genreText: {
    color: WaveTheme.colors.accentBright,
    fontSize: 11,
    fontWeight: '700',
  },
  queueWrap: {
    flex: 1,
    marginTop: WaveTheme.spacing.sm,
  },
  queueHeading: {
    color: WaveTheme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: WaveTheme.spacing.sm,
  },
  queueList: {
    gap: 8,
    paddingBottom: 16,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surface,
    gap: 10,
  },
  queueRowActive: {
    borderWidth: 1,
    borderColor: WaveTheme.colors.accent,
    backgroundColor: WaveTheme.colors.accentSoft,
  },
  queueMeta: {
    flex: 1,
    gap: 2,
  },
  queueTitle: {
    color: WaveTheme.colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  queueArtist: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
  queueDur: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  controlsSection: {
    gap: WaveTheme.spacing.md,
    paddingBottom: WaveTheme.spacing.md,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secondaryControl: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatOneBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    color: WaveTheme.colors.accentBright,
    fontSize: 10,
    fontWeight: '900',
  },
  skipBtn: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: WaveTheme.colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  volumeSliderWrap: {
    flex: 1,
  },
  ytVolumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  muteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  muteBtnText: {
    color: WaveTheme.colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  ytVolumeHint: {
    flex: 1,
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    textAlign: 'right',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyTitle: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 16,
  },
  closePill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.accent,
  },
  closePillText: {
    color: WaveTheme.colors.text,
    fontWeight: '700',
  },
});
