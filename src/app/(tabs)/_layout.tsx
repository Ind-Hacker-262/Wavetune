import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { MiniPlayer, TAB_BAR_HEIGHT } from '@/components/MiniPlayer';
import { WaveTheme } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: WaveTheme.colors.background }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: WaveTheme.colors.accentBright,
          tabBarInactiveTintColor: WaveTheme.colors.textMuted,
          tabBarStyle: {
            backgroundColor: WaveTheme.colors.surface,
            borderTopColor: WaveTheme.colors.border,
            borderTopWidth: 1,
            height: TAB_BAR_HEIGHT,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            title: 'Search',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'search' : 'search-outline'} size={size} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            title: 'Library',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'library' : 'library-outline'} size={size} color={color as string} />
            ),
          }}
        />
      </Tabs>
      <MiniPlayer />
    </View>
  );
}
