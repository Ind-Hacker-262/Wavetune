import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';

import { usePlayer } from '../player/PlayerContext';
import {
  computeDriftAdjustedPosition,
  connectListeningRoom,
  generateRoomCode,
  normalizeRoomCode,
  type RoomConnection,
  type RoomSyncPayload,
} from '../services/roomService';
import { isSupabaseConfigured } from '../services/supabaseService';

type RoomRole = 'host' | 'guest' | null;

type RoomContextValue = {
  supabaseReady: boolean;
  roomCode: string | null;
  role: RoomRole;
  memberCount: number;
  connectionStatus: string;
  createRoom: () => void;
  joinRoom: (code: string) => void;
  leaveRoom: () => void;
};

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ children }: { children: React.ReactNode }) {
  const { currentTrack, isPlaying, currentTime, playTrack, togglePlayPause, seekTo } = usePlayer();

  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [role, setRole] = useState<RoomRole>(null);
  const [memberCount, setMemberCount] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');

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

  const createRoom = useCallback(() => {
    if (!isSupabaseConfigured()) return;
    leaveRoom();
    const code = generateRoomCode();
    const conn = connectListeningRoom(
      code,
      participantId,
      () => {},
      setMemberCount,
      (status) => {
        setConnectionStatus(status);
        if (status === 'SUBSCRIBED') broadcastHostState();
      }
    );
    if (!conn) return;
    connRef.current = conn;
    setRoomCode(code);
    setRole('host');
  }, [broadcastHostState, leaveRoom, participantId]);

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
      const conn = connectListeningRoom(
        code,
        participantId,
        (payload) => void handleGuestSync(payload),
        setMemberCount,
        setConnectionStatus
      );
      if (!conn) return;
      connRef.current = conn;
      setRoomCode(code);
      setRole('guest');
    },
    [handleGuestSync, leaveRoom, participantId]
  );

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
      memberCount,
      connectionStatus,
      createRoom,
      joinRoom,
      leaveRoom,
    }),
    [connectionStatus, createRoom, joinRoom, leaveRoom, memberCount, role, roomCode]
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
