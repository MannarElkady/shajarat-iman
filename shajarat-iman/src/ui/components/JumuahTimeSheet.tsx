import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { mosqueTimeValid } from '@/features/prayer/jumuah';
import type { DayTimes } from '@/features/prayer/types';
import { hhmmOf, roundTo5 } from '@/lib/clock';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { CheckText } from '@/ui/components/CheckText';
import { Sheet } from '@/ui/components/Sheet';
import { WheelTime } from '@/ui/components/WheelTime';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** «خطتي» → «الجمعة · في المسجد» (D94): the mosque's Jumu'ah time, optional, inside Dhuhr time. */
export function JumuahTimeSheet({
  visible,
  day,
  initial,
  onClose,
  onSave,
}: {
  visible: boolean;
  day: DayTimes | undefined;
  initial: string | null;
  onClose: () => void;
  /** null = no mosque time (the card follows the Dhuhr time). */
  onSave: (hhmm: string | null) => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      {visible ? <Editor day={day} initial={initial} onSave={onSave} /> : null}
    </Sheet>
  );
}

function Editor({ day, initial, onSave }: { day: DayTimes | undefined; initial: string | null; onSave: (hhmm: string | null) => void }) {
  const { t } = useTranslation();
  const [time, setTime] = useState(() => initial ?? roundTo5(day ? hhmmOf(day.dhuhr + 60 * 60_000) : '13:00'));
  const ok = !day || mosqueTimeValid(day, time);
  return (
    <>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('jumuah.mosqueTime')}
      </AppText>
      <View style={styles.box}>
        <WheelTime value={time} onChange={setTime} />
        <View style={styles.center}>
          {ok ? (
            <CheckText style={styles.inWin} color={colors.leafGlow} size={12}>
              {t('jumuah.inWindow')}
            </CheckText>
          ) : (
            <AppText style={styles.outWin}>{t('jumuah.outWindow')}</AppText>
          )}
        </View>
      </View>
      <GoldButton label={t('planEdit.save')} onPress={() => onSave(time)} disabled={!ok} />
      {initial ? <TextButton label={t('jumuah.remove')} onPress={() => onSave(null)} /> : null}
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
    center: { alignItems: 'center' },
    inWin: { fontSize: 13, lineHeight: 20 },
    outWin: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.qadaText,
      textAlign: 'center',
    },
  }),
);
