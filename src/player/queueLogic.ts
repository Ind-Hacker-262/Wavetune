import type { RepeatMode, Track } from '../types/music';
import { buildShuffledQueue } from '../utils/format';

export type QueueState = {
  originalQueue: Track[];
  queue: Track[];
  currentIndex: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
};

export const INITIAL_QUEUE_STATE: QueueState = {
  originalQueue: [],
  queue: [],
  currentIndex: -1,
  shuffle: false,
  repeatMode: 'off',
};

export function createQueueForPlayback(
  tracks: Track[],
  startTrackId: string,
  shuffle: boolean,
  repeatMode: RepeatMode
): QueueState {
  const playable = tracks.filter((t) => t.isPlayable);
  if (playable.length === 0) {
    return { ...INITIAL_QUEUE_STATE, shuffle, repeatMode };
  }

  const target = playable.find((t) => t.id === startTrackId) ?? playable[0];
  const queue = shuffle ? buildShuffledQueue(playable, target.id) : playable;
  const currentIndex = Math.max(0, queue.findIndex((t) => t.id === target.id));

  return {
    originalQueue: playable,
    queue,
    currentIndex,
    shuffle,
    repeatMode,
  };
}

export function toggleShuffleState(state: QueueState): QueueState {
  const nextShuffle = !state.shuffle;
  if (state.queue.length === 0 || state.currentIndex < 0) {
    return { ...state, shuffle: nextShuffle };
  }
  const current = state.queue[state.currentIndex];
  const nextQueue = nextShuffle
    ? buildShuffledQueue(state.originalQueue, current?.id)
    : [...state.originalQueue];
  const nextIndex = current ? Math.max(0, nextQueue.findIndex((t) => t.id === current.id)) : 0;

  return {
    ...state,
    shuffle: nextShuffle,
    queue: nextQueue,
    currentIndex: nextIndex,
  };
}

export function cycleRepeatMode(mode: RepeatMode): RepeatMode {
  if (mode === 'off') return 'all';
  if (mode === 'all') return 'one';
  return 'off';
}

export function getNextTrackIndex(state: QueueState): number | null {
  if (state.queue.length === 0 || state.currentIndex < 0) return null;
  if (state.repeatMode === 'one') return state.currentIndex;
  const next = state.currentIndex + 1;
  if (next < state.queue.length) return next;
  return state.repeatMode === 'all' ? 0 : null;
}

export function getPreviousTrackIndex(state: QueueState, currentTimeSeconds: number): number | null {
  if (state.queue.length === 0 || state.currentIndex < 0) return null;
  // Standard mobile music player UX: restart current track if past 3 seconds.
  if (currentTimeSeconds > 3) return state.currentIndex;
  const prev = state.currentIndex - 1;
  if (prev >= 0) return prev;
  return state.repeatMode === 'all' ? state.queue.length - 1 : 0;
}

export function clampSeekTime(seconds: number, durationSeconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;
  return Math.min(seconds, durationSeconds);
}
