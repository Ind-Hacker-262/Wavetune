import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { usePlayer } from '../player/PlayerContext';
import {
  clearStoredHistory,
  getOrCreateClientId,
  loadFavourites,
  loadHistory,
  loadPlaylists,
  saveFavourites,
  savePlaylists,
} from '../services/storageService';
import {
  isSupabaseConfigured,
  pullLibraryFromSupabase,
  pushLibraryToSupabase,
  type CloudSyncResult,
} from '../services/supabaseService';
import type { HistoryEntry, Track, UserPlaylist } from '../types/music';
import {
  addTrackToPlaylistInList,
  createPlaylistItem,
  deletePlaylistFromList,
  removeTrackFromPlaylistInList,
  renamePlaylistInList,
  reorderPlaylistTracksInList,
  toggleFavouriteList,
} from './libraryLogic';

export type LibraryContextValue = {
  favourites: Track[];
  playlists: UserPlaylist[];
  history: HistoryEntry[];
  cloudEnabled: boolean;
  syncing: boolean;
  isFavourite: (trackId: string) => boolean;
  toggleFavourite: (track: Track) => void;
  createPlaylist: (name: string, initialTrack?: Track) => UserPlaylist;
  renamePlaylist: (playlistId: string, newName: string) => void;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  reorderPlaylistTracks: (playlistId: string, fromIndex: number, toIndex: number) => void;
  clearHistory: () => Promise<void>;
  syncWithCloud: () => Promise<CloudSyncResult>;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { registerOnTrackPlay } = usePlayer();
  const [favourites, setFavourites] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [syncing, setSyncing] = useState(false);

  const cloudEnabled = isSupabaseConfigured();

  useEffect(() => {
    let active = true;
    void Promise.all([loadFavourites(), loadPlaylists(), loadHistory()]).then(
      async ([favs, pls, hist]) => {
        if (!active) return;
        setFavourites(favs);
        setPlaylists(pls);
        setHistory(hist);

        if (cloudEnabled && favs.length === 0 && pls.length === 0) {
          const clientId = await getOrCreateClientId();
          const remote = await pullLibraryFromSupabase(clientId);
          if (active && remote) {
            if (remote.favourites.length > 0) {
              setFavourites(remote.favourites);
              void saveFavourites(remote.favourites);
            }
            if (remote.playlists.length > 0) {
              setPlaylists(remote.playlists);
              void savePlaylists(remote.playlists);
            }
          }
        }
      }
    );
    return () => {
      active = false;
    };
  }, [cloudEnabled]);

  useEffect(() => {
    if (!registerOnTrackPlay) return;
    return registerOnTrackPlay((track) => {
      setHistory((prev) => [
        { track, playedAt: new Date().toISOString() },
        ...prev.filter((entry) => entry.track.id !== track.id),
      ]);
    });
  }, [registerOnTrackPlay]);

  const isFavourite = useCallback(
    (trackId: string) => favourites.some((t) => t.id === trackId),
    [favourites]
  );

  const toggleFavourite = useCallback((track: Track) => {
    setFavourites((prev) => {
      const next = toggleFavouriteList(prev, track);
      void saveFavourites(next);
      return next;
    });
  }, []);

  const createPlaylist = useCallback((name: string, initialTrack?: Track) => {
    const created = createPlaylistItem(name, initialTrack);
    setPlaylists((prev) => {
      const next = [created, ...prev];
      void savePlaylists(next);
      return next;
    });
    return created;
  }, []);

  const renamePlaylist = useCallback((playlistId: string, newName: string) => {
    setPlaylists((prev) => {
      const next = renamePlaylistInList(prev, playlistId, newName);
      void savePlaylists(next);
      return next;
    });
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => {
      const next = deletePlaylistFromList(prev, playlistId);
      void savePlaylists(next);
      return next;
    });
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    setPlaylists((prev) => {
      const next = addTrackToPlaylistInList(prev, playlistId, track);
      void savePlaylists(next);
      return next;
    });
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) => {
      const next = removeTrackFromPlaylistInList(prev, playlistId, trackId);
      void savePlaylists(next);
      return next;
    });
  }, []);

  const reorderPlaylistTracks = useCallback(
    (playlistId: string, fromIndex: number, toIndex: number) => {
      setPlaylists((prev) => {
        const next = reorderPlaylistTracksInList(prev, playlistId, fromIndex, toIndex);
        void savePlaylists(next);
        return next;
      });
    },
    []
  );

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await clearStoredHistory();
  }, []);

  const syncWithCloud = useCallback(async (): Promise<CloudSyncResult> => {
    setSyncing(true);
    try {
      const clientId = await getOrCreateClientId();
      return await pushLibraryToSupabase(clientId, favourites, playlists);
    } finally {
      setSyncing(false);
    }
  }, [favourites, playlists]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      favourites,
      playlists,
      history,
      cloudEnabled,
      syncing,
      isFavourite,
      toggleFavourite,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      reorderPlaylistTracks,
      clearHistory,
      syncWithCloud,
    }),
    [
      addTrackToPlaylist,
      clearHistory,
      cloudEnabled,
      createPlaylist,
      deletePlaylist,
      favourites,
      history,
      isFavourite,
      playlists,
      removeTrackFromPlaylist,
      renamePlaylist,
      reorderPlaylistTracks,
      syncWithCloud,
      syncing,
      toggleFavourite,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used inside LibraryProvider.');
  }
  return ctx;
}
