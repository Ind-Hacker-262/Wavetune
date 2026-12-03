import type { RealtimeChannel } from '@supabase/supabase-js';

import type { Track } from '../types/music';
import { getSupabaseClient } from './supabaseService';

export type RoomSyncPayload = {
  hostId: string;
  track: Track | null;
  isPlaying: boolean;
  positionSeconds: number;
  sentAtMs: number;
};

export type RoomChatMessage = {
  id: string;
  senderName: string;
  text: string;
  sentAtMs: number;
};

export type RoomSongRequest = {
  id: string;
  requesterName: string;
  track: Track;
  sentAtMs: number;
};

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'WT-';
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

/** Estimate host's live playback position accounting for message transit elapsed time. */
export function computeDriftAdjustedPosition(
  payload: Pick<RoomSyncPayload, 'isPlaying' | 'positionSeconds' | 'sentAtMs'>,
  nowMs = Date.now()
): number {
  const base = Math.max(0, payload.positionSeconds);
  if (!payload.isPlaying) return base;
  const elapsedSeconds = Math.max(0, (nowMs - payload.sentAtMs) / 1000);
  // Cap network compensation at 10s so stale clocks don't overshoot.
  return base + Math.min(10, elapsedSeconds);
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function buildRoomChatMessage(senderName: string, text: string): RoomChatMessage | null {
  const cleanText = text.trim();
  if (!cleanText) return null;
  return {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    senderName: senderName.trim() || 'Listener',
    text: cleanText.slice(0, 300),
    sentAtMs: Date.now(),
  };
}

export type RoomConnection = {
  broadcastState: (payload: RoomSyncPayload) => void;
  sendChat: (message: RoomChatMessage) => void;
  sendSongRequest: (request: RoomSongRequest) => void;
  leave: () => void;
};

export function connectListeningRoom(
  roomCode: string,
  participantId: string,
  handlers: {
    onSync: (payload: RoomSyncPayload) => void;
    onChat: (message: RoomChatMessage) => void;
    onSongRequest: (request: RoomSongRequest) => void;
    onMembersChange: (count: number) => void;
    onStatus: (status: string) => void;
  }
): RoomConnection | null {
  const client = getSupabaseClient();
  if (!client) return null;

  const normalized = normalizeRoomCode(roomCode);
  const channel: RealtimeChannel = client.channel(`wavetune-room:${normalized}`, {
    config: {
      broadcast: { self: false },
      presence: { key: participantId },
    },
  });

  channel
    .on('broadcast', { event: 'room_sync' }, ({ payload }) => {
      if (payload && typeof payload === 'object') {
        handlers.onSync(payload as RoomSyncPayload);
      }
    })
    .on('broadcast', { event: 'room_chat' }, ({ payload }) => {
      if (payload && typeof payload === 'object') {
        handlers.onChat(payload as RoomChatMessage);
      }
    })
    .on('broadcast', { event: 'song_request' }, ({ payload }) => {
      if (payload && typeof payload === 'object') {
        handlers.onSongRequest(payload as RoomSongRequest);
      }
    })
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      handlers.onMembersChange(Object.keys(state).length);
    })
    .subscribe((status) => {
      handlers.onStatus(status);
      if (status === 'SUBSCRIBED') {
        void channel.track({ joinedAt: Date.now() });
      }
    });

  return {
    broadcastState: (payload: RoomSyncPayload) => {
      void channel.send({ type: 'broadcast', event: 'room_sync', payload });
    },
    sendChat: (message: RoomChatMessage) => {
      void channel.send({ type: 'broadcast', event: 'room_chat', payload: message });
    },
    sendSongRequest: (request: RoomSongRequest) => {
      void channel.send({ type: 'broadcast', event: 'song_request', payload: request });
    },
    leave: () => {
      void client.removeChannel(channel);
    },
  };
}
