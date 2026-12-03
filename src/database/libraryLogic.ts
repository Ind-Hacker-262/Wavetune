import type { Track, UserPlaylist } from '../types/music';
import { reorderList } from '../utils/format';

export function toggleFavouriteList(favourites: Track[], track: Track): Track[] {
  const exists = favourites.some((t) => t.id === track.id);
  if (exists) {
    return favourites.filter((t) => t.id !== track.id);
  }
  return [track, ...favourites];
}

export function createPlaylistItem(name: string, initialTrack?: Track): UserPlaylist {
  const trimmed = name.trim() || 'Untitled Playlist';
  const now = new Date().toISOString();
  const id = `pl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    name: trimmed,
    tracks: initialTrack ? [initialTrack] : [],
    createdAt: now,
    updatedAt: now,
  };
}

export function renamePlaylistInList(
  playlists: UserPlaylist[],
  playlistId: string,
  newName: string
): UserPlaylist[] {
  const trimmed = newName.trim();
  if (!trimmed) return playlists;
  const now = new Date().toISOString();
  return playlists.map((p) =>
    p.id === playlistId ? { ...p, name: trimmed, updatedAt: now } : p
  );
}

export function deletePlaylistFromList(
  playlists: UserPlaylist[],
  playlistId: string
): UserPlaylist[] {
  return playlists.filter((p) => p.id !== playlistId);
}

export function addTrackToPlaylistInList(
  playlists: UserPlaylist[],
  playlistId: string,
  track: Track
): UserPlaylist[] {
  const now = new Date().toISOString();
  return playlists.map((p) => {
    if (p.id !== playlistId) return p;
    if (p.tracks.some((t) => t.id === track.id)) return p;
    return { ...p, tracks: [...p.tracks, track], updatedAt: now };
  });
}

export function removeTrackFromPlaylistInList(
  playlists: UserPlaylist[],
  playlistId: string,
  trackId: string
): UserPlaylist[] {
  const now = new Date().toISOString();
  return playlists.map((p) =>
    p.id === playlistId
      ? { ...p, tracks: p.tracks.filter((t) => t.id !== trackId), updatedAt: now }
      : p
  );
}

export function reorderPlaylistTracksInList(
  playlists: UserPlaylist[],
  playlistId: string,
  fromIndex: number,
  toIndex: number
): UserPlaylist[] {
  const now = new Date().toISOString();
  return playlists.map((p) => {
    if (p.id !== playlistId) return p;
    const reordered = reorderList(p.tracks, fromIndex, toIndex);
    return reordered === p.tracks ? p : { ...p, tracks: reordered, updatedAt: now };
  });
}
