import { useEffect, useId, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { WaveTheme } from '@/theme/tokens';
import type { YouTubeEmbedCommand } from './YouTubeEmbedView';

type YTPlayerInstance = {
  playVideo?: () => void;
  pauseVideo?: () => void;
  seekTo?: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume?: (volume: number) => void;
  mute?: () => void;
  unMute?: () => void;
  getPlayerState?: () => number;
  getCurrentTime?: () => number;
  getDuration?: () => number;
  destroy?: () => void;
};

type YTWindow = Window & {
  YT?: {
    Player: new (
      el: string | HTMLElement,
      opts: {
        videoId: string;
        host?: string;
        width?: string | number;
        height?: string | number;
        playerVars?: Record<string, string | number>;
        events?: {
          onReady?: (e: { target: YTPlayerInstance }) => void;
          onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
          onError?: (e: { data: number }) => void;
        };
      }
    ) => YTPlayerInstance;
  };
  onYouTubeIframeAPIReady?: () => void;
};

type YouTubeEmbedViewProps = {
  videoId: string;
  command: YouTubeEmbedCommand | null;
  onStatus: (status: {
    playing: boolean;
    buffering: boolean;
    currentTime: number;
    duration: number;
  }) => void;
  onEnded: () => void;
  onError: (message: string) => void;
};

let apiLoadPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  const win = window as YTWindow;
  if (win.YT?.Player) return Promise.resolve();
  if (apiLoadPromise) return apiLoadPromise;

  apiLoadPromise = new Promise<void>((resolve) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });
  return apiLoadPromise;
}

export function YouTubeEmbedView({
  videoId,
  command,
  onStatus,
  onEnded,
  onError,
}: YouTubeEmbedViewProps) {
  const rawId = useId();
  const containerId = `yt-web-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const callbacksRef = useRef({ onStatus, onEnded, onError });

  useEffect(() => {
    callbacksRef.current = { onStatus, onEnded, onError };
  }, [onEnded, onError, onStatus]);

  useEffect(() => {
    let active = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    void loadYouTubeIframeApi().then(() => {
      if (!active) return;
      const win = window as YTWindow;
      if (!win.YT?.Player) return;

      playerRef.current = new win.YT.Player(containerId, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: {
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          controls: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            e.target.playVideo?.();
            pollTimer = setInterval(() => {
              const p = playerRef.current;
              if (!p?.getCurrentTime) return;
              const st = p.getPlayerState ? p.getPlayerState() : -1;
              callbacksRef.current.onStatus({
                playing: st === 1,
                buffering: st === 3,
                currentTime: p.getCurrentTime() || 0,
                duration: p.getDuration ? p.getDuration() || 0 : 0,
              });
            }, 500);
          },
          onStateChange: (e) => {
            if (e.data === 0) callbacksRef.current.onEnded();
            callbacksRef.current.onStatus({
              playing: e.data === 1,
              buffering: e.data === 3,
              currentTime: e.target.getCurrentTime ? e.target.getCurrentTime() || 0 : 0,
              duration: e.target.getDuration ? e.target.getDuration() || 0 : 0,
            });
          },
          onError: (e) => {
            callbacksRef.current.onError(
              e.data === 101 || e.data === 150 || e.data === 152 || e.data === 153
                ? 'YouTube blocked embedded playback for this video.'
                : 'Unable to play embedded YouTube track.'
            );
          },
        },
      });
    });

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
      playerRef.current?.destroy?.();
      playerRef.current = null;
    };
  }, [containerId, videoId]);

  useEffect(() => {
    const p = playerRef.current;
    if (!command || !p) return;
    if (command.type === 'play') p.playVideo?.();
    else if (command.type === 'pause') p.pauseVideo?.();
    else if (command.type === 'seek') p.seekTo?.(command.seconds, true);
    else if (command.type === 'volume') {
      const pct = Math.round(Math.max(0, Math.min(1, command.value)) * 100);
      if (pct === 0) p.mute?.();
      else {
        p.unMute?.();
        p.setVolume?.(pct);
      }
    }
  }, [command]);

  return (
    <View style={styles.container}>
      <div id={containerId} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    minHeight: 200,
    borderRadius: WaveTheme.radius.lg,
    overflow: 'hidden',
    backgroundColor: WaveTheme.colors.surface,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
  },
});
