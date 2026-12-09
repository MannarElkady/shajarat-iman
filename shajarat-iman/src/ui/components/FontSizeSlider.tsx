import { I18nManager, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { colors, makeStyles } from '@/ui/theme';

export const MIN_SIZE = 14;
export const MAX_SIZE = 40;
const TRACK = 74;

/** The small Quran text-size slider (14–40) of D-MushafRead. */
export function FontSizeSlider({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const ratio = (value - MIN_SIZE) / (MAX_SIZE - MIN_SIZE);
  const set = (v: number) => onChange(Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(v))));
  const touch = (e: GestureResponderEvent) => {
    const x = Math.max(0, Math.min(1, e.nativeEvent.locationX / TRACK));
    set(MIN_SIZE + (I18nManager.isRTL ? 1 - x : x) * (MAX_SIZE - MIN_SIZE));
  };
  return (
    <View style={styles.wrap}>
      <AppText style={styles.glyph}>أ</AppText>
      <View
        style={styles.hit}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: MIN_SIZE, max: MAX_SIZE, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? 2 : -2))}
        onStartShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
        onResponderRelease={touch}
        onResponderTerminationRequest={() => false}
      >
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, { width: ratio * TRACK }]} />
          <View style={[styles.thumb, { start: ratio * TRACK - 8 }]} />
        </View>
      </View>
      <AppText style={styles.glyphBig}>أ</AppText>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    glyph: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    glyphBig: { fontSize: 19, lineHeight: 28, color: colors.textMuted },
    hit: { width: TRACK, height: 44, justifyContent: 'center' },
    track: {
      width: TRACK,
      height: 4,
      borderRadius: 2,
      backgroundColor: 'rgba(255,255,255,0.15)',
    },
    fill: {
      position: 'absolute',
      top: 0,
      start: 0,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.gold,
    },
    thumb: {
      position: 'absolute',
      top: -6,
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.textStrong,
    },
  }),
);
