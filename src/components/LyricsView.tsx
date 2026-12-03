import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { fetchLyricsForTrack } from '@/services/lyricsService';
import { WaveTheme } from '@/theme/tokens';
import type { LyricsResult, Track } from '@/types/music';
import { findActiveLyricIndex } from '@/utils/format';

type LyricsViewProps = {
  track: Track;
  currentTime: number;
  onSeek: (seconds: number) => void;
};

/** Keyed by track.id by parent so state resets cleanly on track changes. */
export function LyricsView({ track, currentTime, onSeek }: LyricsViewProps) {
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<{ timeSeconds: number; text: string }> | null>(null);

  const retryLoad = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLyricsForTrack(track, { bypassCache: true });
      setLyrics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch lyrics from LRCLIB.');
    } finally {
      setLoading(false);
    }
  }, [track]);

  useEffect(() => {
    let active = true;
    void fetchLyricsForTrack(track)
      .then((data) => {
        if (!active) return;
        setError(null);
        setLyrics(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch lyrics from LRCLIB.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [track]);

  const synced = lyrics?.syncedLyrics ?? [];
  const activeIndex = findActiveLyricIndex(synced, currentTime);

  useEffect(() => {
    if (activeIndex > 0 && synced.length > 0) {
      listRef.current?.scrollToIndex({
        index: activeIndex,
        animated: true,
        viewPosition: 0.38,
      });
    }
  }, [activeIndex, synced.length]);

  if (loading) {
    return <LoadingState label="Searching LRCLIB for lyrics..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void retryLoad()} />;
  }

  if (!lyrics) {
    return (
      <EmptyState
        icon="document-text-outline"
        title="Lyrics not found"
        subtitle="Many independent Audius uploads do not yet have entries on LRCLIB."
      />
    );
  }

  if (lyrics.instrumental && !lyrics.plainLyrics && synced.length === 0) {
    return (
      <EmptyState
        icon="musical-note-outline"
        title="Instrumental Track"
        subtitle="LRCLIB marks this track as instrumental."
      />
    );
  }

  if (synced.length > 0) {
    return (
      <View style={styles.container}>
        <View style={styles.badgeRow}>
          <Text style={styles.badgeText}>Synced Lyrics · Tap any line to seek</Text>
          <Text style={styles.sourceText}>LRCLIB</Text>
        </View>
        <FlatList
          ref={listRef}
          data={synced}
          keyExtractor={(item, idx) => `${item.timeSeconds}-${idx}`}
          contentContainerStyle={styles.listContent}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item, index }) => {
            const isActive = index === activeIndex;
            const isPast = activeIndex > index;
            return (
              <Pressable
                onPress={() => onSeek(item.timeSeconds)}
                style={styles.lineBtn}
                accessibilityRole="button"
                accessibilityLabel={`Seek to ${item.text}`}
              >
                <Text
                  style={[
                    styles.syncedLine,
                    isPast && styles.syncedLinePast,
                    isActive && styles.syncedLineActive,
                  ]}
                >
                  {item.text}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.badgeRow}>
        <Text style={styles.badgeText}>Plain Lyrics · No timestamps available</Text>
        <Text style={styles.sourceText}>LRCLIB</Text>
      </View>
      <ScrollView contentContainerStyle={styles.plainContent}>
        <Text style={styles.plainText}>{lyrics.plainLyrics}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginTop: WaveTheme.spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: WaveTheme.spacing.sm,
  },
  badgeText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  sourceText: {
    color: WaveTheme.colors.accentBright,
    fontSize: 11,
    fontWeight: '800',
  },
  listContent: {
    paddingVertical: 16,
    gap: 14,
  },
  lineBtn: {
    paddingVertical: 4,
  },
  syncedLine: {
    color: WaveTheme.colors.textMuted,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 28,
  },
  syncedLinePast: {
    color: WaveTheme.colors.textSecondary,
  },
  syncedLineActive: {
    color: WaveTheme.colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  plainContent: {
    paddingVertical: 12,
    paddingBottom: 24,
  },
  plainText: {
    color: WaveTheme.colors.text,
    fontSize: 16,
    lineHeight: 26,
  },
});
