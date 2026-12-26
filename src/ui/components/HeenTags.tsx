import { StyleSheet, View } from 'react-native';

import type { HeenItem } from '@/features/hadith/heenIndex';
import { label } from '@/features/hadith/text';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { colors, lc, makeStyles } from '@/ui/theme';

/** A hadith's own source and grade, as two small labels. */
export function HeenTags({ item }: { item: HeenItem }) {
  const english = useAppStore((s) => s.language) === 'en';
  const source = label((english && item.ke) || item.k);
  const grade = label((english && item.ge) || item.g);
  return (
    <View style={styles.tags}>
      {source ? <AppText style={[styles.tag, styles.source]}>{source}</AppText> : null}
      {grade ? <AppText style={[styles.tag, styles.grade]}>{grade}</AppText> : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tag: { fontSize: 11, lineHeight: 16, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
    source: { color: lc('#8FD3AE'), borderColor: 'rgba(143,211,174,0.45)' },
    grade: { color: colors.gold, borderColor: 'rgba(240,207,133,0.45)' },
  }),
);
