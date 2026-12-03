/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';

import { AudiusProvider } from '../src/providers/AudiusProvider';
import { ProviderError } from '../src/providers/MusicProvider';
import { parseIso8601Duration, YouTubeEmbedProvider } from '../src/providers/YouTubeEmbedProvider';

test('AudiusProvider search returns tracks, artists, and albums and short-circuits blank queries', async () => {
  let called = 0;
  const provider = new AudiusProvider({
    fetchFn: (async (input: RequestInfo | URL) => {
      called++;
      const url = String(input);
      if (url.includes('/tracks/search')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 't1',
                title: 'Neon Waves',
                duration: 200,
                is_streamable: true,
                user: { id: 'a1', name: 'Synthwave' },
              },
            ],
          })
        );
      }
      if (url.includes('/users/search')) {
        return new Response(
          JSON.stringify({
            data: [{ id: 'a1', name: 'Synthwave', handle: 'synthwave', track_count: 12 }],
          })
        );
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              id: 'p1',
              playlist_name: 'Night Drive',
              is_album: true,
              user: { id: 'a1', name: 'Synthwave' },
            },
          ],
        })
      );
    }) as typeof fetch,
  });

  const empty = await provider.search('   ');
  assert.equal(called, 0);
  assert.equal(empty.tracks.length, 0);

  const res = await provider.search('neon', 10);
  assert.equal(called, 3);
  assert.equal(res.tracks[0]?.title, 'Neon Waves');
  assert.equal(res.artists[0]?.handle, 'synthwave');
  assert.equal(res.albums[0]?.isAlbum, true);
});

test('AudiusProvider getRecommendedTracks excludes seed track and unplayable tracks', async () => {
  const provider = new AudiusProvider({
    fetchFn: (async () =>
      new Response(
        JSON.stringify({
          data: [
            { id: 'seed', title: 'Seed', duration: 100, is_streamable: true, user: { name: 'A' } },
            { id: 'gated', title: 'Locked', duration: 100, is_streamable: false, user: { name: 'B' } },
            { id: 'ok', title: 'Next Gem', duration: 180, is_streamable: true, user: { name: 'C' } },
          ],
        })
      )) as typeof fetch,
  });

  const recs = await provider.getRecommendedTracks(
    {
      id: 'seed',
      provider: 'audius',
      title: 'Seed',
      artist: 'A',
      genre: 'Electronic',
      durationSeconds: 100,
      isPlayable: true,
    },
    5
  );

  assert.deepEqual(
    recs.map((t) => t.id),
    ['ok']
  );
});

test('AudiusProvider raises INVALID_RESPONSE when data wrapper is missing', async () => {
  const provider = new AudiusProvider({
    fetchFn: (async () => new Response(JSON.stringify({ ok: true }), { status: 200 })) as typeof fetch,
  });

  await assert.rejects(
    () => provider.getPlaylistTracks('bad-id'),
    (err: unknown) => err instanceof ProviderError && err.code === 'INVALID_RESPONSE'
  );
});

test('AudiusProvider getTracksByQuery searches tracks and skips empty queries', async () => {
  let called = 0;
  const provider = new AudiusProvider({
    fetchFn: (async () => {
      called++;
      return new Response(
        JSON.stringify({
          data: [
            { id: 'h1', title: 'Hindi Lo-Fi Mix', duration: 190, is_streamable: true, user: { name: 'DesiBeats' } },
          ],
        })
      );
    }) as typeof fetch,
  });

  assert.deepEqual(await provider.getTracksByQuery('   '), []);
  assert.equal(called, 0);

  const tracks = await provider.getTracksByQuery('hindi lofi', 10);
  assert.equal(called, 1);
  assert.equal(tracks[0]?.title, 'Hindi Lo-Fi Mix');
});

test('YouTubeEmbedProvider parses ISO durations, enriches tracks, and enforces API key', async () => {
  assert.equal(parseIso8601Duration('PT3M45S'), 225);
  assert.equal(parseIso8601Duration('PT1H2M5S'), 3725);
  assert.equal(parseIso8601Duration('PT45S'), 45);

  const keyless = new YouTubeEmbedProvider({ apiKey: '' });
  await assert.rejects(
    () => keyless.getTracksByQuery('dhurandhar'),
    (err: unknown) => err instanceof ProviderError && err.code === 'UNAVAILABLE'
  );

  const provider = new YouTubeEmbedProvider({
    apiKey: 'test-key',
    fetchFn: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/search')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: { videoId: 'vid1' },
                snippet: {
                  title: 'Shararat (From &quot;Dhurandhar&quot;)',
                  channelTitle: 'Saregama Music - Topic',
                  thumbnails: { high: { url: 'https://i.ytimg.com/vi/vid1/hqdefault.jpg' } },
                },
              },
              {
                id: { videoId: 'vid2' },
                snippet: {
                  title: 'Blocked Video',
                  channelTitle: 'Label',
                },
              },
            ],
          })
        );
      }
      return new Response(
        JSON.stringify({
          items: [
            { id: 'vid1', contentDetails: { duration: 'PT3M44S' }, status: { embeddable: true } },
            { id: 'vid2', contentDetails: { duration: 'PT2M00S' }, status: { embeddable: false } },
          ],
        })
      );
    }) as typeof fetch,
  });

  const tracks = await provider.getTracksByQuery('dhurandhar', 5);
  assert.equal(tracks.length, 2);
  assert.equal(tracks[0]?.title, 'Shararat (From "Dhurandhar")');
  assert.equal(tracks[0]?.artist, 'Saregama Music');
  assert.equal(tracks[0]?.durationSeconds, 224);
  assert.equal(tracks[0]?.isPlayable, true);
  assert.equal(tracks[1]?.isPlayable, false);
});
