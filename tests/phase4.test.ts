/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  addTrackToPlaylistInList,
  createPlaylistItem,
  deletePlaylistFromList,
  removeTrackFromPlaylistInList,
  renamePlaylistInList,
  reorderPlaylistTracksInList,
  toggleFavouriteList,
} from '../src/database/libraryLogic';
import type { Track } from '../src/types/music';

function makeTrack(id: string): Track {
  return {
    id,
    provider: 'audius',
    title: `Song ${id}`,
    artist: 'Artist',
    durationSeconds: 150,
    isPlayable: true,
  };
}

test('toggleFavouriteList adds and removes tracks idempotently', () => {
  const t1 = makeTrack('1');
  const t2 = makeTrack('2');

  const added = toggleFavouriteList([], t1);
  assert.deepEqual(added.map((t) => t.id), ['1']);

  const addedTwo = toggleFavouriteList(added, t2);
  assert.deepEqual(addedTwo.map((t) => t.id), ['2', '1']);

  const removed = toggleFavouriteList(addedTwo, t1);
  assert.deepEqual(removed.map((t) => t.id), ['2']);
});

test('playlist CRUD, duplicate prevention, and track reordering work correctly', () => {
  const t1 = makeTrack('1');
  const t2 = makeTrack('2');
  const t3 = makeTrack('3');

  const pl = createPlaylistItem('Late Night', t1);
  let list = [pl];

  list = addTrackToPlaylistInList(list, pl.id, t1);
  assert.equal(list[0].tracks.length, 1);

  list = addTrackToPlaylistInList(list, pl.id, t2);
  list = addTrackToPlaylistInList(list, pl.id, t3);
  assert.deepEqual(list[0].tracks.map((t) => t.id), ['1', '2', '3']);

  list = reorderPlaylistTracksInList(list, pl.id, 0, 2);
  assert.deepEqual(list[0].tracks.map((t) => t.id), ['2', '3', '1']);

  list = renamePlaylistInList(list, pl.id, 'Night Drive');
  assert.equal(list[0].name, 'Night Drive');

  list = removeTrackFromPlaylistInList(list, pl.id, '3');
  assert.deepEqual(list[0].tracks.map((t) => t.id), ['2', '1']);

  list = deletePlaylistFromList(list, pl.id);
  assert.equal(list.length, 0);
});
