import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { isInWindow } from '@/features/habit/anchors';
import { windowEnd } from '@/features/prayer/times';
import type { DayTimes, Prayer } from '@/features/prayer/types';
import { hhmmOf, roundTo5 } from '@/lib/clock';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { CheckText } from '@/ui/components/CheckText';
import { Sheet } from '@/ui/components/Sheet';
import { WheelTime } from '@/ui/components/WheelTime';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** The middle of a prayer's window, in 5-minute steps (the wheel opens here, not at "now"). */
export function middleOfWindow(day: DayTimes | undefined, prayer: Prayer): string {
  if (!day) return '20:30';
  return roundTo5(hhmmOf((day[prayer] + windowEnd(day, prayer)) / 2));
}

/** The wheel clock of «خطتي», as a sheet of its own: «خطتك» in onboarding uses it too (D-QadaClock). */
export function TimeSheet({
  prayer,
  day,
  initial,
  onClose,
  onSave,
}: {
  prayer: Prayer | null;
  day: DayTimes | undefined;
  initial: string | null;
  onClose: () => void;
  onSave: (hhmm: string) => void;
}) {
  return (
    <Sheet visible={!!prayer} onClose={onClose}>
      {prayer ? <TimeEditor key={prayer} prayer={prayer} day={day} initial={initial} onSave={onSave} /> : null}
    </Sheet>
  );
}

function TimeEditor({ prayer, day, initial, onSave }: { prayer: Prayer; day: DayTimes | undefined; initial: string | null; onSave: (hhmm: string) => void }) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const [time, setTime] = useState(() => initial ?? middleOfWindow(day, prayer));
  const name = t(`prayers.${prayer}`);
  const inWin = day ? isInWindow(day, prayer, time) : true;
  const from = day ? formatHM(hhmmOf(day[prayer]), language, digits) : '';
  const to = day ? (prayer === 'isha' ? t('planEdit.midnight') : formatHM(hhmmOf(windowEnd(day, prayer)), language, digits)) : '';
  return (
    <>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('plan.when', { prayer: name })}
      </AppText>
      <View style={styles.box}>
        <AppText style={styles.label}>{t('planEdit.time')}</AppText>
        <WheelTime value={time} onChange={setTime} />
        <View style={styles.center}>
          {inWin ? (
            <CheckText style={styles.inWin} color={colors.leafGlow} size={12}>
              {t('planEdit.inWindow', { prayer: name, from, to })}
            </CheckText>
          ) : (
            <AppText style={styles.outWin}>{t('plan.outWindowRange', { prayer: name, from, to })}</AppText>
          )}
        </View>
      </View>
      <AppText style={styles.explain}>{t('planEdit.explain', { prayer: name })}</AppText>
      <GoldButton label={t('planEdit.save')} onPress={() => onSave(time)} disabled={!inWin} />
    </>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 33,
      color: colors.textStrong,
    },
    box: {
      borderRadius: 20,
      backgroundColor: 'rgba(18,34,28,0.75)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
      padding: 14,
      gap: 10,
    },
    label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23 },
    center: { alignItems: 'center' },
    inWin: { fontSize: 13, lineHeight: 20 },
    outWin: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.qadaText,
      textAlign: 'center',
    },
    explain: { fontSize: 13, lineHeight: 22, color: colors.textSubtle },
  }),
);
