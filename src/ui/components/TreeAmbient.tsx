/**
 * The tree's steady life (design §٤١ب): a very slight sway every 6 s, a breathing inner light and a few drifting
 * motes. UI-thread only, and it exists only while `active` (Today in front, app in front, motion not reduced):
 * otherwise nothing is mounted or running.
 */
import { memo, useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { lamp } from '@/ui/theme';

const SWAY_DEG = 0.7;
/** [x, y, drift, ms] in tree-space fractions of the crown; fixed, so the motes are always the same few. */
const MOTES: [number, number, number, number][] = [
  [-0.55, -0.2, 20, 5200],
  [0.5, -0.45, 16, 6400],
  [0.62, 0.25, 22, 4600],
  [-0.4, 0.4, 18, 5800],
];

/**
 * Wraps the tree picture (the tree alone; the glow, soil and roots are a separate still layer) and bends it gently in
 * the wind: a shear about the foot of the trunk, so the foot stays planted and the crown moves most.
 */
export const Sway = memo(function Sway({ active, pivot, children }: { active: boolean; pivot: number; children: ReactNode }) {
  const s = useSharedValue(0);
  useEffect(() => {
    if (active) {
      s.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      );
    } else {
      cancelAnimation(s);
      s.value = 0;
    }
    return () => cancelAnimation(s);
  }, [active, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: pivot }, { skewX: `${s.value * SWAY_DEG}deg` }, { translateY: -pivot }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
});

function Mote({ cx, cy, r, m }: { cx: number; cy: number; r: number; m: [number, number, number, number] }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(m[3] % 1700, withRepeat(withTiming(1, { duration: m[3], easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(v);
  }, [v, m]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.15 + 0.75 * v.value,
    transform: [{ translateY: -m[2] * v.value }, { translateX: 6 * Math.sin(v.value * 3) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.mote, { left: cx + m[0] * r - 7, top: cy + m[1] * r - 7 }, style]}>
      <Svg width={14} height={14} viewBox="-7 -7 14 14">
        <Circle r={6} fill={lamp('rgba(255,231,168,0.35)')} />
        <Circle r={2} fill={lamp('rgba(255,243,196,0.95)')} />
      </Svg>
    </Animated.View>
  );
}

/** The breathing light inside the crown and the motes. `cx, cy, r`: the crown's centre and radius on the picture. */
export const Lights = memo(function Lights({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const b = useSharedValue(0);
  useEffect(() => {
    b.value = withRepeat(withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b]);
  const glow = useAnimatedStyle(() => ({ opacity: 0.1 + 0.4 * b.value }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.glow, { left: cx - r, top: cy - r, width: r * 2, height: r * 2 }, glow]}>
        <Svg width={r * 2} height={r * 2} viewBox="-50 -50 100 100">
          <Defs>
            <RadialGradient id="taGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={lamp('rgba(255,226,160,0.99)')} stopOpacity={0.5} />
              <Stop offset="1" stopColor={lamp('rgba(255,226,160,0.99)')} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle r={50} fill="url(#taGlow)" />
        </Svg>
      </Animated.View>
      {MOTES.map((m) => (
        <Mote key={`${m[0]}:${m[1]}`} cx={cx} cy={cy} r={r} m={m} />
      ))}
    </>
  );
});

const styles = StyleSheet.create({
  glow: { position: 'absolute' },
  mote: { position: 'absolute', width: 14, height: 14 },
});
