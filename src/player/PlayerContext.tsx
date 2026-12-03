import {
  createAudioPlaylist,
  setAudioModeAsync,
  type AudioMetadata,
  type AudioPlaylist,
  type AudioPlaylistLoopMode,
  type AudioPlaylistStatus,
} from 'expo-audio';
import { router } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import type { YouTubeEmbedCommand } from '../components/YouTubeEmbedView';
import { usePreferences } from '../database/PreferencesContext';
import { getMusicProvider, ProviderError } from '../providers';
import { recordHistoryTrack } from '../services/storageService';
import type { RepeatMode, Track } from '../types/music';
import {
  clampSeekTime,
  createQueueForPlayback,
  cycleRepeatMode as nextRepeatMode,
  enqueueTrackInState,
  getNextTrackIndex,
  getPreviousTrackIndex,
  INITIAL_QUEUE_STATE,
  removeTrackFromQueueState,
  toggleShuffleState,
  type QueueState,
} from './queueLogic';

export type PlayerContextValue = {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  isLoaded: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  error: string | null;
  ytCommand: YouTubeEmbedCommand | null;
  sleepTimerMinutes: number | null;
  playTrack: (track: Track, queueTracks?: Track[]) => Promise<void>;
  enqueueTrack: (track: Track, placement?: 'next' | 'end' | 'mix10') => void;
  removeFromQueue: (index: number) => void;
  setSleepTimer: (minutes: number | null) => void;
  stopPlayback: () => void;
  skipToIndex: (index: number) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  seekTo: (seconds: number) => Promise<void>;
  setVolume: (value: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  clearError: () => void;
  retryCurrentTrack: () => Promise<void>;
  reportYouTubeStatus: (status: {
    playing: boolean;
    buffering: boolean;
    currentTime: number;
    duration: number;
  }) => void;
  reportYouTubeError: (message: string) => void;
  handleYouTubeEnded: () => void;
  registerOnTrackPlay?: (listener: (track: Track) => void) => () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

function toLoopMode(repeatMode: RepeatMode): AudioPlaylistLoopMode {
  if (repeatMode === 'one') return 'single';
  if (repeatMode === 'all') return 'all';
  return 'none';
}

function toAudioMetadata(track: Track): AudioMetadata {
  return {
    title: track.title,
    artist: track.artist,
    albumTitle: track.albumTitle ?? 'WaveTune · Audius',
    artworkUrl: track.artwork?.large ?? track.artwork?.medium ?? track.artwork?.small,
  };
}

const LOCK_SCREEN_OPTIONS = {
  showNextTrack: true,
  showPreviousTrack: true,
  showSeekForward: true,
  showSeekBackward: true,
  seekForwardIntervalSeconds: 15,
  seekBackwardIntervalSeconds: 15,
};

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { preferences } = usePreferences();
  const [queueState, setQueueState] = useState<QueueState>(INITIAL_QUEUE_STATE);
  const [status, setStatus] = useState<AudioPlaylistStatus | null>(null);
  const [ytStatus, setYtStatus] = useState({
    playing: false,
    buffering: false,
    currentTime: 0,
    duration: 0,
  });
  const [ytCommand, setYtCommand] = useState<YouTubeEmbedCommand | null>(null);
  const [intendedPlaying, setIntendedPlaying] = useState<boolean>(false);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [volume, setVolumeState] = useState<number>(preferences.defaultVolume);
  const [error, setError] = useState<string | null>(null);

  const playlistRef = useRef<AudioPlaylist | null>(null);
  const queueRef = useRef<QueueState>(INITIAL_QUEUE_STATE);
  const intendedPlayingRef = useRef<boolean>(false);
  const hasPlayedAudioRef = useRef<boolean>(false);
  const lastUserToggleAtRef = useRef<number>(0);
  const consecutivePausedTicksRef = useRef<number>(0);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeRef = useRef<number>(preferences.defaultVolume);
  const skipIntervalRef = useRef<number>(preferences.skipIntervalSeconds);
  const cmdSeqRef = useRef<number>(0);
  const trackPlayListenersRef = useRef<Set<(track: Track) => void>>(new Set());
  const audioModeConfiguredRef = useRef<boolean>(false);

  useEffect(() => {
    skipIntervalRef.current = preferences.skipIntervalSeconds;
  }, [preferences.skipIntervalSeconds]);

  const sendYouTubeCommand = useCallback(
    (
      cmd:
        | { type: 'play' }
        | { type: 'pause' }
        | { type: 'seek'; seconds: number }
        | { type: 'volume'; value: number }
    ) => {
      cmdSeqRef.current += 1;
      setYtCommand({ ...cmd, seq: cmdSeqRef.current } as YouTubeEmbedCommand);
    },
    []
  );

  const ensureAudioMode = useCallback(async () => {
    if (audioModeConfiguredRef.current) return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
        allowsRecording: false,
        shouldRouteThroughEarpiece: false,
      });
      audioModeConfiguredRef.current = true;
    } catch {
      // Some web environments do not support native audio mode configuration.
    }
  }, []);

  const disposePlaylist = useCallback(() => {
    const existing = playlistRef.current;
    if (!existing) return;
    try {
      existing.clearLockScreenControls();
      existing.destroy();
    } catch {
      // Ignore cleanup failures on already-released shared objects.
    }
    playlistRef.current = null;
  }, []);

  useEffect(() => {
    void ensureAudioMode();
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
      disposePlaylist();
    };
  }, [disposePlaylist, ensureAudioMode]);

  const notifyTrackPlay = useCallback((track: Track) => {
    void recordHistoryTrack(track);
    for (const listener of trackPlayListenersRef.current) {
      listener(track);
    }
  }, []);

  const mountAudioPlaylist = useCallback(
    (state: QueueState, autoPlay: boolean) => {
      disposePlaylist();
      const audioTracks = state.queue.filter((t) => t.provider !== 'youtube');
      const activeTrack = state.queue[state.currentIndex];
      if (!activeTrack || activeTrack.provider === 'youtube' || audioTracks.length === 0) {
        return;
      }

      const activeAudioIndex = Math.max(
        0,
        audioTracks.findIndex((t) => t.id === activeTrack.id)
      );
      const sources = audioTracks.map((t) => ({
        uri: getMusicProvider(t.provider).getStreamUrl(t),
        name: `${t.title} — ${t.artist}`,
      }));

      const playlist = createAudioPlaylist({
        sources,
        updateInterval: 250,
        loop: toLoopMode(state.repeatMode),
      });
      playlist.volume = volumeRef.current;
      playlistRef.current = playlist;

      playlist.setActiveForLockScreen(true, toAudioMetadata(activeTrack), {
        ...LOCK_SCREEN_OPTIONS,
        seekForwardIntervalSeconds: skipIntervalRef.current,
        seekBackwardIntervalSeconds: skipIntervalRef.current,
      });

      playlist.addListener('playlistStatusUpdate', (nextStatus) => {
        setStatus(nextStatus);
        const withinGrace = Date.now() - lastUserToggleAtRef.current < 1200;

        if (nextStatus.didJustFinish && queueRef.current.repeatMode === 'off') {
          consecutivePausedTicksRef.current = 0;
          intendedPlayingRef.current = false;
          setIntendedPlaying(false);
          return;
        }

        if (nextStatus.playing) {
          hasPlayedAudioRef.current = true;
          consecutivePausedTicksRef.current = 0;
          if (!withinGrace && !intendedPlayingRef.current) {
            intendedPlayingRef.current = true;
            setIntendedPlaying(true);
          }
          return;
        }

        if (
          hasPlayedAudioRef.current &&
          !nextStatus.isBuffering &&
          nextStatus.isLoaded &&
          !withinGrace &&
          intendedPlayingRef.current
        ) {
          consecutivePausedTicksRef.current += 1;
          if (consecutivePausedTicksRef.current >= 3) {
            intendedPlayingRef.current = false;
            setIntendedPlaying(false);
          }
        }
      });

      playlist.addListener('trackChanged', ({ currentIndex }) => {
        const nextAudioTrack = audioTracks[currentIndex];
        if (!nextAudioTrack) return;
        const fullIdx = queueRef.current.queue.findIndex((t) => t.id === nextAudioTrack.id);
        if (fullIdx >= 0) {
          const updated: QueueState = { ...queueRef.current, currentIndex: fullIdx };
          queueRef.current = updated;
          setQueueState(updated);
          playlist.updateLockScreenMetadata(toAudioMetadata(nextAudioTrack));
          notifyTrackPlay(nextAudioTrack);
        }
      });

      if (activeAudioIndex > 0) {
        playlist.skipTo(activeAudioIndex);
      }
      setStatus(playlist.currentStatus);
      if (autoPlay) {
        playlist.play();
      }
    },
    [disposePlaylist, notifyTrackPlay]
  );

  const activateTrackAtIndex = useCallback(
    (state: QueueState, autoPlay: boolean) => {
      const active = state.queue[state.currentIndex];
      if (!active) return;

      hasPlayedAudioRef.current = false;
      consecutivePausedTicksRef.current = 0;
      lastUserToggleAtRef.current = Date.now();
      intendedPlayingRef.current = autoPlay;
      setIntendedPlaying(autoPlay);

      if (active.provider === 'youtube') {
        disposePlaylist();
        setStatus(null);
        setYtStatus({
          playing: autoPlay,
          buffering: autoPlay,
          currentTime: 0,
          duration: active.durationSeconds,
        });
        router.push('/player');
      } else {
        mountAudioPlaylist(state, autoPlay);
      }
      notifyTrackPlay(active);
    },
    [disposePlaylist, mountAudioPlaylist, notifyTrackPlay]
  );

  const playTrack = useCallback(
    async (track: Track, queueTracks?: Track[]) => {
      setError(null);
      if (!track.isPlayable) {
        setError(track.unplayableReason ?? 'This track cannot be streamed.');
        return;
      }

      if (track.provider !== 'youtube' && !audioModeConfiguredRef.current) {
        await ensureAudioMode();
      }

      try {
        getMusicProvider(track.provider).getStreamUrl(track);
        const sourceList = queueTracks && queueTracks.length > 0 ? queueTracks : [track];
        const nextState = createQueueForPlayback(
          sourceList,
          track.id,
          queueRef.current.shuffle,
          queueRef.current.repeatMode
        );

        if (nextState.queue.length === 0 || nextState.currentIndex < 0) {
          setError('No playable tracks found in this selection.');
          return;
        }

        queueRef.current = nextState;
        setQueueState(nextState);
        activateTrackAtIndex(nextState, true);
      } catch (err) {
        const message =
          err instanceof ProviderError
            ? err.message
            : 'Unable to start audio playback for this track.';
        setError(message);
      }
    },
    [activateTrackAtIndex, ensureAudioMode]
  );

  const skipToIndex = useCallback(
    (index: number) => {
      const current = queueRef.current;
      if (index < 0 || index >= current.queue.length) return;
      setError(null);
      const updated = { ...current, currentIndex: index };
      queueRef.current = updated;
      setQueueState(updated);
      activateTrackAtIndex(updated, true);
    },
    [activateTrackAtIndex]
  );

  const enqueueTrack = useCallback(
    (track: Track, placement?: 'next' | 'end' | 'mix10') => {
      if (!track.isPlayable) {
        setError(track.unplayableReason ?? 'This track cannot be queued.');
        return;
      }
      const mode = placement ?? preferences.queuePlacement;
      const current = queueRef.current;
      if (current.queue.length === 0 || current.currentIndex < 0) {
        void playTrack(track);
        return;
      }
      const updated = enqueueTrackInState(current, track, mode);
      queueRef.current = updated;
      setQueueState(updated);

      const active = updated.queue[updated.currentIndex];
      const playlist = playlistRef.current;
      if (playlist && active && active.provider !== 'youtube' && track.provider !== 'youtube') {
        const resumePos = playlist.currentTime;
        const wasPlaying = intendedPlayingRef.current;
        mountAudioPlaylist(updated, wasPlaying);
        if (resumePos > 0 && playlistRef.current) {
          void playlistRef.current.seekTo(resumePos);
        }
      }
    },
    [mountAudioPlaylist, playTrack, preferences.queuePlacement]
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      const current = queueRef.current;
      const updated = removeTrackFromQueueState(current, index);
      if (updated === current) return;
      queueRef.current = updated;
      setQueueState(updated);

      const active = updated.queue[updated.currentIndex];
      const playlist = playlistRef.current;
      if (playlist && active && active.provider !== 'youtube') {
        const resumePos = playlist.currentTime;
        const wasPlaying = intendedPlayingRef.current;
        mountAudioPlaylist(updated, wasPlaying);
        if (resumePos > 0 && playlistRef.current) {
          void playlistRef.current.seekTo(resumePos);
        }
      }
    },
    [mountAudioPlaylist]
  );

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      if (sleepTimerRef.current) {
        clearTimeout(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
      setSleepTimerMinutes(minutes);
      if (minutes && minutes > 0) {
        sleepTimerRef.current = setTimeout(() => {
          setSleepTimerMinutes(null);
          sleepTimerRef.current = null;
          if (!intendedPlayingRef.current) return;
          const active = queueRef.current.queue[queueRef.current.currentIndex];
          intendedPlayingRef.current = false;
          setIntendedPlaying(false);
          if (active?.provider === 'youtube') {
            sendYouTubeCommand({ type: 'pause' });
            setYtStatus((prev) => ({ ...prev, playing: false }));
          } else {
            playlistRef.current?.pause();
          }
        }, minutes * 60_000);
      }
    },
    [sendYouTubeCommand]
  );

  const stopPlayback = useCallback(() => {
    if (sleepTimerRef.current) {
      clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
      setSleepTimerMinutes(null);
    }
    disposePlaylist();
    hasPlayedAudioRef.current = false;
    consecutivePausedTicksRef.current = 0;
    intendedPlayingRef.current = false;
    setIntendedPlaying(false);
    setStatus(null);
    setError(null);
    queueRef.current = INITIAL_QUEUE_STATE;
    setQueueState(INITIAL_QUEUE_STATE);
  }, [disposePlaylist]);

  const togglePlayPause = useCallback(() => {
    const active = queueRef.current.queue[queueRef.current.currentIndex];
    if (!active) return;
    setError(null);

    const nextPlaying = !intendedPlayingRef.current;
    lastUserToggleAtRef.current = Date.now();
    consecutivePausedTicksRef.current = 0;
    intendedPlayingRef.current = nextPlaying;
    setIntendedPlaying(nextPlaying);

    if (active.provider === 'youtube') {
      sendYouTubeCommand({ type: nextPlaying ? 'play' : 'pause' });
      setYtStatus((prev) => ({ ...prev, playing: nextPlaying }));
      return;
    }

    const playlist = playlistRef.current;
    if (!playlist) return;
    if (nextPlaying) {
      playlist.play();
    } else {
      hasPlayedAudioRef.current = false;
      playlist.pause();
    }
    setStatus((prev) =>
      prev ? { ...prev, playing: nextPlaying, isBuffering: nextPlaying && !prev.isLoaded } : playlist.currentStatus
    );
  }, [sendYouTubeCommand]);

  const nextTrack = useCallback(() => {
    const current = queueRef.current;
    const active = current.queue[current.currentIndex];
    if (!active) return;
    setError(null);

    if (active.provider === 'youtube') {
      const nextIdx = getNextTrackIndex(current);
      if (nextIdx === null) {
        sendYouTubeCommand({ type: 'seek', seconds: 0 });
        sendYouTubeCommand({ type: 'pause' });
        return;
      }
      if (nextIdx === current.currentIndex) {
        sendYouTubeCommand({ type: 'seek', seconds: 0 });
        sendYouTubeCommand({ type: 'play' });
        return;
      }
      skipToIndex(nextIdx);
      return;
    }

    const nextIdx = getNextTrackIndex(current);
    if (nextIdx !== null && current.queue[nextIdx]?.provider === 'youtube') {
      skipToIndex(nextIdx);
      return;
    }

    const playlist = playlistRef.current;
    if (!playlist) return;
    if (current.repeatMode === 'one') {
      void playlist.seekTo(0);
      playlist.play();
      return;
    }
    if (current.currentIndex >= current.queue.length - 1 && current.repeatMode === 'off') {
      void playlist.seekTo(0);
      playlist.pause();
      return;
    }
    playlist.next();
    if (!playlist.playing) playlist.play();
  }, [sendYouTubeCommand, skipToIndex]);

  const previousTrack = useCallback(() => {
    const current = queueRef.current;
    const active = current.queue[current.currentIndex];
    if (!active) return;
    setError(null);

    if (active.provider === 'youtube') {
      const prevIdx = getPreviousTrackIndex(current, ytStatus.currentTime);
      if (prevIdx === null || prevIdx === current.currentIndex) {
        sendYouTubeCommand({ type: 'seek', seconds: 0 });
        return;
      }
      skipToIndex(prevIdx);
      return;
    }

    const playlist = playlistRef.current;
    if (!playlist) return;
    if (playlist.currentTime > 3) {
      void playlist.seekTo(0);
      return;
    }
    const prevIdx = getPreviousTrackIndex(current, playlist.currentTime);
    if (prevIdx !== null && current.queue[prevIdx]?.provider === 'youtube') {
      skipToIndex(prevIdx);
      return;
    }
    playlist.previous();
    if (!playlist.playing) playlist.play();
  }, [sendYouTubeCommand, skipToIndex, ytStatus.currentTime]);

  const seekTo = useCallback(
    async (seconds: number) => {
      const active = queueRef.current.queue[queueRef.current.currentIndex];
      if (!active) return;
      if (active.provider === 'youtube') {
        const maxDur = ytStatus.duration > 0 ? ytStatus.duration : active.durationSeconds;
        sendYouTubeCommand({ type: 'seek', seconds: clampSeekTime(seconds, maxDur) });
        return;
      }
      const playlist = playlistRef.current;
      if (!playlist) return;
      const targetDuration = playlist.duration > 0 ? playlist.duration : active.durationSeconds;
      await playlist.seekTo(clampSeekTime(seconds, targetDuration));
      setStatus(playlist.currentStatus);
    },
    [sendYouTubeCommand, ytStatus.duration]
  );

  const setVolume = useCallback(
    (value: number) => {
      const clamped = Math.max(0, Math.min(1, value));
      volumeRef.current = clamped;
      setVolumeState(clamped);
      if (playlistRef.current) {
        playlistRef.current.volume = clamped;
      }
      const active = queueRef.current.queue[queueRef.current.currentIndex];
      if (active?.provider === 'youtube') {
        sendYouTubeCommand({ type: 'volume', value: clamped });
      }
    },
    [sendYouTubeCommand]
  );

  const toggleShuffle = useCallback(() => {
    const current = queueRef.current;
    const next = toggleShuffleState(current);
    queueRef.current = next;
    setQueueState(next);

    const active = next.queue[next.currentIndex];
    const playlist = playlistRef.current;
    if (!active || active.provider === 'youtube' || !playlist || next.queue.length <= 1) return;

    const resumePosition = playlist.currentTime;
    const wasPlaying = playlist.playing;
    mountAudioPlaylist(next, wasPlaying);
    if (resumePosition > 0 && playlistRef.current) {
      void playlistRef.current.seekTo(resumePosition);
    }
  }, [mountAudioPlaylist]);

  const cycleRepeatMode = useCallback(() => {
    const current = queueRef.current;
    const repeatMode = nextRepeatMode(current.repeatMode);
    const updated = { ...current, repeatMode };
    queueRef.current = updated;
    setQueueState(updated);
    if (playlistRef.current) {
      playlistRef.current.loop = toLoopMode(repeatMode);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const retryCurrentTrack = useCallback(async () => {
    const current = queueRef.current;
    const active = current.queue[current.currentIndex];
    if (!active) return;
    await playTrack(active, current.originalQueue);
  }, [playTrack]);

  const reportYouTubeStatus = useCallback(
    (next: { playing: boolean; buffering: boolean; currentTime: number; duration: number }) => {
      setYtStatus(next);
      const withinGrace = Date.now() - lastUserToggleAtRef.current < 1200;
      if (next.playing) {
        hasPlayedAudioRef.current = true;
        consecutivePausedTicksRef.current = 0;
        if (!withinGrace && !intendedPlayingRef.current) {
          intendedPlayingRef.current = true;
          setIntendedPlaying(true);
        }
      } else if (
        hasPlayedAudioRef.current &&
        !next.buffering &&
        !withinGrace &&
        intendedPlayingRef.current
      ) {
        consecutivePausedTicksRef.current += 1;
        if (consecutivePausedTicksRef.current >= 3) {
          intendedPlayingRef.current = false;
          setIntendedPlaying(false);
        }
      }
    },
    []
  );

  const reportYouTubeError = useCallback((message: string) => {
    setError(message);
  }, []);

  const handleYouTubeEnded = useCallback(() => {
    nextTrack();
  }, [nextTrack]);

  const registerOnTrackPlay = useCallback((listener: (track: Track) => void) => {
    trackPlayListenersRef.current.add(listener);
    return () => {
      trackPlayListenersRef.current.delete(listener);
    };
  }, []);

  const currentTrack =
    queueState.currentIndex >= 0 && queueState.currentIndex < queueState.queue.length
      ? queueState.queue[queueState.currentIndex]
      : null;

  const isYouTube = currentTrack?.provider === 'youtube';
  const rawPlaying = isYouTube ? ytStatus.playing : (status?.playing ?? false);
  const rawBuffering = isYouTube ? ytStatus.buffering : (status?.isBuffering ?? false);
  const isLoaded = isYouTube ? true : (status?.isLoaded ?? false);
  const currentTime = isYouTube ? ytStatus.currentTime : (status?.currentTime ?? 0);
  const duration = isYouTube
    ? (ytStatus.duration > 0 ? ytStatus.duration : (currentTrack?.durationSeconds ?? 0))
    : (status && status.duration > 0 ? status.duration : (currentTrack?.durationSeconds ?? 0));

  // Button reflects user play/pause intent immediately and resists mid-stream buffer blips.
  const stableIsPlaying = intendedPlaying;
  const initialBuffering = rawBuffering && !rawPlaying && !isLoaded && currentTime === 0;

  const value = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      queue: queueState.queue,
      currentIndex: queueState.currentIndex,
      isPlaying: stableIsPlaying,
      isBuffering: initialBuffering,
      isLoaded,
      currentTime,
      duration,
      volume,
      shuffle: queueState.shuffle,
      repeatMode: queueState.repeatMode,
      error,
      ytCommand,
      sleepTimerMinutes,
      playTrack,
      enqueueTrack,
      removeFromQueue,
      setSleepTimer,
      stopPlayback,
      skipToIndex,
      togglePlayPause,
      nextTrack,
      previousTrack,
      seekTo,
      setVolume,
      toggleShuffle,
      cycleRepeatMode,
      clearError,
      retryCurrentTrack,
      reportYouTubeStatus,
      reportYouTubeError,
      handleYouTubeEnded,
      registerOnTrackPlay,
    }),
    [
      clearError,
      currentTime,
      currentTrack,
      cycleRepeatMode,
      duration,
      enqueueTrack,
      error,
      handleYouTubeEnded,
      initialBuffering,
      isLoaded,
      nextTrack,
      playTrack,
      previousTrack,
      queueState.currentIndex,
      queueState.queue,
      queueState.repeatMode,
      queueState.shuffle,
      registerOnTrackPlay,
      removeFromQueue,
      reportYouTubeError,
      reportYouTubeStatus,
      retryCurrentTrack,
      seekTo,
      setSleepTimer,
      setVolume,
      skipToIndex,
      sleepTimerMinutes,
      stableIsPlaying,
      stopPlayback,
      togglePlayPause,
      toggleShuffle,
      volume,
      ytCommand,
    ]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used inside PlayerProvider.');
  }
  return ctx;
}
