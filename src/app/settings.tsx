import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLibrary } from '@/database/LibraryContext';
import { usePreferences } from '@/database/PreferencesContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';

const SKIP_OPTIONS = [10, 15, 30] as const;
const QUEUE_PLACEMENT_OPTIONS = [
  ['end', 'Add to End'],
  ['next', 'Play Next'],
  ['mix10', 'Mix Next 10'],
] as const;
const VOLUME_OPTIONS = [
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
] as const;

export default function SettingsScreen() {
  const { preferences, accentColor, updatePreferences } = usePreferences();
  const { setVolume } = usePlayer();
  const { cloudEnabled, clearHistory } = useLibrary();

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={24} color={WaveTheme.colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Settings</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Theme & Display</Text>

          <View style={styles.card}>
            <Text style={styles.rowTitle}>Accent Color</Text>
            <View style={styles.pillGroup}>
              {(
                [
                  ['violet', 'Violet'],
                  ['indigo', 'Indigo'],
                ] as const
              ).map(([mode, label]) => {
                const active = preferences.accentMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => updatePreferences({ accentMode: mode })}
                    style={[
                      styles.pill,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.cardRow}>
            <View style={styles.cardRowMeta}>
              <Text style={styles.rowTitle}>Compact Track Rows</Text>
              <Text style={styles.rowSub}>Show tighter vertical spacing in lists</Text>
            </View>
            <Switch
              value={preferences.compactRows}
              onValueChange={(val) => updatePreferences({ compactRows: val })}
              trackColor={{ false: WaveTheme.colors.border, true: accentColor }}
              thumbColor={WaveTheme.colors.text}
            />
          </View>

          <View style={styles.cardRow}>
            <View style={styles.cardRowMeta}>
              <Text style={styles.rowTitle}>Compact Now Playing</Text>
              <Text style={styles.rowSub}>Use smaller artwork instead of immersive full art</Text>
            </View>
            <Switch
              value={preferences.compactPlayer}
              onValueChange={(val) => updatePreferences({ compactPlayer: val })}
              trackColor={{ false: WaveTheme.colors.border, true: accentColor }}
              thumbColor={WaveTheme.colors.text}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Audio & Playback</Text>

          <View style={styles.card}>
            <Text style={styles.rowTitle}>Lock-Screen Skip Interval</Text>
            <Text style={styles.rowSub}>Applied to iOS lock-screen forward/backward controls</Text>
            <View style={styles.pillGroup}>
              {SKIP_OPTIONS.map((secs) => {
                const active = preferences.skipIntervalSeconds === secs;
                return (
                  <Pressable
                    key={secs}
                    onPress={() => updatePreferences({ skipIntervalSeconds: secs })}
                    style={[
                      styles.pill,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{secs}s</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.rowTitle}>Smart Queue Placement</Text>
            <Text style={styles.rowSub}>Where tapping queue places a track in Up Next</Text>
            <View style={styles.pillGroup}>
              {QUEUE_PLACEMENT_OPTIONS.map(([mode, label]) => {
                const active = preferences.queuePlacement === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => updatePreferences({ queuePlacement: mode })}
                    style={[
                      styles.pill,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.rowTitle}>Default App Gain</Text>
            <Text style={styles.rowSub}>Initial player volume on launch (within iOS hardware level)</Text>
            <View style={styles.pillGroup}>
              {VOLUME_OPTIONS.map((opt) => {
                const active = preferences.defaultVolume === opt.value;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => {
                      updatePreferences({ defaultVolume: opt.value });
                      setVolume(opt.value);
                    }}
                    style={[
                      styles.pill,
                      active && { backgroundColor: accentColor, borderColor: accentColor },
                    ]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Equalizer (iOS Architecture Note)</Text>
          <View style={styles.card}>
            <View style={styles.eqHeader}>
              <Ionicons name="options-outline" size={20} color={WaveTheme.colors.warning} />
              <Text style={styles.eqStatus}>Hardware EQ Unavailable in Expo Audio</Text>
            </View>
            <Text style={styles.eqBody}>
              WaveTune uses Expo Audio (`AudioPlaylist`) for reliable HTTP streaming, background
              audio, and iOS lock-screen controls. Expo Audio wraps AVQueuePlayer and does not expose
              AVAudioEngine DSP nodes or real-time frequency gain bands, so WaveTune does not show
              fake EQ sliders.
            </Text>
            <Text style={styles.eqSubhead}>Supported Native Development-Build Path:</Text>
            <Text style={styles.eqBody}>
              1. Custom Swift Expo Module wrapping AVAudioEngine + AVAudioUnitEQ (5–10 parametric
              bands) compiled via EAS Build (`eas build --profile development`).{'\n'}
              2. Or integrate `react-native-audio-api` (Web Audio BiquadFilterNode graph) in a custom
              iOS development build.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Feature Scope & Licensing Notes</Text>
          <View style={styles.card}>
            <Text style={styles.eqSubhead}>Included (Legitimate & ₹0):</Text>
            <Text style={styles.eqBody}>
              • Web PWA (Vercel), iOS Expo Go & EAS Build support{'\n'}
              • Audius open-network full audio + background lock-screen playback{'\n'}
              • Official YouTube IFrame embeds (foreground only, compliant){'\n'}
              • Smart Queue (End / Next / Mix Next 10), Sleep Timer, LRCLIB Synced Lyrics{'\n'}
              • Collaborative Listening Rooms via Supabase Realtime
            </Text>
            <Text style={styles.eqSubhead}>Intentionally Excluded:</Text>
            <Text style={styles.eqBody}>
              WaveTune never bypasses YouTube ads, strips DRM, extracts raw YouTube audio for
              locked-screen playback, or caches commercial copyrighted MP3s offline.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>App Information & Data</Text>
          <View style={styles.card}>
            <InfoLine label="Application" value={`WaveTune v${appVersion}`} />
            <InfoLine label="Music Provider" value="Audius Open Audio Network (v1 REST)" />
            <InfoLine label="Lyrics Provider" value="LRCLIB (Synced & Plain)" />
            <InfoLine
              label="Cloud Sync"
              value={cloudEnabled ? 'Supabase Connected' : 'Local-Only (AsyncStorage)'}
            />
            <InfoLine
              label="iOS Background Audio"
              value="Configured (Requires EAS Dev Build on device)"
            />
          </View>

          <Pressable
            onPress={() =>
              Alert.alert('Clear History', 'Remove all locally stored listening history?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: () => void clearHistory() },
              ])
            }
            style={styles.dangerBtn}
          >
            <Ionicons name="trash-outline" size={18} color={WaveTheme.colors.danger} />
            <Text style={styles.dangerText}>Clear Listening History</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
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
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: WaveTheme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  content: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    padding: WaveTheme.spacing.lg,
    gap: WaveTheme.spacing.xl,
    paddingBottom: 48,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: WaveTheme.colors.surface,
    borderRadius: WaveTheme.radius.md,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    padding: WaveTheme.spacing.md,
    gap: 10,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: WaveTheme.colors.surface,
    borderRadius: WaveTheme.radius.md,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    padding: WaveTheme.spacing.md,
    gap: 12,
  },
  cardRowMeta: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: WaveTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  rowSub: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 12,
  },
  pillGroup: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: WaveTheme.radius.full,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  pillText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  pillTextActive: {
    color: WaveTheme.colors.text,
  },
  eqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eqStatus: {
    color: WaveTheme.colors.warning,
    fontSize: 14,
    fontWeight: '800',
  },
  eqSubhead: {
    color: WaveTheme.colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  eqBody: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  infoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 3,
  },
  infoLabel: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 13,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    color: WaveTheme.colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: WaveTheme.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.35)',
    backgroundColor: 'rgba(248, 113, 113, 0.08)',
  },
  dangerText: {
    color: WaveTheme.colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
