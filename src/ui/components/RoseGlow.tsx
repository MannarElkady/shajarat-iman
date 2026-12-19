/**
 * The pink halo behind the «أيام العذر» button while the days are on (design §٥٧, D172). An SVG radial gradient, so
 * Android and iOS look the same (the old iOS-only shadow drew nothing on Android). It breathes slowly (4 s a cycle)
 * on the UI thread; it holds still with Reduce Motion, and stops while Today is not in front (`active`).
 */
import { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useReducedMotion } from '@/state/motionStore';
import { getScheme } from '@/ui/theme';

export const RoseGlow = memo(function RoseGlow({ size, active }: { size: number; active: boolean }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(0.5);
  useEffect(() => {
    if (active && !reduced) v.value = withRepeat(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }), -1, true);
    else {
      cancelAnimation(v);
      v.value = 0.5;
    }
    return () => cancelAnimation(v);
  }, [active, reduced, v]);
  const style = useAnimatedStyle(() => ({ opacity: 0.6 + 0.4 * v.value, transform: [{ scale: 0.94 + 0.1 * v.value }] }));
  // Only the colour differs by theme: a deeper, softer rose on the dawn paper.
  const light = getScheme() === 'light';
  const c = light ? '#E88C7D' : '#F4B6A8';
  const k = light ? 0.72 : 1;
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, { width: size, height: size, marginStart: -size / 2, marginTop: -size / 2 }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="roseGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c} stopOpacity={0.62 * k} />
            <Stop offset="0.45" stopColor={c} stopOpacity={0.18 * k} />
            <Stop offset="0.7" stopColor={c} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#roseGlow)" />
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: '50%', start: '50%' },
});
