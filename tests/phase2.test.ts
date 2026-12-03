/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampSeekTime,
  createQueueForPlayback,
  cycleRepeatMode,
  enqueueTrackInState,
  getNextTrackIndex,
  getPreviousTrackIndex,
  removeTrackFromQueueState,
  toggleShuffleState,
} from '../src/player/queueLogic';
import type { Track } from '../src/types/music';

function makeTrack(id: string, isPlayable = true): Track {
  return {
    id,
    provider: 'audius',
    title: `Track ${id}`,
    artist: 'Artist',
    durationSeconds: 180,
    isPlayable,
    streamUrl: isPlayable ? `https://api.audius.co/v1/tracks/${id}/stream` : undefined,
  };
}

test('createQueueForPlayback filters unplayable tracks and selects start track', () => {
  const tracks = [makeTrack('1', true), makeTrack('2', false), makeTrack('3', true)];
  const state = createQueueForPlayback(tracks, '3', false, 'off');
  assert.deepEqual(
    state.queue.map((t) => t.id),
    ['1', '3']
  );
  assert.equal(state.currentIndex, 1);
});

test('toggleShuffleState preserves current track at index 0 and restores order on unshuffle', () => {
  const tracks = [makeTrack('1'), makeTrack('2'), makeTrack('3'), makeTrack('4')];
  const initial = createQueueForPlayback(tracks, '3', false, 'all');
  const shuffled = toggleShuffleState(initial);
  assert.equal(shuffled.shuffle, true);
  assert.equal(shuffled.queue[0].id, '3');
  assert.equal(shuffled.currentIndex, 0);
  assert.equal(shuffled.queue.length, 4);

  const restored = toggleShuffleState(shuffled);
  assert.equal(restored.shuffle, false);
  assert.deepEqual(
    restored.queue.map((t) => t.id),
    ['1', '2', '3', '4']
  );
  assert.equal(restored.currentIndex, 2);
});

test('repeatMode cycling, next/previous navigation, and seek clamping work on boundaries', () => {
  assert.equal(cycleRepeatMode('off'), 'all');
  assert.equal(cycleRepeatMode('all'), 'one');
  assert.equal(cycleRepeatMode('one'), 'off');

  const tracks = [makeTrack('1'), makeTrack('2')];
  const atEndOff = createQueueForPlayback(tracks, '2', false, 'off');
  assert.equal(getNextTrackIndex(atEndOff), null);

  const atEndAll = { ...atEndOff, repeatMode: 'all' as const };
  assert.equal(getNextTrackIndex(atEndAll), 0);

  const atStart = createQueueForPlayback(tracks, '1', false, 'all');
  assert.equal(getPreviousTrackIndex(atStart, 1.5), 1);
  assert.equal(getPreviousTrackIndex(atStart, 6), 0);

  assert.equal(clampSeekTime(-10, 180), 0);
  assert.equal(clampSeekTime(250, 180), 180);
  assert.equal(clampSeekTime(45, 0), 0);
});

test('enqueueTrackInState inserts next/end without duplicating and removeTrackFromQueueState adjusts index', () => {
  const tracks = [makeTrack('1'), makeTrack('2')];
  let state = createQueueForPlayback(tracks, '1', false, 'off');

  state = enqueueTrackInState(state, makeTrack('3'), 'next');
  assert.deepEqual(state.queue.map((t) => t.id), ['1', '3', '2']);

  state = enqueueTrackInState(state, makeTrack('3'), 'end');
  assert.deepEqual(state.queue.map((t) => t.id), ['1', '2', '3']);

  state = enqueueTrackInState(state, makeTrack('4'), 'mix10');
  assert.equal(state.queue[0]?.id, '1');
  assert.equal(state.queue.length, 4);
  assert.ok(state.queue.some((t) => t.id === '4'));

  state = removeTrackFromQueueState(state, 1);
  assert.equal(state.queue.length, 3);
  assert.equal(state.currentIndex, 0);
});
