import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DayInfo } from '@/features/calendar/events';
import { AppText } from '@/ui/components/AppText';
import { BackIcon, ForwardIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

import type { CalFormat } from './useCalFormat';

type CellProps = { info: DayInfo; today: boolean; num: (n: number) => string; label: string; onPick: (date: string) => void };

/** One day of the grid. Memoised: a month flip or a tap re-renders only the cells whose props change. */
const Cell = memo(function Cell({ info, today, num, label, onPick }: CellProps) {
  const white = info.fastIds.includes('whiteDays');
  const friday = new Date(`${info.date}T12:00:00`).getDay() === 5;
  const mark = info.fast === 'forbidden' ? 'no' : info.events.length ? 'event' : info.fast === 'recommended' ? (info.fastIds.some((f) => f !== 'monThu') ? 'fast' : 'faint') : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onPick(info.date)} style={[styles.cell, styles.day, friday && styles.friday, white && styles.white, today && styles.today]}>
      {friday ? <View style={styles.fridayDot} /> : null}
      <AppText style={[styles.dayNum, today && styles.dayNumToday]}>{num(info.hijri.day)}</AppText>
      <AppText style={styles.dayG}>{num(Number(info.date.slice(8)))}</AppText>
      {mark === 'event' ? <View style={[styles.dot, styles.dotEvent]} /> : null}
      {mark === 'fast' ? <View style={styles.leafDot} /> : null}
      {mark === 'faint' ? <View style={[styles.dot, styles.dotFaint]} /> : null}
      {mark === 'no' ? <View style={[styles.dot, styles.dotNo]} /> : null}
    </Pressable>
  );
});

type Props = { days: DayInfo[]; today: string; f: CalFormat; onPick: (date: string) => void; onPrev: () => void; onNext: () => void; onHelp: () => void };

/** The month: header with both calendars' names, weekday row, the days, and a one-line legend (D150). */
export const MonthGrid = memo(function MonthGrid({ days, today, f, onPick, onPrev, onNext, onHelp }: Props) {
  const { t, num, hijri, months, dow } = f;
  const first = days[0];
  const last = days[days.length - 1];
  const gm1 = new Date(`${first.date}T12:00:00`);
  const gm2 = new Date(`${last.date}T12:00:00`);
  const sub =
    gm1.getMonth() === gm2.getMonth()
      ? `${months[gm1.getMonth()]} ${num(gm1.getFullYear())}`
      : gm1.getFullYear() === gm2.getFullYear()
        ? `${months[gm1.getMonth()]} – ${months[gm2.getMonth()]} ${num(gm1.getFullYear())}`
        : `${months[gm1.getMonth()]} ${num(gm1.getFullYear())} – ${months[gm2.getMonth()]} ${num(gm2.getFullYear())}`;
  const labels = useMemo(() => days.map((d) => `${num(d.hijri.day)} ${hijri[d.hijri.month - 1]}`), [days, num, hijri]);
  const blanks = gm1.getDay(); // Sunday first
  return (
    <View style={styles.card}>
      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.prevMonth')} onPress={onPrev} style={styles.nav}>
          <BackIcon color={colors.text} />
        </Pressable>
        <View style={styles.monthTitle}>
          <AppText accessibilityRole="header" style={styles.month}>{`${hijri[first.hijri.month - 1]} ${num(first.hijri.year)}`}</AppText>
          <AppText style={styles.monthSub}>{sub}</AppText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.nextMonth')} onPress={onNext} style={styles.nav}>
          <ForwardIcon color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {dow.map((d, i) => (
          <AppText key={`h${i}`} style={[styles.cell, styles.head, i === 5 && styles.headFri]}>
            {d}
          </AppText>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <View key={`b${i}`} style={styles.cell} />
        ))}
        {days.map((d, i) => (
          <Cell key={d.date} info={d} today={d.date === today} num={num} label={labels[i]} onPick={onPick} />
        ))}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.dotEvent, styles.legendDot]} />
          <AppText style={styles.legendText}>{t('calendar.legendEvent')}</AppText>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.leafDot} />
          <AppText style={styles.legendText}>{t('calendar.legendFast')}</AppText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.dotNo, styles.legendDot]} />
          <AppText style={styles.legendText}>{t('calendar.legendNo')}</AppText>
        </View>
        <Pressable accessibilityRole="button" onPress={onHelp} hitSlop={8} style={styles.help}>
          <AppText style={styles.helpText}>{t('calendar.legendHelp')}</AppText>
        </Pressable>
      </View>
    </View>
  );
});

const styles = makeStyles(() =>
  StyleSheet.create({
    card: { borderRadius: 22, backgroundColor: colors.glass, borderWidth: 1, borderColor: 'rgba(169,181,174,0.18)', padding: 12, gap: 6 },
    monthRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    monthTitle: { flex: 1, alignItems: 'center' },
    month: { textAlign: 'center', fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.textStrong },
    monthSub: { fontSize: 12.5, lineHeight: 18, color: colors.gold },
    nav: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: '14.28%', minHeight: 52, alignItems: 'center', justifyContent: 'center' },
    head: { minHeight: 28, fontSize: 13, color: colors.textSubtle, textAlign: 'center' },
    headFri: { color: colors.gold, textDecorationLine: 'underline' },
    fridayDot: { position: 'absolute', top: 5, end: 9, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold },
    day: { gap: 0, borderRadius: 14 },
    friday: { backgroundColor: 'rgba(240,207,133,0.05)' },
    white: { backgroundColor: 'rgba(143,211,174,0.12)' },
    today: { borderWidth: 1.5, borderColor: colors.gold, backgroundColor: 'rgba(240,207,133,0.16)' },
    dayNum: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.text },
    dayNumToday: { color: colors.goldLight },
    dayG: { fontSize: 10.5, lineHeight: 14, color: colors.textSubtle },
    dot: { width: 7, height: 7, borderRadius: 4, marginTop: 2 },
    leafDot: { width: 8, height: 8, marginTop: 2, borderTopRightRadius: 8, borderBottomLeftRadius: 8, backgroundColor: colors.leafLight },
    dotEvent: { backgroundColor: colors.gold },
    dotFaint: { backgroundColor: 'rgba(143,211,174,0.45)', width: 5, height: 5 },
    dotNo: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#E9A27A' },
    legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 2 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendDot: { marginTop: 0 },
    legendText: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
    help: { marginStart: 'auto', minHeight: 32, justifyContent: 'center' },
    helpText: { fontSize: 12, lineHeight: 18, color: colors.gold },
  }),
);
