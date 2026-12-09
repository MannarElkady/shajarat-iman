import { StyleSheet, View } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { colors, fonts, makeStyles } from '@/ui/theme';

import type { CalFormat } from './useCalFormat';

/** The full colour guide («؟» under the grid). */
export function CalendarLegend({ f }: { f: CalFormat }) {
  const { t } = f;
  const rows: { swatch: object; text: string }[] = [
    { swatch: styles.event, text: t('calendar.legendEvent') },
    { swatch: styles.leaf, text: t('calendar.legendFast') },
    { swatch: styles.faint, text: t('calendar.legendMonThu') },
    { swatch: styles.no, text: t('calendar.legendNo') },
    { swatch: styles.friday, text: t('calendar.legendGuideFriday') },
    { swatch: styles.white, text: t('calendar.legendGuideWhite') },
    { swatch: styles.today, text: t('calendar.legendGuideToday') },
  ];
  return (
    <View style={styles.wrap}>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('calendar.legendGuideTitle')}
      </AppText>
      {rows.map((r) => (
        <View key={r.text} style={styles.row}>
          <View style={[styles.swatch, r.swatch]} />
          <AppText style={styles.text}>{r.text}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: 12, paddingBottom: 8 },
    title: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 28, color: colors.textStrong },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 },
    swatch: { width: 22, height: 22, borderRadius: 11 },
    text: { flex: 1, fontSize: 15, lineHeight: 23, color: colors.text },
    event: { backgroundColor: colors.gold, width: 12, height: 12, borderRadius: 6, margin: 5 },
    leaf: { backgroundColor: colors.leafLight, width: 12, height: 12, borderTopRightRadius: 12, borderBottomLeftRadius: 12, borderRadius: 0, margin: 5 },
    faint: { backgroundColor: 'rgba(143,211,174,0.45)', width: 8, height: 8, borderRadius: 4, margin: 7 },
    no: { borderWidth: 1.5, borderColor: '#E9A27A', width: 12, height: 12, borderRadius: 6, margin: 5 },
    friday: { backgroundColor: 'rgba(240,207,133,0.15)', borderRadius: 8 },
    white: { backgroundColor: 'rgba(143,211,174,0.25)', borderRadius: 8 },
    today: { borderWidth: 1.5, borderColor: colors.gold, backgroundColor: 'rgba(240,207,133,0.16)', borderRadius: 8 },
  }),
);
