import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors, getScheme, gradients, makeStyles, starColor } from '@/ui/theme';

type Props = {
  children: ReactNode;
  /** Glow colour as "r,g,b". */
  glow?: string;
  glowOpacity?: number;
  /** CSS-like `radial-gradient(rx% ry% at 50% cy%)`. */
  rx?: number;
  ry?: number;
  cy?: number;
  stars?: boolean;
  /** Widest the column may be on a phone on its side. */
  maxWidth?: number;
};

/** The onboarding ground: a soft radial glow over the night gradient (D-Onb / D-Intro mockups). */
export function GlowBackground({ children, glow = '120,220,170', glowOpacity = 0.16, rx = 80, ry = 40, cy = 30, stars, maxWidth }: Props) {
  // A phone on its side is too short for these screens: they scroll, in one column.
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sides = Math.max(insets.left, insets.right);
  // On paper the pale mint/rose glows vanish: a warm gold-brown glow reads as dawn light.
  const light = getScheme() === 'light';
  const tone = light ? '184,134,47' : glow;
  const strength = light ? Math.min(0.3, glowOpacity * 1.5) : glowOpacity;
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={getScheme() === 'light' ? gradients.ground : [colors.groundTop, colors.groundMid, colors.groundBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="bgGlow" cx="50%" cy={`${cy}%`} rx={`${rx}%`} ry={`${ry}%`} fx="50%" fy={`${cy}%`}>
            <Stop offset="0" stopColor={`rgb(${tone})`} stopOpacity={strength} />
            <Stop offset="0.7" stopColor={`rgb(${tone})`} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bgGlow)" />
      </Svg>
      {stars && (
        <Svg width={390} height={300} viewBox="0 0 390 300" style={styles.stars} pointerEvents="none">
          <G fill={starColor()}>
            <Circle cx="40" cy="50" r="1" opacity={0.5} />
            <Circle cx="120" cy="24" r="0.8" opacity={0.4} />
            <Circle cx="300" cy="40" r="1" opacity={0.55} />
            <Circle cx="350" cy="110" r="0.8" opacity={0.4} />
            <Circle cx="70" cy="150" r="0.7" opacity={0.35} />
            <Circle cx="250" cy="90" r="0.7" opacity={0.35} />
          </G>
        </Svg>
      )}
      {width > height ? (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: sides }]}>
          <View style={[styles.column, maxWidth ? { maxWidth } : null]}>{children}</View>
        </ScrollView>
      ) : (
        children
      )}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.groundTop },
    scroll: { flexGrow: 1 },
    column: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
    stars: { position: 'absolute', top: 0, left: 0 },
  }),
);
