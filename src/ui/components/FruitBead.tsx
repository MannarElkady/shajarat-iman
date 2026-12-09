import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { lc } from '@/ui/theme';

/** A glass fruit lit in its own colour (D141): the bead of the More page tiles. Plain Views, no SVG. */
export function FruitBead({ tint, size = 40, children }: { tint: string; size?: number; children: ReactNode }) {
  return (
    <View
      style={[
        styles.bead,
        { width: size, height: size, borderRadius: size / 2, borderColor: lc(`${tint}99`), backgroundColor: lc('#16302A'), shadowColor: lc(tint) },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, styles.glow, { borderRadius: size / 2, backgroundColor: lc(`${tint}2E`) }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bead: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 0 }, elevation: 2 },
  glow: { opacity: 1 },
});
