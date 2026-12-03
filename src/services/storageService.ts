import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HistoryEntry, Track, UserPlaylist } from '../types/music';

const HISTORY_KEY = 'wavetune:history:v1';
const FAVOURITES_KEY = 'wavetune:favourites:v1';
const PLAYLISTS_KEY = 'wavetune:playlists:v1';
const CLIENT_ID_KEY = 'wavetune:client_id:v1';
const MAX_HISTORY_ITEMS = 40;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Non-fatal if device storage is temporarily unavailable.
  }
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  const items = await readJson<unknown>(HISTORY_KEY, []);
  return Array.isArray(items) ? (items as HistoryEntry[]) : [];
}

export async function recordHistoryTrack(track: Track): Promise<HistoryEntry[]> {
  const current = await loadHistory();
  const next: HistoryEntry[] = [
    { track, playedAt: new Date().toISOString() },
    ...current.filter((entry) => entry.track.id !== track.id),
  ].slice(0, MAX_HISTORY_ITEMS);
  await writeJson(HISTORY_KEY, next);
  return next;
}

export async function clearStoredHistory(): Promise<void> {
  await writeJson(HISTORY_KEY, []);
}

export async function loadFavourites(): Promise<Track[]> {
  const items = await readJson<unknown>(FAVOURITES_KEY, []);
  return Array.isArray(items) ? (items as Track[]) : [];
}

export async function saveFavourites(tracks: Track[]): Promise<void> {
  await writeJson(FAVOURITES_KEY, tracks);
}

export async function loadPlaylists(): Promise<UserPlaylist[]> {
  const items = await readJson<unknown>(PLAYLISTS_KEY, []);
  return Array.isArray(items) ? (items as UserPlaylist[]) : [];
}

export async function savePlaylists(playlists: UserPlaylist[]): Promise<void> {
  await writeJson(PLAYLISTS_KEY, playlists);
}

export async function getOrCreateClientId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const created = `wt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return 'wt_local_device';
  }
}
