import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { TAB_BAR_HEIGHT } from '@/components/MiniPlayer';
import { PlaylistModal } from '@/components/PlaylistModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { TrackActions } from '@/components/TrackActions';
import { TrackRow } from '@/components/TrackRow';
import { WaveTuneBrand } from '@/components/WaveTuneBrand';
import { usePlayer } from '@/player/PlayerContext';
import { getMusicProvider, isYouTubeConfigured } from '@/providers';
import { loadHistory } from '@/services/storageService';
import { WaveTheme } from '@/theme/tokens';
import type { AlbumSummary, Track } from '@/types/music';

type HomeChip = {
  label: string;
  kind: 'all' | 'query' | 'genre';
  query?: string;
};

const HOME_CHIPS: readonly HomeChip[] = [
  { label: 'All', kind: 'all' },
  { label: 'Hindi', kind: 'query', query: 'hindi' },
  { label: 'Bollywood', kind: 'query', query: 'bollywood' },
  { label: 'Hindi Lo-Fi', kind: 'query', query: 'hindi lofi' },
  { label: 'Punjabi', kind: 'query', query: 'punjabi' },
  { label: 'Electronic', kind: 'genre' },
  { label: 'Hip-Hop/Rap', kind: 'genre' },
  { label: 'Pop', kind: 'genre' },
  { label: 'Rock', kind: 'genre' },
];

