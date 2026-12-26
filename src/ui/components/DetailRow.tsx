import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { ForwardIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** A row of two lines: an icon, a name with a line under it, and a switch, a state or a chevron at the end. */
export function DetailRow({ icon, title, sub, end, onPress, last }: { icon?: ReactNode; title: string; sub?: string; end?: ReactNode; onPress?: () => void; last?: boolean }) {
  const content = (
    <>
      {icon}
      <View style={styles.text}>
        <AppText style={styles.title}>{title}</AppText>
        {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
      </View>
      {end ?? (onPress ? <ForwardIcon color={colors.textSubtle} /> : null)}
    </>
  );
  const style = [styles.row, !last && styles.divider];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 16, paddingVertical: 8 },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
    pressed: { backgroundColor: 'rgba(255,255,255,0.04)' },
    text: { flex: 1 },
    title: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
  }),
);
