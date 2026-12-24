import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useThemeStore, type AppearanceMode } from '@/state/themeStore';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { METHODS, methodKey } from '@/features/prayer/methods';
import { PRAYERS } from '@/features/prayer/types';
import { joinDays, toggleDay, WEEK_ORDER } from '@/features/quran/weekend';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useMotionStore } from '@/state/motionStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { CheckIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard, SettingsRow } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Open = 'ramShift' | 'suhoor' | 'appearance' | 'method' | 'asr' | 'adjust' | 'weekend' | 'reminder' | null;
const REMINDER_CHOICES = [15, 20, 30, 45, 60];

/**
 * Settings → More (D-More): «مواقيت الصلاة» (F02: calculation method, Asr, per-prayer minutes; every
 * change refetches the times and reschedules the cards) and «القرآن والقصص» (F04: the weekend days,
 * any 1–3, applied from tomorrow, D62).
 */
export default function MoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const digits = useAppStore((s) => s.digits);
  const { calc, setMethod, setSchool, setTune } = usePrayerStore();
  const [open, setOpen] = useState<Open>(null);
  const { mode: appearance, setMode: setAppearance } = useThemeStore();
  const [shift, setShift] = useState(() => getSetting<number>('ramadanShift', 0));
  const [suhoor, setSuhoor] = useState(() => getSetting<number>('suhoorMin', 30));
  const { celebrations, setCelebrations, reduceSwitch, setReduce } = useMotionStore();
  const [offset, setOffset] = useState(() => getSetting<number>('quranOffsetMin', 20));
  const toggle = (o: Open) => setOpen(open === o ? null : o);
  // The method or Asr school could not be changed without a connection: say so for a few seconds.
  const [kept, setKept] = useState(false);
  useEffect(() => {
    if (!kept) return;
    AccessibilityInfo.announceForAccessibility(`${t('more.notChanged')}. ${t('more.notChangedHint')}`);
    const timer = setTimeout(() => setKept(false), 6000);
    return () => clearTimeout(timer);
  }, [kept, t]);
  const change = async (done: Promise<boolean>) => {
    setKept(false);
    if (!(await done)) setKept(true);
  };
  const signed = (n: number) => localizeDigits(n > 0 ? `+${n}` : `${n}`, digits);
  const weekend = useAppStore((s) => s.weekend);
  const setWeekendDays = useAppStore((s) => s.setWeekendDays);
  const dayNames = t('date.weekdays', { returnObjects: true }) as string[];
  const weekendLabel = joinDays(weekend.days, (d) => dayNames[d], t('date.listSep'), t('date.listAnd'));

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('more.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <SectionLabel>{t('more.prayerTimes')}</SectionLabel>
          <SettingsCard>
            <SettingsRow label={t('more.method')} value={t(`more.methods.${methodKey(calc.method)}`)} onPress={() => toggle('method')} minHeight={56} />
            {open === 'method' ? (
              <View style={styles.options}>
                {METHODS.map((m) => {
                  const on = m.id === calc.method;
                  return (
                    <Pressable
                      key={m.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        setOpen(null);
                        if (!on) void change(setMethod(m.id));
                      }}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText style={[styles.optionText, on && styles.optionTextOn]}>{t(`more.methods.${m.key}`)}</AppText>
                      {on ? <CheckIcon color={colors.gold} size={16} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <SettingsRow
              label={t('more.asr')}
              value={calc.school === 1 ? t('more.asrHanafi') : t('more.asrShafi')}
              onPress={() => toggle('asr')}
              minHeight={56}
            />
            {open === 'asr' ? (
              <View style={styles.options}>
                {([0, 1] as const).map((s) => {
                  const on = s === calc.school;
                  return (
                    <Pressable
                      key={s}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        setOpen(null);
                        if (!on) void change(setSchool(s));
                      }}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText style={[styles.optionText, on && styles.optionTextOn]}>{s === 1 ? t('more.asrHanafi') : t('more.asrShafi')}</AppText>
                      {on ? <CheckIcon color={colors.gold} size={16} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <SettingsRow label={t('more.adjust')} value={t('more.adjustHint')} onPress={() => toggle('adjust')} minHeight={56} last={open !== 'adjust'} />
            {open === 'adjust' ? (
              <View style={styles.options}>
                {PRAYERS.map((p) => (
                  <View key={p} style={styles.stepRow}>
                    <AppText style={styles.optionText}>{t(`prayers.${p}`)}</AppText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t(`prayers.${p}`)} −1`}
                      onPress={() => void setTune(p, calc.tune[p] - 1)}
                      style={styles.stepBtn}
                    >
                      <AppText style={styles.stepBtnText}>−</AppText>
                    </Pressable>
                    <AppText style={styles.stepValue}>{t('more.minutes', { n: signed(calc.tune[p]) })}</AppText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${t(`prayers.${p}`)} +1`}
                      onPress={() => void setTune(p, calc.tune[p] + 1)}
                      style={styles.stepBtn}
                    >
                      <AppText style={styles.stepBtnText}>+</AppText>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </SettingsCard>

          <SectionLabel>{t('more.quran')}</SectionLabel>
          <SettingsCard>
            <SettingsRow label={t('more.weekend')} value={weekendLabel} onPress={() => toggle('weekend')} minHeight={56} />
            {open === 'weekend' ? (
              <View style={styles.dayBox}>
                <View style={styles.dayRow}>
                  {WEEK_ORDER.map((d) => {
                    const on = weekend.days.includes(d);
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        onPress={() => {
                          // 1–3 days: a tap that would leave none or make a 4th is ignored.
                          const next = toggleDay(weekend.days, d);
                          if (next) setWeekendDays(next);
                        }}
                        style={[styles.day, on ? styles.dayOn : styles.dayOff]}
                      >
                        <AppText style={on ? styles.dayTextOn : styles.dayText}>{dayNames[d]}</AppText>
                      </Pressable>
                    );
                  })}
                </View>
                <AppText style={styles.dayHint}>{t('more.weekendHint')}</AppText>
              </View>
            ) : null}
            <SettingsRow
              label={t('more.reminder')}
              value={t('more.reminderAfter', {
                n: localizeDigits(offset, digits),
              })}
              onPress={() => toggle('reminder')}
              minHeight={56}
              last={open !== 'reminder'}
            />
            {open === 'reminder' ? (
              <View style={styles.options}>
                {REMINDER_CHOICES.map((m) => {
                  const on = m === offset;
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        setOpen(null);
                        setOffset(m);
                        setSetting('quranOffsetMin', m);
                        usePrayerStore.getState().refreshSoon();
                      }}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText style={[styles.optionText, on && styles.optionTextOn]}>
                        {t('more.reminderAfter', {
                          n: localizeDigits(m, digits),
                        })}
                      </AppText>
                      {on ? <CheckIcon color={colors.gold} size={16} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </SettingsCard>

          <SectionLabel>{t('calendar.section')}</SectionLabel>
          <SettingsCard>
            <SettingsRow
              label={t('calendar.title')}
              value={t('calendar.rowHint')}
              chevron
              last
              onPress={() => router.push('/settings/calendar')}
              minHeight={56}
            />
          </SettingsCard>

          <SectionLabel>{t('ramadan.section')}</SectionLabel>
          <SettingsCard>
            <SettingsRow label={t('ramadan.shift')} value={t(`ramadan.shift_${shift}`)} onPress={() => toggle('ramShift')} minHeight={56} />
            {open === 'ramShift' ? (
              <View style={styles.options}>
                {[-1, 0, 1].map((m) => {
                  const on = m === shift;
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        setOpen(null);
                        setSetting('ramadanShift', m);
                        setShift(m);
                        usePrayerStore.getState().refreshSoon();
                      }}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText style={[styles.optionText, on && styles.optionTextOn]}>{t(`ramadan.shift_${m}`)}</AppText>
                      {on ? <CheckIcon color={colors.gold} size={16} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <SettingsRow
              label={t('ramadan.suhoor')}
              value={t('ramadan.suhoorBefore', { n: localizeDigits(suhoor, digits) })}
              onPress={() => toggle('suhoor')}
              minHeight={56}
              last={open !== 'suhoor'}
            />
            {open === 'suhoor' ? (
              <View style={styles.options}>
                {[15, 30, 45, 60].map((m) => {
                  const on = m === suhoor;
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        setOpen(null);
                        setSetting('suhoorMin', m);
                        setSuhoor(m);
                        usePrayerStore.getState().refreshSoon();
                      }}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText style={[styles.optionText, on && styles.optionTextOn]}>{t('ramadan.suhoorBefore', { n: localizeDigits(m, digits) })}</AppText>
                      {on ? <CheckIcon color={colors.gold} size={16} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </SettingsCard>

          <SectionLabel>{t('more.display')}</SectionLabel>
          <SettingsCard>
            <SettingsRow label={t('more.appearance')} value={t(`more.appearance_${appearance}`)} onPress={() => toggle('appearance')} minHeight={56} />
            {open === 'appearance' ? (
              <View style={styles.options}>
                {(['system', 'night', 'light'] as AppearanceMode[]).map((m) => {
                  const on = m === appearance;
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        setOpen(null);
                        if (!on) setAppearance(m);
                      }}
                      style={[styles.option, on && styles.optionOn]}
                    >
                      <AppText style={[styles.optionText, on && styles.optionTextOn]}>{t(`more.appearance_${m}`)}</AppText>
                      {on ? <CheckIcon color={colors.gold} size={16} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <AppText style={styles.switchLabel}>{t('more.celebrations')}</AppText>
                <AppText style={styles.switchHint}>{t('more.celebrationsHint')}</AppText>
              </View>
              <Toggle value={celebrations} onChange={setCelebrations} label={t('more.celebrations')} />
            </View>
            <View style={[styles.switchRow, styles.switchLast]}>
              <View style={styles.switchText}>
                <AppText style={styles.switchLabel}>{t('more.reduceMotion')}</AppText>
                <AppText style={styles.switchHint}>{t('more.reduceMotionHint')}</AppText>
              </View>
              <Toggle value={reduceSwitch} onChange={setReduce} label={t('more.reduceMotion')} />
            </View>
          </SettingsCard>

          <SectionLabel>{t('more.about')}</SectionLabel>
          <SettingsCard>
            <SettingsRow label={t('attrib.title')} chevron onPress={() => router.push('/settings/attributions')} />
            <SettingsRow label={t('privacy.title')} chevron last onPress={() => router.push('/settings/privacy')} />
          </SettingsCard>
        </ScrollView>
        {kept ? (
          <Pressable accessibilityRole="button" onPress={() => setKept(false)} style={styles.notice}>
            <AppText style={styles.noticeTitle}>{t('more.notChanged')}</AppText>
            <AppText style={styles.switchHint}>{t('more.notChangedHint')}</AppText>
          </Pressable>
        ) : null}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 14, paddingBottom: 24 },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 64,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    switchLast: { borderBottomWidth: 0 },
    notice: { borderRadius: 18, borderWidth: 1, borderColor: colors.borderGold, backgroundColor: colors.groundTop, padding: 14, marginBottom: 8 },
    noticeTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    switchText: { flex: 1 },
    switchLabel: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.text,
    },
    switchHint: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    options: {
      paddingHorizontal: 10,
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    option: {
      minHeight: 48,
      paddingHorizontal: 12,
      borderRadius: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    optionOn: { backgroundColor: 'rgba(46,74,63,0.95)' },
    optionText: {
      flex: 1,
      fontSize: 15,
      lineHeight: 24,
      color: colors.textMuted,
    },
    optionTextOn: { color: colors.textStrong, fontFamily: fonts.medium },
    stepRow: {
      minHeight: 52,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    stepBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.borderGold,
      backgroundColor: 'rgba(14,28,24,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnText: { fontSize: 20, lineHeight: 24, color: colors.text },
    stepValue: {
      minWidth: 64,
      textAlign: 'center',
      fontSize: 15,
      lineHeight: 24,
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    dayBox: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 14,
      gap: 10,
    },
    dayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    day: {
      height: 40,
      paddingHorizontal: 12,
      borderRadius: 20,
      justifyContent: 'center',
    },
    dayOn: {
      borderWidth: 1,
      borderColor: colors.leaf,
      backgroundColor: 'rgba(95,176,138,0.22)',
    },
    dayOff: { borderWidth: 1, borderColor: 'rgba(169,181,174,0.35)' },
    dayText: { fontSize: 14, lineHeight: 20, color: '#DCE3DE' },
    dayTextOn: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 20,
      color: colors.textStrong,
    },
    dayHint: { fontSize: 13, lineHeight: 22, color: colors.textSubtle },
  }),
);
