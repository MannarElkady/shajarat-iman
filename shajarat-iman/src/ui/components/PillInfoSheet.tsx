import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { duaForDay } from '@/features/habit/duas';
import { recKey, toRecords, weekCount } from '@/features/habit/ladder';
import { loadAnchors } from '@/features/habit/planRepo';
import type { DayTimes, Prayer } from '@/features/prayer/types';
import { hhmmOf } from '@/lib/clock';
import { addDays, localDayKey } from '@/lib/dates';
import { formatCountdown, localizeDigits } from '@/lib/digits';
import { cueWhen, formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { AppText } from '@/ui/components/AppText';
import { CheckIcon, MoonIcon, SunIcon } from '@/ui/components/Icons';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Props = {
  prayer: Prayer | null;
  day: DayTimes | undefined;
  now: number;
  isNow: boolean;
  onClose: () => void;
  /** The name and time to show when they differ from the prayer's (Jumu'ah on Friday, D92). */
  title?: string;
  at?: number;
};

/**
 * D-PillInfo: tap a pill on Today → its time, countdown and limb, the plan, this week's 7 days,
 * the day's dua. Display only: prayers are recorded from the adhan card (D26).
 */
export function PillInfoSheet({ prayer, day, now, isNow, onClose, title, at: atOverride }: Props) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const { records, awake } = useHabitStore();

  let content = null;
  if (prayer && day) {
    const at = atOverride ?? day[prayer];
    const parts = [formatHM(hhmmOf(at), language, digits)];
    if (isNow) parts.push(t('today.now'));
    else if (at > now) parts.push(t('pill.in', { time: formatCountdown((at - now) / 1000, digits) }));
    parts.push(awake.includes(prayer) ? t('pill.awake') : t('pill.sleeping'));

    const a = loadAnchors().find((x) => x.prayer === prayer);
    const plan = a ? [cueWhen(a.cue, language), a.time ? formatHM(a.time, language, digits) : ''].filter(Boolean).join(' · ') : t('pill.noPlan');

    const recs = toRecords(records);
    const today = localDayKey(new Date(now));
    const week = weekCount(recs, prayer, today);
    // Oldest first: in Arabic the row starts on the right, so today ends up on the left (D-PillInfo).
    const days7 = [6, 5, 4, 3, 2, 1, 0].map((back) => localDayKey(addDays(new Date(now), -back)));
    const dua = duaForDay(today);
    const Icon = prayer === 'maghrib' || prayer === 'isha' ? MoonIcon : SunIcon;

    content = (
      <>
        <View style={styles.head}>
          <Icon size={40} color={colors.gold} strokeWidth={1.5} />
          <View style={styles.headText}>
            <AppText accessibilityRole="header" style={styles.title}>
              {title ?? t(`prayers.${prayer}`)}
            </AppText>
            <AppText style={styles.sub}>{parts.join(' · ')}</AppText>
          </View>
        </View>

        <View style={styles.tiles}>
          <View style={styles.tile}>
            <AppText style={styles.tileLabel}>{t('pill.plan')}</AppText>
            <AppText style={styles.tileValue}>{plan}</AppText>
          </View>
          <View style={styles.tile}>
            <AppText style={styles.tileLabel}>{t('pill.week')}</AppText>
            <AppText style={[styles.tileValue, styles.green]}>{t('pill.weekDays', { n: localizeDigits(week, digits) })}</AppText>
          </View>
        </View>

        <View style={styles.dots}>
          {days7.map((d) => {
            const r = recs.get(recKey(d, prayer));
            const prayed = r?.status === 'prayed' || r?.status === 'late';
            const madeUp = r?.status === 'qada_pending' && !!r.qadaDoneOn;
            const isToday = d === today;
            return (
              <View
                key={d}
                style={[
                  styles.dot,
                  prayed && styles.dotPrayed,
                  madeUp && styles.dotMadeUp,
                  !prayed && !madeUp && !isToday && styles.dotEmpty,
                  isToday && styles.dotToday,
                ]}
              >
                {isToday ? (
                  <AppText style={styles.dotTodayText}>{t('pill.today')}</AppText>
                ) : prayed || madeUp ? (
                  <CheckIcon size={13} color={madeUp ? colors.gold : colors.text} />
                ) : null}
              </View>
            );
          })}
        </View>
        <AppText style={styles.legend}>{t('pill.legend')}</AppText>

        <View style={styles.dua}>
          <AppText style={styles.duaLabel}>{`${t('pill.duaTitle')} · ${dua.where[language]}`}</AppText>
          <AppText style={styles.duaText}>{dua[language]}</AppText>
          <AppText style={styles.duaSource}>{dua.source[language]}</AppText>
        </View>

        <AppText style={styles.footer}>{t('pill.footer')}</AppText>
      </>
    );
  }

  return (
    <Sheet visible={!!prayer} onClose={onClose}>
      {content}
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    headText: { flex: 1 },
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 33,
      color: colors.textStrong,
    },
    sub: { fontSize: 14, lineHeight: 21, color: colors.textMuted },
    tiles: { flexDirection: 'row', gap: 10 },
    tile: {
      flex: 1,
      minWidth: 0,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.04)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.18)',
      padding: 12,
      gap: 2,
    },
    tileLabel: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    tileValue: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23 },
    green: { color: colors.leafGlow },
    dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
    dot: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotPrayed: { backgroundColor: 'rgba(95,176,138,0.35)' },
    dotMadeUp: { backgroundColor: 'rgba(240,207,133,0.25)' },
    dotEmpty: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: 'rgba(169,181,174,0.4)',
    },
    dotToday: { borderWidth: 1.5, borderColor: colors.gold },
    dotTodayText: { fontSize: 11, lineHeight: 14, color: colors.gold },
    legend: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textFaint,
      textAlign: 'center',
    },
    dua: {
      borderRadius: 18,
      backgroundColor: 'rgba(240,207,133,0.07)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.25)',
      paddingVertical: 12,
      paddingHorizontal: 14,
      gap: 4,
    },
    duaLabel: { fontSize: 13, lineHeight: 20, color: colors.gold },
    duaText: { fontSize: 17, lineHeight: 30.6 },
    duaSource: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    footer: {
      fontSize: 13,
      lineHeight: 22,
      color: colors.textSubtle,
      textAlign: 'center',
    },
  }),
);
