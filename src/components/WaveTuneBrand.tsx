import { StyleSheet, Text, View } from 'react-native';

import { WaveTheme } from '@/theme/tokens';

/** Original WaveTune geometric wave emblem and wordmark. */
export function WaveTuneBrand() {
  return (
    <View style={styles.row}>
      <View style={styles.logoBox}>
        <View style={[styles.bar, { height: 10 }]} />
        <View style={[styles.bar, { height: 18, backgroundColor: WaveTheme.colors.text }]} />
        <View style={[styles.bar, { height: 13 }]} />
      </View>
      <Text style={styles.wordmark}>WaveTune</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: WaveTheme.colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bar: {
    width: 3.5,
    borderRadius: 2,
    backgroundColor: WaveTheme.colors.accentSoft === 'rgba(139, 92, 246, 0.18)' ? '#EDE9FE' : '#FFF',
  },
  wordmark: {
    color: WaveTheme.colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
});
