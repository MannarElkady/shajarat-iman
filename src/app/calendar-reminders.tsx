import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { FastId, FastReminders } from '@/features/calendar/events';
import { loadReminders, saveReminders } from '@/features/calendar/remindRepo';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { WheelTime } from '@/ui/components/WheelTime';
import { colors, fonts, makeStyles } from '@/ui/theme';

const FAST_ROWS: FastId[] = ['arafah', 'ashura', 'shawwal', 'tenDays', 'whiteDays', 'monThu'];

/** «تذكير التقويم» (D150): the fasting and occasion reminders, moved out of the calendar page so it stays short. */
export default function CalendarRemindersScreen() {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const [rem, setRem] = useState<FastReminders>(() => loadReminders());
  const [timeOpen, setTimeOpen] = useState(false);
  const save = (next: FastReminders) => {
    setRem(next);
    saveReminders(next);
    usePrayerStore.getState().refreshSoon(); // re-plans the reminders (and the all-day events)
  };
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('calendar.remindersTitle')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <AppText style={styles.h}>{t('calendar.remindFasts')}</AppText>
            <AppText style={styles.hint}>{t('calendar.remindFastsHint')}</AppText>
            {FAST_ROWS.map((f) => (
              <View key={f} style={styles.row}>
                <AppText style={[styles.label, styles.flex]}>{t(`calendar.fast_${f}`)}</AppText>
                <Toggle value={rem[f]} onChange={(v) => save({ ...rem, [f]: v })} label={t(`calendar.fast_${f}`)} />
              </View>
            ))}
          </View>
          <View style={styles.card}>
            <AppText style={styles.h}>{t('ijaba.fridayTitle')}</AppText>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText style={styles.label}>{t('ijaba.name')}</AppText>
                <AppText style={styles.hint}>{t('ijaba.hint')}</AppText>
              </View>
              <Toggle value={rem.fridayHour} onChange={(v) => save({ ...rem, fridayHour: v })} label={t('ijaba.name')} />
            </View>
          </View>
          <View style={styles.card}>
            <AppText style={styles.h}>{t('calendar.remindOccTitle')}</AppText>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText style={styles.label}>{t('calendar.remindOcc')}</AppText>
                <AppText style={styles.hint}>{t('calendar.remindOccHint')}</AppText>
              </View>
              <Toggle value={rem.occasions} onChange={(v) => save({ ...rem, occasions: v })} label={t('calendar.remindOcc')} />
            </View>
          </View>
          <View style={styles.card}>
            <AppText style={styles.h}>{t('calendar.remindTimeTitle')}</AppText>
            <Pressable accessibilityRole="button" onPress={() => setTimeOpen(!timeOpen)} style={styles.row}>
              <AppText style={[styles.label, styles.flex]}>{t('calendar.remindTime')}</AppText>
              <AppText style={styles.chip}>{formatHM(rem.time, language, digits)}</AppText>
            </Pressable>
            {timeOpen ? <WheelTime value={rem.time} onChange={(v) => save({ ...rem, time: v })} /> : null}
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText style={styles.label}>{t('calendar.addPhone')}</AppText>
                <AppText style={styles.hint}>{t('calendar.addPhoneHint')}</AppText>
              </View>
              <Toggle value={rem.addToCalendar} onChange={(v) => save({ ...rem, addToCalendar: v })} label={t('calendar.addPhone')} />
            </View>
            <AppText style={styles.hint}>{t('calendar.addPhoneNeeds')}</AppText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 12, paddingBottom: 24 },
    card: { borderRadius: 22, backgroundColor: colors.glass, borderWidth: 1, borderColor: 'rgba(169,181,174,0.18)', padding: 14, gap: 6 },
    h: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.gold },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
    flex: { flex: 1 },
    label: { fontSize: 15, lineHeight: 23, color: colors.text },
    chip: { fontSize: 13, lineHeight: 20, color: colors.gold },
    hint: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
  }),
);
