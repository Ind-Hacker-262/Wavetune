import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { WaveTheme } from '@/theme/tokens';

const APP_EMBED_ORIGIN = 'https://com.wavetune.app';

type WebViewHandle = {
  injectJavaScript: (script: string) => void;
};

type NativeWebViewProps = {
  ref?: React.Ref<WebViewHandle>;
  source: { html: string; baseUrl: string };
  style?: ViewStyle;
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  allowsInlineMediaPlayback?: boolean;
  mediaPlaybackRequiresUserAction?: boolean;
  originWhitelist?: string[];
  onMessage?: (event: WebViewMessageEvent) => void;
};

// react-native-webview class typing conflicts with React 19 JSX inference in TS 6.
const NativeWebView = WebView as unknown as React.ComponentType<NativeWebViewProps>;

export type YouTubeEmbedCommand =
  | { type: 'play'; seq: number }
  | { type: 'pause'; seq: number }
  | { type: 'seek'; seconds: number; seq: number }
  | { type: 'volume'; value: number; seq: number };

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

function buildEmbedHtml(videoId: string): string {
  const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
  const embedSrc = `https://www.youtube-nocookie.com/embed/${safeId}?enablejsapi=1&playsinline=1&rel=0&modestbranding=1&controls=1&origin=${encodeURIComponent(APP_EMBED_ORIGIN)}`;
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <style>
    html, body, iframe { margin: 0; padding: 0; width: 100%; height: 100%; border: 0; background: #07070A; overflow: hidden; }
  </style>
</head>
<body>
  <iframe
    id="yt-iframe"
    src="${embedSrc}"
    referrerpolicy="strict-origin-when-cross-origin"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
    allowfullscreen
  ></iframe>
  <script src="https://www.youtube.com/iframe_api"></script>
  <script>
    window.ytPlayer = null;
    var timer = null;
    function post(obj) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(obj));
      }
    }
    function startPoll() {
      if (timer) clearInterval(timer);
      timer = setInterval(function() {
        var p = window.ytPlayer;
        if (!p || !p.getCurrentTime) return;
        var st = p.getPlayerState ? p.getPlayerState() : -1;
        post({
          type: 'status',
          playing: st === 1,
          buffering: st === 3,
          currentTime: p.getCurrentTime() || 0,
          duration: p.getDuration ? (p.getDuration() || 0) : 0
        });
      }, 500);
    }
    function onYouTubeIframeAPIReady() {
      window.ytPlayer = new YT.Player('yt-iframe', {
        events: {
          onReady: function(e) {
            startPoll();
            if (e.target && e.target.playVideo) e.target.playVideo();
          },
          onStateChange: function(e) {
            if (e.data === 0) post({ type: 'ended' });
            post({
              type: 'status',
              playing: e.data === 1,
              buffering: e.data === 3,
              currentTime: e.target && e.target.getCurrentTime ? e.target.getCurrentTime() : 0,
              duration: e.target && e.target.getDuration ? e.target.getDuration() : 0
            });
          },
          onError: function(e) { post({ type: 'error', code: e.data }); }
        }
      });
    }
  </script>
</body>
</html>`;
}

export function YouTubeEmbedView({
  videoId,
  command,
  onStatus,
  onEnded,
  onError,
}: YouTubeEmbedViewProps) {
  const webViewRef = useRef<WebViewHandle | null>(null);
  const html = useMemo(() => buildEmbedHtml(videoId), [videoId]);

  useEffect(() => {
    if (!command || !webViewRef.current) return;
    let js = '';
    if (command.type === 'play') {
      js = 'if (window.ytPlayer && ytPlayer.playVideo) ytPlayer.playVideo(); true;';
    } else if (command.type === 'pause') {
      js = 'if (window.ytPlayer && ytPlayer.pauseVideo) ytPlayer.pauseVideo(); true;';
    } else if (command.type === 'seek') {
      js = `if (window.ytPlayer && ytPlayer.seekTo) ytPlayer.seekTo(${command.seconds}, true); true;`;
    } else if (command.type === 'volume') {
      const pct = Math.round(Math.max(0, Math.min(1, command.value)) * 100);
      js =
        pct === 0
          ? 'if (window.ytPlayer && ytPlayer.mute) ytPlayer.mute(); true;'
          : `if (window.ytPlayer) { if (ytPlayer.unMute) ytPlayer.unMute(); if (ytPlayer.setVolume) ytPlayer.setVolume(${pct}); } true;`;
    }
    if (js) webViewRef.current.injectJavaScript(js);
  }, [command]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        playing?: boolean;
        buffering?: boolean;
        currentTime?: number;
        duration?: number;
        code?: number;
      };
      if (payload.type === 'status') {
        onStatus({
          playing: Boolean(payload.playing),
          buffering: Boolean(payload.buffering),
          currentTime: payload.currentTime ?? 0,
          duration: payload.duration ?? 0,
        });
      } else if (payload.type === 'ended') {
        onEnded();
      } else if (payload.type === 'error') {
        onError(
          payload.code === 101 || payload.code === 150 || payload.code === 152 || payload.code === 153
            ? 'YouTube blocked embedded playback for this video. Try another upload or open in YouTube Music.'
            : 'Unable to play embedded YouTube track.'
        );
      }
    } catch {
      // Ignore malformed messages from embedded page.
    }
  };

  return (
    <View style={styles.container}>
      <NativeWebView
        ref={webViewRef}
        source={{ html, baseUrl: APP_EMBED_ORIGIN }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        originWhitelist={['*']}
        onMessage={handleMessage}
      />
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
  webview: {
    flex: 1,
    backgroundColor: WaveTheme.colors.surface,
  },
});
