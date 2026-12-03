import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtworkImage } from '@/components/ArtworkImage';
import { useRoom } from '@/database/RoomContext';
import { usePlayer } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';

export default function RoomsScreen() {
  const {
    supabaseReady,
    roomCode,
    role,
    displayName,
    setDisplayName,
    memberCount,
    connectionStatus,
    messages,
    songRequests,
    createRoom,
    joinRoom,
    leaveRoom,
    sendChatMessage,
    acceptSongRequest,
    dismissSongRequest,
  } = useRoom();
  const { currentTrack } = usePlayer();
  const [joinInput, setJoinInput] = useState('');
  const [chatDraft, setChatDraft] = useState('');

  const handleShare = () => {
    if (!roomCode) return;
    void Share.share({
      message: `Join my WaveTune Listening Room with code: ${roomCode}`,
    });
  };

  const handleSendChat = () => {
    if (!chatDraft.trim()) return;
    sendChatMessage(chatDraft);
    setChatDraft('');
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

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!supabaseReady ? (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <Ionicons name="people-outline" size={22} color={WaveTheme.colors.warning} />
              <Text style={styles.cardTitle}>Supabase Realtime Required (₹0)</Text>
            </View>
            <Text style={styles.bodyText}>
              WaveTune Collaborative Rooms sync tracks, live chat, and song requests across devices
              using Supabase Realtime Broadcast (free tier, no database tables needed).
            </Text>
            <Text style={styles.bodyText}>
              To enable Rooms, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`
              to your `.env` (or Vercel Environment Variables) and restart.
            </Text>
          </View>
        ) : roomCode ? (
          <>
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
                  : 'Synced to host playback & timestamps (use Search to request songs)'}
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

            {role === 'host' ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Song Requests ({songRequests.length})</Text>
                {songRequests.length === 0 ? (
                  <Text style={styles.mutedText}>
                    Guests can tap the paper-plane icon on any track in Search or Home to request
                    a song.
                  </Text>
                ) : (
                  songRequests.map((req) => (
                    <View key={req.id} style={styles.requestRow}>
                      <ArtworkImage artwork={req.track.artwork} size={42} radius={8} />
                      <View style={styles.requestMeta}>
                        <Text numberOfLines={1} style={styles.requestTitle}>
                          {req.track.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.mutedText}>
                          Requested by {req.requesterName}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => acceptSongRequest(req, 'play')}
                        style={styles.smallAcceptBtn}
                      >
                        <Text style={styles.smallAcceptText}>Play</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => acceptSongRequest(req, 'queue')}
                        style={styles.smallQueueBtn}
                      >
                        <Text style={styles.smallQueueText}>Queue</Text>
                      </Pressable>
                      <Pressable onPress={() => dismissSongRequest(req.id)} hitSlop={6}>
                        <Ionicons name="close" size={18} color={WaveTheme.colors.textMuted} />
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Room Chat</Text>
              {messages.length === 0 ? (
                <Text style={styles.mutedText}>No messages yet. Say hello to the room.</Text>
              ) : (
                <View style={styles.chatList}>
                  {messages.map((m) => (
                    <View key={m.id} style={styles.chatBubble}>
                      <Text style={styles.chatSender}>{m.senderName}</Text>
                      <Text style={styles.chatText}>{m.text}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.joinRow}>
                <TextInput
                  value={chatDraft}
                  onChangeText={setChatDraft}
                  placeholder="Send a message..."
                  placeholderTextColor={WaveTheme.colors.textMuted}
                  returnKeyType="send"
                  onSubmitEditing={handleSendChat}
                  style={styles.input}
                />
                <Pressable
                  onPress={handleSendChat}
                  disabled={!chatDraft.trim()}
                  style={[styles.primaryBtn, !chatDraft.trim() && { opacity: 0.45 }]}
                >
                  <Ionicons name="send" size={16} color={WaveTheme.colors.text} />
                </Pressable>
              </View>
            </View>
          </>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Your Display Name</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Listener"
                placeholderTextColor={WaveTheme.colors.textMuted}
                style={styles.input}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Host a Listening Room</Text>
              <Text style={styles.bodyText}>
                Create a room code and share it with friends so everyone stays synced with your
                active track, live chat, and song requests.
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
    paddingBottom: 60,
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
  mutedText: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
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
    fontWeight: '600',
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
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  requestMeta: {
    flex: 1,
    gap: 2,
  },
  requestTitle: {
    color: WaveTheme.colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  smallAcceptBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: WaveTheme.radius.sm,
    backgroundColor: WaveTheme.colors.accent,
  },
  smallAcceptText: {
    color: WaveTheme.colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  smallQueueBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: WaveTheme.radius.sm,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
  smallQueueText: {
    color: WaveTheme.colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  chatList: {
    gap: 8,
  },
  chatBubble: {
    padding: 10,
    borderRadius: WaveTheme.radius.md,
    backgroundColor: WaveTheme.colors.surfaceElevated,
    gap: 2,
  },
  chatSender: {
    color: WaveTheme.colors.accentBright,
    fontSize: 11,
    fontWeight: '800',
  },
  chatText: {
    color: WaveTheme.colors.text,
    fontSize: 14,
  },
});
