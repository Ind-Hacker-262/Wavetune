import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { GlobalYouTubeHost } from '@/components/GlobalYouTubeHost';
import { LibraryProvider } from '@/database/LibraryContext';
import { PreferencesProvider } from '@/database/PreferencesContext';
import { RoomProvider } from '@/database/RoomContext';
import { PlayerProvider } from '@/player/PlayerContext';
import { WaveTheme } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const WaveNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: WaveTheme.colors.accent,
    background: WaveTheme.colors.background,
    card: WaveTheme.colors.surface,
    text: WaveTheme.colors.text,
    border: WaveTheme.colors.border,
    notification: WaveTheme.colors.accent,
  },
};

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: WaveTheme.colors.background }}>
      <ThemeProvider value={WaveNavigationTheme}>
        <PreferencesProvider>
          <PlayerProvider>
            <RoomProvider>
              <LibraryProvider>
                <StatusBar style="light" />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: WaveTheme.colors.background },
                  }}
                >
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="discover-detail" />
                  <Stack.Screen name="playlist/[id]" />
                  <Stack.Screen name="rooms" />
                  <Stack.Screen name="settings" />
                  <Stack.Screen
                    name="player"
                    options={{
                      animation: 'slide_from_bottom',
                    }}
                  />
                </Stack>
                <GlobalYouTubeHost />
              </LibraryProvider>
            </RoomProvider>
          </PlayerProvider>
        </PreferencesProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
