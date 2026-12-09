import { StyleSheet, View } from 'react-native';

import { colors, makeStyles } from '@/ui/theme';

/** Onboarding progress dots: the current one is a 22-wide gold pill, done ones are soft gold. */
export function StepDots({ count, index, label }: { count: number; index: number; label: string }) {
  return (
    <View accessible accessibilityLabel={label} style={styles.row}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i < index && styles.done, i === index && styles.current]} />
      ))}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.25)',
    },
    done: { backgroundColor: 'rgba(240,207,133,0.6)' },
    current: { width: 22, backgroundColor: colors.gold },
  }),
);
