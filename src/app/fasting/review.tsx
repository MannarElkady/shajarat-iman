import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fasted, loadSummary, markReviewed } from '@/features/ramadan/owedRepo';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { FastMonth } from '@/ui/components/FastMonth';
import { FastSheet } from '@/ui/components/FastSheet';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** The Eid review: days never answered are asked about. They are never counted by themselves. */
export default function ReviewRamadanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const digits = useAppStore((s) => s.digits);
  const [today] = useState(() => localDayKey(new Date()));
  const [ctx] = useState(loadRamadanCtx);
  const [sum, setSum] = useState(() => loadSummary(today, ctx));
  const [editing, setEditing] = useState<string[] | null>(null);
  const month = sum.years[0];
  const open = month?.days.filter((d) => d.status === null) ?? [];
  const reload = () => {
    setSum(loadSummary(today, ctx));
    usePrayerStore.getState().refreshSoon();
  };
  const done = () => {
    if (month) markReviewed(month.year);
    router.back();
  };
  const answerButton = (label: string, press: () => void) => (
    <Pressable accessibilityRole="button" onPress={press} style={styles.pill}>
      <AppText style={styles.pillText}>{label}</AppText>
    </Pressable>
  );
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('fasting.reviewTitle')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.list}>
          {month ? <FastMonth days={month.days} onDay={(d) => (d.status === 'excused' ? undefined : setEditing([d.date]))} /> : null}
          {open.length ? <AppText style={styles.label}>{t('fasting.unanswered', { n: localizeDigits(open.length, digits) })}</AppText> : null}
          {open.map((d) => (
            <View key={d.date} style={styles.row}>
              <AppText style={styles.rowTitle}>{t('fasting.range', { days: localizeDigits(d.day, digits) })}</AppText>
              {answerButton(t('fasting.fastedShort'), () => {
                fasted(d.date);
                reload();
              })}
              {answerButton(t('fasting.didNot'), () => setEditing([d.date]))}
            </View>
          ))}
          <GoldButton label={t('fasting.done')} onPress={done} />
          <TextButton label={t('fasting.later')} onPress={() => router.back()} />
        </ScrollView>
      </SafeAreaView>
      <FastSheet dates={editing} today={today} ctx={ctx} onClose={() => setEditing(null)} onSaved={reload} />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
    list: { gap: 10, paddingBottom: 40 },
    label: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, color: colors.gold, marginTop: 6 },
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    rowTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 23, color: colors.textStrong },
    pill: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.borderMuted },
    pillText: { fontSize: 13, lineHeight: 20, color: colors.text },
  }),
);
