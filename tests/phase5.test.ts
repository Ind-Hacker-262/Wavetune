/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cleanTrackTitleForLyrics,
  clearLyricsCache,
  fetchLyricsForTrack,
  LyricsError,
} from '../src/services/lyricsService';
import {
  buildRoomChatMessage,
  computeDriftAdjustedPosition,
  generateRoomCode,
  normalizeRoomCode,
} from '../src/services/roomService';
import type { Track } from '../src/types/music';

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: 'trk-lrc',
    provider: 'audius',
    title: 'Solar Echo (feat. Aria)',
    artist: 'Kairo',
    durationSeconds: 205,
    isPlayable: true,
    ...overrides,
  };
}

test('cleanTrackTitleForLyrics strips feat/remix/prod tags cleanly', () => {
  assert.equal(cleanTrackTitleForLyrics('Solar Echo (feat. Aria)'), 'Solar Echo');
  assert.equal(cleanTrackTitleForLyrics('Drift [Prod. Nova]'), 'Drift');
  assert.equal(cleanTrackTitleForLyrics('Pure Horizon'), 'Pure Horizon');
});

test('fetchLyricsForTrack falls back to /api/search when /api/get returns 404 and prefers synced lyrics', async () => {
  clearLyricsCache();
  const track = makeTrack();

  const result = await fetchLyricsForTrack(track, {
    bypassCache: true,
    fetchFn: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/get')) {
        return new Response(null, { status: 404 });
      }
      return new Response(
        JSON.stringify([
          {
            trackName: 'Solar Echo',
            artistName: 'Kairo',
            plainLyrics: 'Plain only version',
          },
          {
            trackName: 'Solar Echo',
            artistName: 'Kairo',
            syncedLyrics: '[00:04.00]Line one\n[00:10.50]Line two',
            plainLyrics: 'Line one\nLine two',
          },
        ])
      );
    }) as typeof fetch,
  });

  assert.ok(result);
  assert.equal(result.syncedLyrics.length, 2);
  assert.equal(result.syncedLyrics[1].text, 'Line two');
});

test('fetchLyricsForTrack handles plain-only lyrics and 429 rate limits', async () => {
  clearLyricsCache();
  const plain = await fetchLyricsForTrack(makeTrack({ id: 'plain-1', title: 'Acoustic Dawn' }), {
    bypassCache: true,
    fetchFn: (async () =>
      new Response(
        JSON.stringify({
          trackName: 'Acoustic Dawn',
          artistName: 'Kairo',
          plainLyrics: 'Just plain lyrics here.',
          syncedLyrics: null,
        })
      )) as typeof fetch,
  });

  assert.ok(plain);
  assert.equal(plain.syncedLyrics.length, 0);
  assert.equal(plain.plainLyrics, 'Just plain lyrics here.');

  await assert.rejects(
    () =>
      fetchLyricsForTrack(makeTrack({ id: 'rate-1' }), {
        bypassCache: true,
        fetchFn: (async () =>
          new Response(null, { status: 429, headers: { 'Retry-After': '8' } })) as typeof fetch,
      }),
    (err: unknown) =>
      err instanceof LyricsError && err.code === 'RATE_LIMIT' && err.retryAfterSeconds === 8
  );
});

test('roomService generates valid room codes and computes drift-adjusted timestamps', () => {
  const code = generateRoomCode();
  assert.match(code, /^WT-[A-Z0-9]{4}$/);
  assert.equal(normalizeRoomCode(' wt-8f3k '), 'WT-8F3K');

  const pausedPos = computeDriftAdjustedPosition(
    { isPlaying: false, positionSeconds: 42, sentAtMs: 1000 },
    6000
  );
  assert.equal(pausedPos, 42);

  const playingPos = computeDriftAdjustedPosition(
    { isPlaying: true, positionSeconds: 40, sentAtMs: 1000 },
    3500
  );
  assert.equal(playingPos, 42.5);

  assert.equal(buildRoomChatMessage('Host', '   '), null);
  const msg = buildRoomChatMessage('Host', ' Drop next track! ');
  assert.ok(msg);
  assert.equal(msg.senderName, 'Host');
  assert.equal(msg.text, 'Drop next track!');
});