function chunkIntoColumns<T>(items: T[], size: number): T[][] {
  const columns: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    columns.push(items.slice(i, i + size));
  }
  return columns;
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const { currentTrack, isPlaying, playTrack, enqueueTrack, registerOnTrackPlay } = usePlayer();

  const [selectedChip, setSelectedChip] = useState<HomeChip>(HOME_CHIPS[0]);
  const [quickPicks, setQuickPicks] = useState<Track[]>([]);
  const [hindiPicks, setHindiPicks] = useState<Track[]>([]);
  const [recommended, setRecommended] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<AlbumSummary[]>([]);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);

  const shellWidth = Math.min(width, 960);
  const columnWidth = Math.max(280, Math.min(shellWidth - 44, 420));

  const fetchDiscovery = useCallback(async (chip: HomeChip) => {
    const provider = getMusicProvider('audius');
    const historyEntries = await loadHistory();

    if (chip.kind === 'query' && chip.query) {
      const [audiusRes, ytRes] = await Promise.allSettled([
        provider.search(chip.query, 16),
        isYouTubeConfigured()
          ? getMusicProvider('youtube').getTracksByQuery(`${chip.query} song`, 8)
          : Promise.resolve([] as Track[]),
      ]);
      const audiusData =
        audiusRes.status === 'fulfilled'
          ? audiusRes.value
          : { tracks: [], artists: [], albums: [] };
      const ytTracks = ytRes.status === 'fulfilled' ? ytRes.value : [];
      if (audiusRes.status === 'rejected' && ytRes.status === 'rejected') {
        throw audiusRes.reason;
      }
      return {
        quickPicks: [...ytTracks, ...audiusData.tracks],
        hindiPicks: [],
        playlists: audiusData.albums,
        recommended: [],
        historyEntries,
      };
    }

    const genreParam = chip.kind === 'genre' ? chip.label : undefined;
    const [trendingResult, playlistsResult, hindiResult] = await Promise.allSettled([
      provider.getTrendingTracks(16, genreParam),
      provider.getFeaturedPlaylists(10),
      chip.kind === 'all' ? provider.getTracksByQuery('hindi lofi', 12) : Promise.resolve([]),
    ]);

    if (
      trendingResult.status === 'rejected' &&
      playlistsResult.status === 'rejected' &&
      hindiResult.status === 'rejected'
    ) {
      throw trendingResult.reason;
    }

    const trendingRes = trendingResult.status === 'fulfilled' ? trendingResult.value : [];
    const playlistsRes = playlistsResult.status === 'fulfilled' ? playlistsResult.value : [];
    const hindiRes = hindiResult.status === 'fulfilled' ? hindiResult.value : [];

    const seed = historyEntries[0]?.track ?? trendingRes.find((t) => t.isPlayable);
    let recRes: Track[] = [];
    try {
      recRes = await provider.getRecommendedTracks(seed, 10);
    } catch {
      recRes = [];
    }

    return {
      quickPicks: trendingRes,
      hindiPicks: hindiRes,
      playlists: playlistsRes,
      recommended: recRes,
      historyEntries,
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadHistory().then((entries) => {
        if (active) setRecentTracks(entries.slice(0, 10).map((e) => e.track));
      });
      return () => {
        active = false;
      };
    }, [])
  );

  useEffect(() => {
    if (!registerOnTrackPlay) return;
    return registerOnTrackPlay(() => {
      void loadHistory().then((entries) => {
        setRecentTracks(entries.slice(0, 10).map((e) => e.track));
      });
    });
  }, [registerOnTrackPlay]);

  const reloadDiscovery = useCallback(
    async (chip: HomeChip, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetchDiscovery(chip);
        setQuickPicks(res.quickPicks);
        setHindiPicks(res.hindiPicks);
        setPlaylists(res.playlists);
        setRecommended(res.recommended);
        setRecentTracks(res.historyEntries.slice(0, 10).map((e) => e.track));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load Audius discovery feed.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchDiscovery]
  );

  useEffect(() => {
    let active = true;
    void fetchDiscovery(selectedChip)
      .then((res) => {
        if (!active) return;
        setError(null);
        setQuickPicks(res.quickPicks);
        setHindiPicks(res.hindiPicks);
        setPlaylists(res.playlists);
        setRecommended(res.recommended);
        setRecentTracks(res.historyEntries.slice(0, 10).map((e) => e.track));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load Audius discovery feed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchDiscovery, selectedChip]);

  const handleSelectChip = (chip: HomeChip) => {
    if (chip.label === selectedChip.label) return;
    setLoading(true);
    setError(null);
    setSelectedChip(chip);
  };

  const handleTrackPress = (track: Track, list: Track[]) => {
    if (!track.isPlayable) {
      Alert.alert(
        'Not Available to Stream',
        track.unplayableReason ?? 'This track is restricted by the artist on Audius.'
      );
      return;
    }
    void playTrack(track, list);
  };

  const openPlaylist = (item: AlbumSummary) => {
    router.push({
      pathname: '/discover-detail',
      params: {
        kind: 'playlist',
        id: item.id,
        title: item.title,
        subtitle: item.artistName,
        artworkUrl: item.artwork?.large ?? item.artwork?.medium ?? item.artwork?.small ?? '',
      },
    });
  };

  const quickPickColumns = useMemo(() => chunkIntoColumns(quickPicks.slice(0, 12), 4), [quickPicks]);
  const spotlightTrack = useMemo(
    () => quickPicks.find((t) => t.isPlayable) ?? null,
    [quickPicks]
  );
  const bottomPadding = (currentTrack ? TAB_BAR_HEIGHT + 78 : TAB_BAR_HEIGHT) + 24;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void reloadDiscovery(selectedChip, true)}
            tintColor={WaveTheme.colors.accentBright}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <WaveTuneBrand />
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push('/rooms')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Listening rooms"
                style={styles.iconBtn}
              >
                <Ionicons name="people-outline" size={21} color={WaveTheme.colors.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/search')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Search music"
                style={styles.iconBtn}
              >
                <Ionicons name="search-outline" size={21} color={WaveTheme.colors.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/settings')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Open settings"
                style={styles.iconBtn}
              >
                <Ionicons name="settings-outline" size={21} color={WaveTheme.colors.textSecondary} />
              </Pressable>
            </View>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {HOME_CHIPS.map((chip) => {
            const active = chip.label === selectedChip.label;
            return (
              <Pressable
                key={chip.label}
                onPress={() => handleSelectChip(chip)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading && quickPicks.length === 0 ? (
          <LoadingState label={`Loading ${selectedChip.label} music on Audius...`} />
        ) : error && quickPicks.length === 0 ? (
          <ErrorState message={error} onRetry={() => void reloadDiscovery(selectedChip)} />
        ) : (
          <>
            {spotlightTrack ? (
              <View style={styles.spotlightCard}>
                <ArtworkImage artwork={spotlightTrack.artwork} size={86} radius={14} preferLarge />
                <View style={styles.spotlightMeta}>
                  <Text style={styles.spotlightBadge}>
                    {spotlightTrack.provider === 'youtube' ? 'SPOTLIGHT · FULL YT' : 'FEATURED PICK'}
                  </Text>
                  <Text numberOfLines={1} style={styles.spotlightTitle}>
                    {spotlightTrack.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.spotlightArtist}>
                    {spotlightTrack.artist}
                  </Text>
                  <View style={styles.spotlightBtns}>
                    <Pressable
                      onPress={() => handleTrackPress(spotlightTrack, quickPicks)}
                      style={styles.spotlightPlayBtn}
                    >
                      <Ionicons name="play" size={14} color={WaveTheme.colors.background} />
                      <Text style={styles.spotlightPlayText}>Play Now</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => enqueueTrack(spotlightTrack)}
                      style={styles.spotlightQueueBtn}
                    >
                      <Ionicons name="add" size={15} color={WaveTheme.colors.text} />
                      <Text style={styles.spotlightQueueText}>Queue</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            {recentTracks.length > 0 && selectedChip.kind === 'all' ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Listen Again</Text>
                <FlatList
                  horizontal
                  data={recentTracks}
                  keyExtractor={(item) => `recent-${item.id}`}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalList}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => handleTrackPress(item, recentTracks)}
                      style={styles.cardCompact}
                    >
                      <ArtworkImage artwork={item.artwork} size={118} radius={WaveTheme.radius.md} />
                      <Text numberOfLines={1} style={styles.cardTitle}>
                        {item.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.cardSub}>
                        {item.artist}
                      </Text>
                    </Pressable>
                  )}
                />
              </View>
            ) : null}

            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={styles.sectionEyebrow}>START RADIO FROM A SONG</Text>
                  <Text style={styles.sectionTitle}>
                    {selectedChip.kind === 'all'
                      ? 'Quick Picks'
                      : `${selectedChip.label} Picks`}
                  </Text>
                </View>
                {quickPicks.some((t) => t.isPlayable) ? (
                  <Pressable
                    onPress={() => {
                      const first = quickPicks.find((t) => t.isPlayable);
                      if (first) void playTrack(first, quickPicks);
                    }}
                    style={styles.playAllPill}
                  >
                    <Text style={styles.playAllText}>Play all</Text>
                  </Pressable>
                ) : null}
              </View>

              {quickPicks.length === 0 ? (
                <EmptyState
                  title="No tracks found"
                  subtitle="Try another mood or pull down to refresh."
                />
              ) : (
                <ScrollView
                  horizontal
                  pagingEnabled={false}
                  decelerationRate="fast"
                  snapToInterval={columnWidth + 12}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.columnsContainer}
                >
                  {quickPickColumns.map((col, colIdx) => (
                    <View key={`col-${colIdx}`} style={[styles.trackColumn, { width: columnWidth }]}>
                      {col.map((track) => (
                        <TrackRow
                          key={track.id}
                          track={track}
                          isActive={currentTrack?.id === track.id}
                          isPlaying={isPlaying && currentTrack?.id === track.id}
                          onPress={() => handleTrackPress(track, quickPicks)}
                          rightAccessory={
                            <TrackActions track={track} onAddToPlaylist={setPlaylistModalTrack} />
                          }
                        />
                      ))}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            {hindiPicks.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeaderRow}>
                  <View>
                    <Text style={styles.sectionEyebrow}>AUDIUS COVERS, LO-FI & MIXES</Text>
                    <Text style={styles.sectionTitle}>Hindi & Bollywood Vibes</Text>
                  </View>
                  <Pressable
                    onPress={() => handleSelectChip(HOME_CHIPS[1])}
                    style={styles.playAllPill}
                  >
                    <Text style={styles.playAllText}>More</Text>
                  </Pressable>
                </View>
                <View style={styles.trackList}>
                  {hindiPicks.slice(0, 6).map((track) => (
                    <TrackRow
                      key={`hi-${track.id}`}
                      track={track}
                      isActive={currentTrack?.id === track.id}
                      isPlaying={isPlaying && currentTrack?.id === track.id}
                      onPress={() => handleTrackPress(track, hindiPicks)}
                      rightAccessory={
                        <TrackActions track={track} onAddToPlaylist={setPlaylistModalTrack} />
                      }
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {playlists.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, styles.sectionTitlePadded]}>
                  {selectedChip.kind === 'query'
                    ? `${selectedChip.label} Playlists`
                    : 'Featured Playlists'}
                </Text>
                <FlatList
                  horizontal
                  data={playlists}
                  keyExtractor={(item) => `pl-${item.id}`}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalList}
                  renderItem={({ item }) => (
                    <Pressable onPress={() => openPlaylist(item)} style={styles.cardSquare}>
                      <ArtworkImage artwork={item.artwork} size={146} radius={WaveTheme.radius.lg} />
                      <Text numberOfLines={1} style={styles.cardTitle}>
                        {item.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.cardSub}>
                        {item.artistName}
                      </Text>
                    </Pressable>
                  )}
                />
              </View>
            ) : null}

            {recommended.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, styles.sectionTitlePadded]}>
                  Recommended for You
                </Text>
                <View style={styles.trackList}>
                  {recommended.slice(0, 8).map((track) => (
                    <TrackRow
                      key={`rec-${track.id}`}
                      track={track}
                      isActive={currentTrack?.id === track.id}
                      isPlaying={isPlaying && currentTrack?.id === track.id}
                      onPress={() => handleTrackPress(track, recommended)}
                      rightAccessory={
                        <TrackActions track={track} onAddToPlaylist={setPlaylistModalTrack} />
                      }
                    />
                  ))}
                </View>
              </View>
            ) : null}

            <Text style={styles.attribution}>
              {getMusicProvider().attributionNote} Mainstream commercial label catalogs require
              paid licensing and are not scraped.
            </Text>
          </>
        )}
      </ScrollView>

      <PlaylistModal
        visible={playlistModalTrack !== null}
        track={playlistModalTrack}
        onClose={() => setPlaylistModalTrack(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: WaveTheme.colors.background },
  scrollContent: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingTop: WaveTheme.spacing.sm,
    gap: WaveTheme.spacing.lg,
  },
  header: {
    paddingHorizontal: WaveTheme.spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    paddingHorizontal: WaveTheme.spacing.lg,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  chipActive: {
    backgroundColor: WaveTheme.colors.text,
    borderColor: WaveTheme.colors.text,
  },
  chipText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: WaveTheme.colors.background,
  },
  section: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: WaveTheme.spacing.lg,
  },
  sectionEyebrow: {
    color: WaveTheme.colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  sectionTitle: {
    color: WaveTheme.colors.text,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionTitlePadded: {
    paddingHorizontal: WaveTheme.spacing.lg,
  },
  playAllPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: WaveTheme.radius.full,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    backgroundColor: WaveTheme.colors.surfaceElevated,
  },
  playAllText: {
    color: WaveTheme.colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  columnsContainer: {
    paddingHorizontal: WaveTheme.spacing.md,
    gap: 12,
  },
  trackColumn: {
    gap: 2,
  },
  horizontalList: {
    paddingHorizontal: WaveTheme.spacing.lg,
    gap: 12,
  },
  cardCompact: {
    width: 118,
    gap: 6,
  },
  cardSquare: {
    width: 146,
    gap: 6,
  },
  cardTitle: {
    color: WaveTheme.colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  cardSub: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
  trackList: {
    paddingHorizontal: WaveTheme.spacing.sm,
    gap: 2,
  },
  attribution: {
    color: WaveTheme.colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: WaveTheme.spacing.lg,
    lineHeight: 16,
  },
  spotlightCard: {
    marginHorizontal: WaveTheme.spacing.lg,
    padding: 12,
    borderRadius: WaveTheme.radius.lg,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  spotlightMeta: {
    flex: 1,
    gap: 4,
  },
  spotlightBadge: {
    color: WaveTheme.colors.accentBright,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  spotlightTitle: {
    color: WaveTheme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  spotlightArtist: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
  },
  spotlightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  spotlightPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.text,
  },
  spotlightPlayText: {
    color: WaveTheme.colors.background,
    fontSize: 12,
    fontWeight: '800',
  },
  spotlightQueueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surface,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  spotlightQueueText: {
    color: WaveTheme.colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
});
