import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { colors, gradients, makeStyles, starColor } from '@/ui/theme';

/** Fixed star positions (deterministic, like the tree's seed). */
const STARS = [
  [40, 30, 0.9, 0.5],
  [120, 18, 0.7, 0.4],
  [200, 22, 0.7, 0.4],
  [300, 46, 1, 0.55],
  [350, 110, 0.8, 0.4],
  [70, 150, 0.7, 0.35],
  [250, 90, 0.7, 0.35],
  [330, 60, 0.8, 0.45],
  [20, 96, 0.6, 0.3],
  [170, 70, 0.6, 0.3],
] as const;

/** The style D ground: vertical gradient + a few faint stars (both themes; only their colour differs). */
/** `narrow`: content stays at most 640 wide, centred (tablets); Today lays itself out. `wide`: room for two columns sideways. */
export function ScreenBackground({ children, stars = true, narrow = true, wide = false }: { children: ReactNode; stars?: boolean; narrow?: boolean; wide?: boolean }) {
  // Sideways the camera cutout is at a side.
  const insets = useSafeAreaInsets();
  const sides = Math.max(insets.left, insets.right);
  return (
    <View style={styles.root}>
      <LinearGradient colors={gradients.ground} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      {stars && (
        <Svg width="100%" height={220} viewBox="0 0 390 220" preserveAspectRatio="xMidYMin slice" style={styles.stars} pointerEvents="none">
          {STARS.map(([x, y, r, o], i) => (
            <Circle key={i} cx={x} cy={y} r={r} fill={starColor()} opacity={o} />
          ))}
        </Svg>
      )}
      {narrow ? (
        <View style={[styles.sides, { paddingHorizontal: sides }]}>
          <View style={[styles.narrow, wide && styles.wide]}>{children}</View>
        </View>
      ) : (
        children
      )}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.groundTop },
    sides: { flex: 1 },
    narrow: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
    wide: { maxWidth: 900 },
    stars: { position: 'absolute', top: 0, start: 0, end: 0 },
  }),
);
