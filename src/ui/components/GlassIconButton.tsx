import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors, touch, makeStyles } from '@/ui/theme';

/** The round frosted-glass button (gear, back) from the mockups: 48×48, gold hairline. */
export function GlassIconButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    btn: {
      flexShrink: 0,
      width: touch,
      height: touch,
      borderRadius: touch / 2,
      borderWidth: 1,
      borderColor: colors.borderGold,
      backgroundColor: 'rgba(14,28,24,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.75 },
  }),
);
