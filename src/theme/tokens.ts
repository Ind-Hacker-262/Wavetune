import { Platform } from 'react-native';

export const Palette = {
  black: '#07070A',
  charcoal: '#101016',
  charcoalElevated: '#171720',
  charcoalCard: '#1D1D28',
  charcoalBorder: '#2B2B3B',
  violet: '#8B5CF6',
  violetBright: '#A78BFA',
  violetMuted: 'rgba(139, 92, 246, 0.18)',
  indigo: '#6366F1',
  textPrimary: '#F8FAFC',
  textSecondary: '#A1A1B5',
  textMuted: '#6E6E85',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
} as const;

export const WaveTheme = {
  colors: {
    background: Palette.black,
    surface: Palette.charcoal,
    surfaceElevated: Palette.charcoalElevated,
    card: Palette.charcoalCard,
    border: Palette.charcoalBorder,
    accent: Palette.violet,
    accentBright: Palette.violetBright,
    accentSoft: Palette.violetMuted,
    indigo: Palette.indigo,
    text: Palette.textPrimary,
    textSecondary: Palette.textSecondary,
    textMuted: Palette.textMuted,
    success: Palette.success,
    warning: Palette.warning,
    danger: Palette.danger,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 18,
    xl: 24,
    full: 999,
  },
  fonts: Platform.select({
    ios: {
      sans: 'system-ui',
      mono: 'ui-monospace',
    },
    default: {
      sans: 'sans-serif',
      mono: 'monospace',
    },
  }),
} as const;

export function getAccentColor(mode: 'violet' | 'indigo'): string {
  return mode === 'indigo' ? Palette.indigo : Palette.violet;
}
