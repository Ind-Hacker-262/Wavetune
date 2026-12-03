import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { getAccentColor } from '../theme/tokens';
import type { UserPreferences } from '../types/music';

const PREFERENCES_KEY = 'wavetune:preferences:v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  accentMode: 'violet',
  compactRows: false,
  compactPlayer: false,
  keepScreenAwakeOnLyrics: false,
  autoplayNext: true,
  skipIntervalSeconds: 15,
  defaultVolume: 1,
  queuePlacement: 'end',
};

type PreferencesContextValue = {
  preferences: UserPreferences;
  accentColor: string;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(PREFERENCES_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as Partial<UserPreferences>;
        setPreferences((prev) => ({ ...prev, ...parsed }));
      })
      .catch(() => {
        // Keep defaults if storage read fails.
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      void AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const accentColor = getAccentColor(preferences.accentMode);

  const value = useMemo<PreferencesContextValue>(
    () => ({ preferences, accentColor, updatePreferences }),
    [accentColor, preferences, updatePreferences]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used inside PreferencesProvider.');
  }
  return ctx;
}
