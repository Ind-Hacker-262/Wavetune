/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import { AudiusProvider, mapAudiusTrack } from '../src/providers/AudiusProvider';
import { ProviderError } from '../src/providers/MusicProvider';
import {
  buildShuffledQueue,
  findActiveLyricIndex,
  formatDuration,
  parseLrcLyrics,
  reorderList,
} from '../src/utils/format';

test('mapAudiusTrack marks unrestricted tracks playable and gated tracks unplayable', () => {
  const playable = mapAudiusTrack({
    id: 'trk1',
    title: 'Midnight Pulse',
    duration: 215,
    is_streamable: true,
    user: { id: 'u1', name: 'Nova' },
    artwork: { '480x480': 'https://cdn.example/art.jpg' },
  });
  assert.notEqual(playable, null);
  if (!playable) return;
  assert.equal(playable.isPlayable, true);
  assert.match(playable.streamUrl ?? '', /\/tracks\/trk1\/stream\?app_name=WaveTune$/);

  const gated = mapAudiusTrack({
    id: 'trk2',
    title: 'VIP Dub',
    duration: 180,
    stream_conditions: { usdc_purchase: { price: 500 } },
    access: { stream: false },
    user: { id: 'u2', name: 'Locked Artist' },
  });
  assert.notEqual(gated, null);
  if (!gated) return;
  assert.equal(gated.isPlayable, false);
  assert.equal(gated.streamUrl, undefined);
  assert.ok(gated.unplayableReason);
});

test('AudiusProvider rejects non-playable track streamUrl and surfaces 429 rate limits', async () => {
  const provider = new AudiusProvider({
    fetchFn: (async () =>
      new Response(JSON.stringify({}), {
        status: 429,
        headers: { 'Retry-After': '12' },
      })) as typeof fetch,
  });

  await assert.rejects(
    () => provider.getTrendingTracks(5),
    (err: unknown) =>
      err instanceof ProviderError && err.code === 'RATE_LIMIT' && err.retryAfterSeconds === 12
  );

  assert.throws(
    () =>
      provider.getStreamUrl({
        id: 'x',
        provider: 'audius',
        title: 'Blocked',
        artist: 'A',
        durationSeconds: 100,
        isPlayable: false,
      }),
    (err: unknown) => err instanceof ProviderError && err.code === 'UNAVAILABLE'
  );
});

test('formatDuration, LRC parser, shuffle, and reorder behave correctly', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3661), '1:01:01');

  const lines = parseLrcLyrics('[00:12.50]First line\n[00:05.00]Intro line\n[00:20.00]');
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, 'Intro line');
  assert.equal(findActiveLyricIndex(lines, 3), -1);
  assert.equal(findActiveLyricIndex(lines, 13), 1);

  const tracks = ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    provider: 'audius',
    title: id,
    artist: 'Art',
    durationSeconds: 10,
    isPlayable: true,
  }));
  const shuffled = buildShuffledQueue(tracks, 'c');
  assert.equal(shuffled[0].id, 'c');
  assert.equal(shuffled.length, 4);

  assert.deepEqual(reorderList(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
});
