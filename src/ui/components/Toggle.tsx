import { Pressable, StyleSheet, View } from 'react-native';

import { fixed, makeStyles } from '@/ui/theme';

/** The mockups' 52×32 switch (the thumb rests at the reading start when off). */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[styles.toggle, value && styles.toggleOn]}
    >
      <View style={[styles.thumb, value ? styles.thumbOn : styles.thumbOff]} />
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    toggle: {
      width: 52,
      height: 32,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.15)',
    },
    toggleOn: { backgroundColor: fixed('#3E8A66') },
    thumb: {
      position: 'absolute',
      top: 4,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: fixed('#F2F4F1'),
    },
    thumbOff: { start: 4 },
    thumbOn: { end: 4 },
  }),
);
