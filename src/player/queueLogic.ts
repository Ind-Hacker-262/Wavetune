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

export function enqueueTrackInState(
  state: QueueState,
  track: Track,
  placement: 'next' | 'end' | 'mix10'
): QueueState {
  if (!track.isPlayable) return state;
  if (state.queue.length === 0 || state.currentIndex < 0) {
    return createQueueForPlayback([track], track.id, state.shuffle, state.repeatMode);
  }

  // Avoid duplicate track IDs in queue (move upcoming copy if not currently playing).
  const current = state.queue[state.currentIndex];
  if (current?.id === track.id) return state;

  const filteredQueue = state.queue.filter((t) => t.id !== track.id);
  const currentIdx = Math.max(0, filteredQueue.findIndex((t) => t.id === current?.id));
  let insertAt: number;
  if (placement === 'next') {
    insertAt = currentIdx + 1;
  } else if (placement === 'mix10') {
    const maxOffset = Math.min(10, filteredQueue.length - currentIdx);
    const offset = maxOffset <= 1 ? 1 : 1 + Math.floor(Math.random() * maxOffset);
    insertAt = Math.min(filteredQueue.length, currentIdx + offset);
  } else {
    insertAt = filteredQueue.length;
  }
  const nextQueue = [
    ...filteredQueue.slice(0, insertAt),
    track,
    ...filteredQueue.slice(insertAt),
  ];

  const filteredOriginal = state.originalQueue.filter((t) => t.id !== track.id);
  return {
    ...state,
    originalQueue: [...filteredOriginal, track],
    queue: nextQueue,
    currentIndex: currentIdx,
  };
}

export function removeTrackFromQueueState(state: QueueState, index: number): QueueState {
  if (index < 0 || index >= state.queue.length || index === state.currentIndex) {
    return state;
  }
  const target = state.queue[index];
  const nextQueue = state.queue.filter((_, i) => i !== index);
  const nextIndex = index < state.currentIndex ? state.currentIndex - 1 : state.currentIndex;
  return {
    ...state,
    originalQueue: state.originalQueue.filter((t) => t.id !== target?.id),
    queue: nextQueue,
    currentIndex: nextIndex,
  };
}
