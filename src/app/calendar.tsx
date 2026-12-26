import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { dayInfo, monthDays, nextMonthAnchor, prevMonthAnchor, type DayInfo, type SeasonId } from '@/features/calendar/events';
import { calendarShift, loadDayReminders, loadReminders, saveReminders, toggleDayReminder } from '@/features/calendar/remindRepo';
import { loadSummary } from '@/features/ramadan/owedRepo';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';
import { formatClock } from '@/lib/format';
import { formatHM } from '@/notifications/cards';
import { fridayHour } from '@/notifications/fridayHour';
import { useAppStore } from '@/state/appStore';
import { addDays, localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { CalendarLegend } from '@/ui/components/calendar/CalendarLegend';
import { DaySheet } from '@/ui/components/calendar/DaySheet';
import { MonthGrid } from '@/ui/components/calendar/MonthGrid';
import { TodayStrip } from '@/ui/components/calendar/TodayStrip';
import { UpcomingList } from '@/ui/components/calendar/UpcomingList';
import { useCalFormat } from '@/ui/components/calendar/useCalFormat';
import { BackIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { Sheet } from '@/ui/components/Sheet';
import { TodayCard } from '@/ui/components/TodayCard';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Tab = 'month' | 'next';

/** The season we are in, or the coming month of one (within two weeks) — computed once per day. */
function seasonFor(todayInfo: DayInfo | null, today: string, shift: number): { season: SeasonId; soon: number } | null {
  if (!todayInfo) return null;
  if (todayInfo.season && todayInfo.season !== 'ramadan') return { season: todayInfo.season, soon: 0 };
  for (let i = 1; i <= 14; i++) {
    const info = dayInfo(localDayKey(addDays(new Date(`${today}T12:00:00`), i)), shift);
    if (info && info.hijri.day === 1 && info.season) return { season: info.season, soon: i };
  }
  return todayInfo.season ? { season: todayInfo.season, soon: 0 } : null;
}

/**
 * The Islamic calendar (M9, D149, D150): two tabs — «الشهر» (today's strip + the month, no scrolling) and «القادم» (filtered,
 * virtualised list). A day opens in a bottom sheet; the reminders live on their own screen, opened from the bell.
 * Each tab is built the first time it is opened and kept, so switching costs nothing.
 */
export default function IslamicCalendarScreen() {
  const f = useCalFormat();
  const { t } = f;
  const router = useRouter();
  const shift = useMemo(() => calendarShift(), []);
  const today = localDayKey(new Date());
  const [tab, setTab] = useState<Tab>(() => (getSetting<string>('calendarTab', 'month') === 'next' ? 'next' : 'month'));
  // Only the tab that is showing is built at first; the other is built when it is opened.
  const [seen, setSeen] = useState<Record<Tab, boolean>>(() => ({ month: tab === 'month', next: tab === 'next' }));
  const [anchor, setAnchor] = useState(today);
  const [open, setOpen] = useState<string | null>(null);
  const [legend, setLegend] = useState(false);
  const [mine, setMine] = useState<string[]>(() => loadDayReminders(today));

  const days = useMemo(() => monthDays(anchor, shift), [anchor, shift]);
  const todayInfo = useMemo(() => dayInfo(today, shift), [today, shift]);
  const season = useMemo(() => seasonFor(todayInfo, today, shift), [todayInfo, today, shift]);
  const openInfo = useMemo(() => (open ? dayInfo(open, shift) : null), [open, shift]);
  const monthLeft = todayInfo ? Math.max(0, (monthDays(today, shift).length || 30) - todayInfo.hijri.day) : 0;

  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const times = usePrayerStore((s) => s.days);
  const [hourOn, setHourOn] = useState(false);
  // The same switch lives on «تذكير التقويم»: read it again on the way back.
  useFocusEffect(useCallback(() => setHourOn(loadReminders().fridayHour), []));
  // Ramadan days still owed: one line under the month (design «التقويم»), read again on the way back.
  const [owed, setOwed] = useState(() => loadSummary(today, loadRamadanCtx()));
  useFocusEffect(useCallback(() => setOwed(loadSummary(today, loadRamadanCtx())), [today]));
  const hour = useMemo(() => {
    const day = open ? times.find((d) => d.date === open) : undefined;
    if (!day) return null;
    const { from, to } = fridayHour(day);
    const end = new Date(to);
    return `${formatClock(from, digits)} – ${formatHM(`${end.getHours()}:${String(end.getMinutes()).padStart(2, '0')}`, language, digits)}`;
  }, [open, times, language, digits]);
  const setHour = useCallback((on: boolean) => {
    setHourOn(on);
    saveReminders({ ...loadReminders(), fridayHour: on });
    usePrayerStore.getState().refreshSoon();
  }, []);

  const pick = useCallback((date: string) => setOpen(date), []);
  const prev = useCallback(() => setAnchor(prevMonthAnchor(days)), [days]);
  const next = useCallback(() => setAnchor(nextMonthAnchor(days)), [days]);
  const choose = (k: Tab) => {
    setTab(k);
    setSeen((s) => (s[k] ? s : { ...s, [k]: true }));
    setSetting('calendarTab', k);
  };
  const toggleMine = useCallback(
    (date: string) => {
      setMine(toggleDayReminder(date, today));
      usePrayerStore.getState().refreshSoon(); // plans the single-day reminder with the others
    },
    [today],
  );

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.iconBtn}>
            <BackIcon color={colors.text} />
          </Pressable>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('calendar.islamicTitle')}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.remindersOpen')} onPress={() => router.push('/calendar-reminders' as never)} style={[styles.iconBtn, styles.bell]}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        </View>
        <View style={styles.tabs}>
          {(['month', 'next'] as const).map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => choose(k)} style={[styles.tab, tab === k && styles.tabOn]}>
              <AppText style={[styles.tabText, tab === k && styles.tabTextOn]}>{t(k === 'month' ? 'calendar.tabMonth' : 'calendar.tabNext')}</AppText>
            </Pressable>
          ))}
        </View>

        {seen.month ? (
          <View style={tab === 'month' ? styles.pane : styles.hidden}>
            <ScrollView contentContainerStyle={styles.monthBody} showsVerticalScrollIndicator={false}>
              {todayInfo ? <TodayStrip info={todayInfo} season={season?.season ?? null} soon={season?.soon ?? 0} left={monthLeft} today={today} f={f} /> : null}
              <MonthGrid days={days} today={today} f={f} onPick={pick} onPrev={prev} onNext={next} onHelp={() => setLegend(true)} />
              {owed.qada || owed.fidya ? (
                <TodayCard
                  picture="lantern"
                  hot
                  title={
                    owed.qada
                      ? t(owed.qada === 1 ? 'fasting.leftOne' : 'fasting.leftTitle', { n: localizeDigits(owed.qada, digits) })
                      : t('fasting.fidyaTitle', { n: localizeDigits(owed.fidya, digits) })
                  }
                  sub={t('fasting.leftSub')}
                  onPress={() => router.push('/fasting' as never)}
                />
              ) : null}
              <View style={styles.tapRow}>
                <AppText style={styles.tap}>{t('calendar.tapHint')}</AppText>
                <View style={styles.tapRow}>
                  <View style={styles.fridayDot} />
                  <AppText style={styles.fridayText}>{t('ijaba.name')}</AppText>
                </View>
              </View>
              <AppText style={styles.note}>{t('calendar.unreviewed')}</AppText>
            </ScrollView>
          </View>
        ) : null}
        {seen.next ? (
          <View style={tab === 'next' ? styles.pane : styles.hidden}>
            <UpcomingList today={today} shift={shift} f={f} onPick={pick} />
          </View>
        ) : null}
      </SafeAreaView>

      <DaySheet info={openInfo} today={today} reminded={!!open && mine.includes(open)} onToggleRemind={toggleMine} onClose={() => setOpen(null)} f={f} hour={hour} hourOn={hourOn} onHour={setHour} />
      <Sheet visible={legend} onClose={() => setLegend(false)}>
        <CalendarLegend f={f} />
      </Sheet>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 12 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    iconBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.borderGold, backgroundColor: 'rgba(14,28,24,0.6)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    bell: { borderColor: 'rgba(240,207,133,0.55)', backgroundColor: 'rgba(240,207,133,0.08)' },
    title: { flex: 1, fontFamily: fonts.bold, fontSize: 22, lineHeight: 34, color: colors.textStrong },
    tabs: { flexDirection: 'row', padding: 4, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(169,181,174,0.2)' },
    tab: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    tabOn: { backgroundColor: colors.gold },
    tabText: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
    tabTextOn: { fontFamily: fonts.bold, color: colors.onGold },
    pane: { flex: 1 },
    hidden: { display: 'none' },
    monthBody: { gap: 12, paddingBottom: 16 },
    tap: { textAlign: 'center', fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    tapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 8 },
    fridayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
    fridayText: { fontSize: 12.5, lineHeight: 19, color: colors.gold },
    note: { fontSize: 11.5, lineHeight: 17, color: colors.textSubtle, textAlign: 'center' },
  }),
);
