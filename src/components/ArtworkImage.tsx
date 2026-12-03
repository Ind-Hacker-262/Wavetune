import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { WaveTheme } from '@/theme/tokens';
import type { ArtworkSet } from '@/types/music';

type ArtworkImageProps = {
  artwork?: ArtworkSet;
  size: number;
  radius?: number;
  preferLarge?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ArtworkImage({
  artwork,
  size,
  radius = WaveTheme.radius.md,
  preferLarge = false,
  style,
}: ArtworkImageProps) {
  const uri = preferLarge
    ? (artwork?.large ?? artwork?.medium ?? artwork?.small)
    : (artwork?.medium ?? artwork?.small ?? artwork?.large);

  return (
    <View
      style={[
        styles.wrapper,
        { width: size, height: size, borderRadius: radius },
        style,
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: radius }}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <Ionicons
          name="musical-notes"
          size={Math.max(18, Math.round(size * 0.4))}
          color={WaveTheme.colors.accentBright}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: WaveTheme.colors.card,
    borderWidth: 1,
    borderColor: WaveTheme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
