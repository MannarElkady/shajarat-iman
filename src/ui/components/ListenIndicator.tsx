import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useReducedMotion } from '@/state/motionStore';
import { colors, makeStyles } from '@/ui/theme';

/** A small gold ring that turns while an ayah loads (D142). Still when motion is reduced. */
export function LoadingRing({ size = 14 }: { size?: number }) {
  const reduced = useReducedMotion();
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduced, spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="12" r="9" stroke={colors.gold} strokeOpacity={0.25} strokeWidth={3} />
        <Path d="M12 3a9 9 0 0 1 9 9" stroke={colors.gold} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

/** Three sound bars that move while an ayah plays (static when motion is reduced). */
export function SoundBars({ height = 12 }: { height?: number }) {
  const reduced = useReducedMotion();
  const [vals] = useState(() => [0, 1, 2].map(() => new Animated.Value(0.5)));
  useEffect(() => {
    if (reduced) return;
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 450, delay: i * 150, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.4, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduced, vals]);
  return (
    <View style={[styles.bars, { height }]}>
      {vals.map((v, i) => (
        <Animated.View key={i} style={[styles.bar, { height, transform: [{ scaleY: reduced ? 0.7 : v }] }]} />
      ))}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
    bar: { width: 2.5, borderRadius: 1.5, backgroundColor: colors.gold },
  }),
);
