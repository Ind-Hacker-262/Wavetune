import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRoom } from '@/database/RoomContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';

export default function RoomsScreen() {
  const { supabaseReady, roomCode, role, memberCount, connectionStatus, createRoom, joinRoom, leaveRoom } =
    useRoom();
  const { currentTrack } = usePlayer();
  const [joinInput, setJoinInput] = useState('');

  const handleShare = () => {
    if (!roomCode) return;
    void Share.share({
      message: `Join my WaveTune Listening Room with code: ${roomCode}`,
    });
  };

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
        <Text style={styles.topTitle}>Listening Rooms</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!supabaseReady ? (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <Ionicons name="people-outline" size={22} color={WaveTheme.colors.warning} />
              <Text style={styles.cardTitle}>Supabase Realtime Required (₹0)</Text>
            </View>
            <Text style={styles.bodyText}>
              WaveTune Collaborative Rooms sync tracks and timestamps across devices in real time
              using Supabase Realtime Broadcast (free tier, no database tables needed).
            </Text>
            <Text style={styles.bodyText}>
              To enable Rooms, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`
              to your `.env` (or Vercel Environment Variables) and restart.
            </Text>
          </View>
        ) : roomCode ? (
          <View style={styles.card}>
            <Text style={styles.badge}>
              {role === 'host' ? 'HOSTING ROOM' : 'JOINED ROOM'} · {connectionStatus}
            </Text>
            <Text style={styles.roomCode}>{roomCode}</Text>
            <Text style={styles.bodyText}>
              {memberCount} participant{memberCount === 1 ? '' : 's'} connected ·{' '}
              {role === 'host'
                ? currentTrack
                  ? `Broadcasting "${currentTrack.title}"`
                  : 'Play any song to sync with listeners'
                : 'Synced to host playback & timestamps'}
            </Text>

            <View style={styles.btnRow}>
              <Pressable onPress={handleShare} style={styles.primaryBtn}>
                <Ionicons name="share-outline" size={16} color={WaveTheme.colors.text} />
                <Text style={styles.primaryBtnText}>Share Code</Text>
              </Pressable>
              <Pressable onPress={leaveRoom} style={styles.leaveBtn}>
                <Text style={styles.leaveBtnText}>Leave</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Host a Listening Room</Text>
              <Text style={styles.bodyText}>
                Create a room code and share it with friends so everyone stays synced with your
                active track and playback position.
              </Text>
              <Pressable onPress={createRoom} style={styles.primaryBtn}>
                <Ionicons name="radio-outline" size={18} color={WaveTheme.colors.text} />
                <Text style={styles.primaryBtnText}>Create Room</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Join a Friend&apos;s Room</Text>
              <View style={styles.joinRow}>
                <TextInput
                  value={joinInput}
                  onChangeText={setJoinInput}
                  placeholder="Enter code (e.g. WT-8F3K)"
                  placeholderTextColor={WaveTheme.colors.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.input}
                />
                <Pressable
                  onPress={() => joinRoom(joinInput)}
                  disabled={joinInput.trim().length < 4}
                  style={[
                    styles.primaryBtn,
                    joinInput.trim().length < 4 && { opacity: 0.45 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Join</Text>
                </Pressable>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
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
    maxWidth: 720,
    alignSelf: 'center',
    padding: WaveTheme.spacing.lg,
    gap: WaveTheme.spacing.lg,
  },
  card: {
    backgroundColor: WaveTheme.colors.surface,
    borderRadius: WaveTheme.radius.lg,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    padding: WaveTheme.spacing.lg,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    color: WaveTheme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  badge: {
    color: WaveTheme.colors.accentBright,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  roomCode: {
    color: WaveTheme.colors.text,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
  },
  bodyText: {
    color: WaveTheme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    height: 46,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    paddingHorizontal: 12,
    color: WaveTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    height: 46,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.accent,
  },
  primaryBtnText: {
    color: WaveTheme.colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  leaveBtn: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: WaveTheme.radius.md,
    borderWidth: 1,
    borderColor: WaveTheme.colors.danger,
    justifyContent: 'center',
  },
  leaveBtnText: {
    color: WaveTheme.colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
