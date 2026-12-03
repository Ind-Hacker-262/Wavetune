import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';

import { usePlayer } from '../player/PlayerContext';
import {
  buildRoomChatMessage,
  computeDriftAdjustedPosition,
  connectListeningRoom,
  generateRoomCode,
  normalizeRoomCode,
  type RoomChatMessage,
  type RoomConnection,
  type RoomSongRequest,
  type RoomSyncPayload,
} from '../services/roomService';
import { isSupabaseConfigured } from '../services/supabaseService';
import type { Track } from '../types/music';

type RoomRole = 'host' | 'guest' | null;

type RoomContextValue = {
  supabaseReady: boolean;
  roomCode: string | null;
  role: RoomRole;
  displayName: string;
  setDisplayName: (name: string) => void;
  memberCount: number;
  connectionStatus: string;
  messages: RoomChatMessage[];
  songRequests: RoomSongRequest[];
  createRoom: () => void;
  joinRoom: (code: string) => void;
  leaveRoom: () => void;
  sendChatMessage: (text: string) => void;
  requestTrackInRoom: (track: Track) => void;
  acceptSongRequest: (request: RoomSongRequest, mode: 'play' | 'queue') => void;
  dismissSongRequest: (requestId: string) => void;
};

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ children }: { children: React.ReactNode }) {
  const { currentTrack, isPlaying, currentTime, playTrack, enqueueTrack, togglePlayPause, seekTo } =
    usePlayer();

  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [role, setRole] = useState<RoomRole>(null);
  const [displayName, setDisplayName] = useState('Listener');
  const [memberCount, setMemberCount] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [songRequests, setSongRequests] = useState<RoomSongRequest[]>([]);

  const connRef = useRef<RoomConnection | null>(null);
  const participantId = useId();
  const playerStateRef = useRef({ currentTrack, isPlaying, currentTime });

  useEffect(() => {
    playerStateRef.current = { currentTrack, isPlaying, currentTime };
  }, [currentTime, currentTrack, isPlaying]);

  const leaveRoom = useCallback(() => {
    connRef.current?.leave();
    connRef.current = null;
    setRoomCode(null);
    setRole(null);
    setMemberCount(0);
    setMessages([]);
    setSongRequests([]);
    setConnectionStatus('disconnected');
  }, []);

  useEffect(() => {
    return () => {
      connRef.current?.leave();
    };
  }, []);

  const broadcastHostState = useCallback(() => {
    const snap = playerStateRef.current;
    connRef.current?.broadcastState({
      hostId: participantId,
      track: snap.currentTrack,
      isPlaying: snap.isPlaying,
      positionSeconds: snap.currentTime,
      sentAtMs: Date.now(),
    });
  }, [participantId]);

  const appendChat = useCallback((msg: RoomChatMessage) => {
    setMessages((prev) => [...prev.slice(-49), msg]);
  }, []);

  const appendSongRequest = useCallback((req: RoomSongRequest) => {
    setSongRequests((prev) =>
      prev.some((item) => item.track.id === req.track.id) ? prev : [req, ...prev].slice(0, 20)
    );
  }, []);

  const createRoom = useCallback(() => {
    if (!isSupabaseConfigured()) return;
    leaveRoom();
    const code = generateRoomCode();
    const conn = connectListeningRoom(code, participantId, {
      onSync: () => {},
      onChat: appendChat,
      onSongRequest: appendSongRequest,
      onMembersChange: setMemberCount,
      onStatus: (status) => {
        setConnectionStatus(status);
        if (status === 'SUBSCRIBED') broadcastHostState();
      },
    });
    if (!conn) return;
    connRef.current = conn;
    setRoomCode(code);
    setRole('host');
  }, [appendChat, appendSongRequest, broadcastHostState, leaveRoom, participantId]);

  const handleGuestSync = useCallback(
    async (payload: RoomSyncPayload) => {
      if (!payload.track) return;
      const snap = playerStateRef.current;
      const targetPos = computeDriftAdjustedPosition(payload);

      if (snap.currentTrack?.id !== payload.track.id) {
        await playTrack(payload.track);
        if (targetPos > 1) {
          setTimeout(() => void seekTo(targetPos), 450);
        }
        return;
      }

      if (payload.isPlaying !== snap.isPlaying) {
        togglePlayPause();
      }

      if (Math.abs(snap.currentTime - targetPos) > 2.5) {
        await seekTo(targetPos);
      }
    },
    [playTrack, seekTo, togglePlayPause]
  );

  const joinRoom = useCallback(
    (rawCode: string) => {
      const code = normalizeRoomCode(rawCode);
      if (!isSupabaseConfigured() || code.length < 4) return;
      leaveRoom();
      const conn = connectListeningRoom(code, participantId, {
        onSync: (payload) => void handleGuestSync(payload),
        onChat: appendChat,
        onSongRequest: appendSongRequest,
        onMembersChange: setMemberCount,
        onStatus: setConnectionStatus,
      });
      if (!conn) return;
      connRef.current = conn;
      setRoomCode(code);
      setRole('guest');
    },
    [appendChat, appendSongRequest, handleGuestSync, leaveRoom, participantId]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!connRef.current || !roomCode) return;
      const msg = buildRoomChatMessage(displayName || (role === 'host' ? 'Host' : 'Listener'), text);
      if (!msg) return;
      appendChat(msg);
      connRef.current.sendChat(msg);
    },
    [appendChat, displayName, role, roomCode]
  );

  const requestTrackInRoom = useCallback(
    (track: Track) => {
      if (!connRef.current || !roomCode || !track.isPlayable) return;
      const req: RoomSongRequest = {
        id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        requesterName: displayName.trim() || 'Listener',
        track,
        sentAtMs: Date.now(),
      };
      connRef.current.sendSongRequest(req);
    },
    [displayName, roomCode]
  );

  const acceptSongRequest = useCallback(
    (request: RoomSongRequest, mode: 'play' | 'queue') => {
      setSongRequests((prev) => prev.filter((r) => r.id !== request.id));
      if (mode === 'play') {
        void playTrack(request.track);
      } else {
        enqueueTrack(request.track, 'next');
      }
    },
    [enqueueTrack, playTrack]
  );

  const dismissSongRequest = useCallback((requestId: string) => {
    setSongRequests((prev) => prev.filter((r) => r.id !== requestId));
  }, []);

  useEffect(() => {
    if (role !== 'host' || !connRef.current) return;
    broadcastHostState();
    const timer = setInterval(broadcastHostState, 3000);
    return () => clearInterval(timer);
  }, [broadcastHostState, currentTrack?.id, isPlaying, role]);

  const value = useMemo<RoomContextValue>(
    () => ({
      supabaseReady: isSupabaseConfigured(),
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
      requestTrackInRoom,
      acceptSongRequest,
      dismissSongRequest,
    }),
    [
      acceptSongRequest,
      connectionStatus,
      createRoom,
      dismissSongRequest,
      displayName,
      joinRoom,
      leaveRoom,
      memberCount,
      messages,
      requestTrackInRoom,
      role,
      roomCode,
      sendChatMessage,
      songRequests,
    ]
  );

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom(): RoomContextValue {
  const ctx = useContext(RoomContext);
  if (!ctx) {
    throw new Error('useRoom must be used inside RoomProvider.');
  }
  return ctx;
}
