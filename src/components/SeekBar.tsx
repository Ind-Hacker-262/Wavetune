import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { WaveTheme } from '@/theme/tokens';
import { formatDuration } from '@/utils/format';

type SeekBarProps = {
  value: number;
  max: number;
  onSlidingComplete: (nextValue: number) => void;
  onValueChange?: (nextValue: number) => void;
  showTimestamps?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function SeekBar({
  value,
  max,
  onSlidingComplete,
  onValueChange,
  showTimestamps = true,
  disabled = false,
  accessibilityLabel = 'Seek bar',
}: SeekBarProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragValue, setDragValue] = useState(0);

  const safeMax = max > 0 ? max : 1;
  const activeValue = isDragging ? dragValue : Math.min(Math.max(0, value), safeMax);
  const ratio = Math.min(1, Math.max(0, activeValue / safeMax));

  const gesture = useMemo(() => {
    const computeValue = (localX: number) => {
      if (trackWidth <= 0) return 0;
      const clamped = Math.min(trackWidth, Math.max(0, localX));
      return (clamped / trackWidth) * safeMax;
    };

    const pan = Gesture.Pan()
      .enabled(!disabled)
      .minDistance(0)
      .activeOffsetX([-2, 2])
      .runOnJS(true)
      .onStart((e) => {
        const next = computeValue(e.x);
        setIsDragging(true);
        setDragValue(next);
        onValueChange?.(next);
      })
      .onUpdate((e) => {
        const next = computeValue(e.x);
        setDragValue(next);
        onValueChange?.(next);
      })
      .onEnd((e) => {
        const finalVal = computeValue(e.x);
        setIsDragging(false);
        onSlidingComplete(finalVal);
      })
      .onFinalize(() => {
        setIsDragging(false);
      });

    const tap = Gesture.Tap()
      .enabled(!disabled)
      .runOnJS(true)
      .onEnd((e, success) => {
        if (!success) return;
        const next = computeValue(e.x);
        onValueChange?.(next);
        onSlidingComplete(next);
      });

    return Gesture.Race(pan, tap);
  }, [disabled, onSlidingComplete, onValueChange, safeMax, trackWidth]);

  const onLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const fillWidth = trackWidth * ratio;

  return (
    <View style={styles.container}>
      <GestureDetector gesture={gesture}>
        <View
          onLayout={onLayout}
          style={styles.touchArea}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={accessibilityLabel}
        >
          <View pointerEvents="none" style={styles.track}>
            <View style={[styles.fill, { width: fillWidth }]} />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                left: Math.max(0, fillWidth - 7),
                transform: [{ scale: isDragging ? 1.25 : 1 }],
              },
            ]}
          />
        </View>
      </GestureDetector>

      {showTimestamps && (
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{formatDuration(activeValue)}</Text>
          <Text style={styles.timeText}>{formatDuration(max)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  touchArea: {
    height: 38,
    justifyContent: 'center',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: WaveTheme.colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    backgroundColor: WaveTheme.colors.accentBright,
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: WaveTheme.colors.text,
    borderWidth: 2,
    borderColor: WaveTheme.colors.accent,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  timeText: {
    color: WaveTheme.colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
