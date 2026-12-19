import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrayerOverlay } from '../../../modules/prayer-overlay';
import type { Anchor } from '@/features/habit/anchors';
import { loadAnchors } from '@/features/habit/planRepo';
import { pausePeriods } from '@/features/habit/pause';
import { DEFAULT_PAUSE_ASK, PAUSE_ASK_KEY } from '@/features/habit/pauseAsk';
import { getSetting, setSetting } from '@/db/settingsRepo';
import { WheelTime } from '@/ui/components/WheelTime';
import { getJumuahTime, setJumuahTime } from '@/features/prayer/jumuahRepo';
import { findDay } from '@/features/prayer/times';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { showsExcused } from '@/features/profile/gender';
import { cueWhen, formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { setExcused } from '@/state/excused';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { CheckText } from '@/ui/components/CheckText';
import { ForwardIcon, LeafIcon } from '@/ui/components/Icons';
import { JumuahTimeSheet } from '@/ui/components/JumuahTimeSheet';
import { PlanEditSheet } from '@/ui/components/PlanEditSheet';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, type, makeStyles, lcs } from '@/ui/theme';

/**
 * Settings (D-Settings). On top «خطتي» (F08, D33): each awake limb's cue + time (tap → D-PlanEdit),
 * the sleeping limbs, «أيام العذر» (women only, D169) and the overlay status. Below: language, city, sound,
 * More. About comes in M7.
 */
export default function PlanScreen() {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const { awake, paused, sunnahUnlocked, setNafl } = useHabitStore();
  const excusedShown = showsExcused(useAppStore((s) => s.gender));
  const [overlay, setOverlay] = useState(PrayerOverlay.canDrawOverlays());
  const [anchors, setAnchors] = useState<Anchor[]>(() => loadAnchors());
  const [editing, setEditing] = useState<Prayer | null>(null);
  // The mosque's Jumu'ah time (D94), for everyone: Dhuhr may be a sleeping limb.
  const [jumuahTime, setJumuahState] = useState(getJumuahTime);
  const [jumuahOpen, setJumuahOpen] = useState(false);
  // The daily «هل انتهت أيام العذر؟» time and the private list of pauses (D104).
  const [askTime, setAskTime] = useState(() => getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK));
  const [askOpen, setAskOpen] = useState(false);
  const prayerDays = usePrayerStore((s) => s.days);
  useFocusEffect(
    useCallback(() => {
      setOverlay(PrayerOverlay.canDrawOverlays());
      setAnchors(loadAnchors());
      setJumuahState(getJumuahTime());
    }, []),
  );

  const name = (p: Prayer) => t(`prayers.${p}`);
  const awakeList = PRAYERS.filter((p) => awake.includes(p));
  const sleeping = PRAYERS.filter((p) => !awake.includes(p));
  const planLine = (p: Prayer) => {
    const a = anchors.find((x) => x.prayer === p);
    if (!a) return t('pill.noPlan');
    return a.time ? `${cueWhen(a.cue, language)} · ${formatHM(a.time, language, digits)}` : cueWhen(a.cue, language);
  };
  const togglePause = (on: boolean) => setExcused(on);

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('myPlan.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <LinearGradient
            colors={lcs(['rgba(95,176,138,0.16)', 'rgba(18,34,28,0.8)'] as const)}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.4, y: 0.7 }}
            style={styles.plan}
          >
            {awakeList.map((p) => (
              <Pressable key={p} accessibilityRole="button" onPress={() => setEditing(p)} style={({ pressed }) => [styles.planRow, pressed && styles.pressed]}>
                <LeafIcon color={colors.leafLight} size={22} />
                <View style={styles.planText}>
                  <AppText style={styles.planName}>{name(p)}</AppText>
                  <AppText style={styles.planSub}>{planLine(p)}</AppText>
                </View>
                <ForwardIcon color={colors.textSubtle} />
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={() => setJumuahOpen(true)} style={({ pressed }) => [styles.planRow, pressed && styles.pressed]}>
              <LeafIcon color={colors.gold} size={22} />
              <View style={styles.planText}>
                <AppText style={styles.planName}>{t('jumuah.planRow')}</AppText>
                <AppText style={styles.planSub}>{jumuahTime ? formatHM(jumuahTime, language, digits) : t('jumuah.optional')}</AppText>
              </View>
              <ForwardIcon color={colors.textSubtle} />
            </Pressable>
            {sleeping.length ? (
              <AppText style={styles.sleeping}>
                {t('myPlan.sleeping', {
                  list: sleeping.map(name).join(t('date.listSep')),
                })}
              </AppText>
            ) : null}
            {(['sunnah_duha', 'sunnah_qiyam'] as const).map((k) => (
              <View key={k} style={styles.planDivRow}>
                <View style={styles.planText}>
                  <AppText style={styles.planName}>{t(`sunnah.line.${k}`)}</AppText>
                  <AppText style={styles.planSub}>{t('nafl.planHint')}</AppText>
                </View>
                <Toggle
                  value={sunnahUnlocked.includes(k)}
                  onChange={(on) => {
                    setNafl(k, on);
                    usePrayerStore.getState().refreshSoon(); // re-plans the cards
                  }}
                  label={t(`sunnah.line.${k}`)}
                />
              </View>
            ))}
            {sunnahUnlocked.filter((k) => k !== 'sunnah_duha' && k !== 'sunnah_qiyam').length ? (
              <AppText style={styles.sleeping}>
                {t('myPlan.sunnah', {
                  list: sunnahUnlocked
                    .filter((k) => k !== 'sunnah_duha' && k !== 'sunnah_qiyam')
                    .map((k) => t(`sunnah.line.${k}`))
                    .join(t('date.listSep')),
                })}
              </AppText>
            ) : null}
            {excusedShown ? (
              <View style={styles.planDivRow}>
                <View style={styles.planText}>
                  <AppText style={styles.planName}>{t('myPlan.pause')}</AppText>
                  <AppText style={styles.planSub}>{t('myPlan.pauseHint')}</AppText>
                </View>
                <Toggle value={paused} onChange={togglePause} label={t('myPlan.pause')} />
              </View>
            ) : null}
            {excusedShown && paused ? (
              <View style={styles.pauseAsk}>
                <Pressable accessibilityRole="button" onPress={() => setAskOpen(!askOpen)} style={styles.pauseAskRow}>
                  <AppText style={styles.planSub}>{t('pauseAsk.time')}</AppText>
                  <AppText style={styles.pauseAskTime}>{formatHM(askTime, language, digits)}</AppText>
                </Pressable>
                {askOpen ? (
                  <WheelTime
                    value={askTime}
                    onChange={(v) => {
                      setAskTime(v);
                      setSetting(PAUSE_ASK_KEY, v);
                      usePrayerStore.getState().refreshSoon(); // re-plans the daily question
                    }}
                  />
                ) : null}
              </View>
            ) : null}
            {excusedShown && pausePeriods().length ? (
              <AppText style={styles.planSub}>
                {t('pauseAsk.history', {
                  list: pausePeriods()
                    .slice(0, 6)
                    .map((p) => `${localizeDigits(p.startDate, digits)} ← ${p.endDate ? localizeDigits(p.endDate, digits) : t('pauseAsk.open')}`)
                    .join(t('date.listSep')),
                })}
              </AppText>
            ) : null}
            {PrayerOverlay.available ? (
              <Pressable accessibilityRole="button" disabled={overlay} onPress={() => PrayerOverlay.openOverlaySettings()} style={styles.overlayRow}>
                <AppText style={styles.overlayLabel}>{t('settings.overlay')}</AppText>
                {overlay ? (
                  <CheckText style={styles.overlayOn} color={colors.leafGlow} size={13}>
                    {t('settings.overlayOn')}
                  </CheckText>
                ) : (
                  <AppText style={styles.overlayOff}>{t('settings.overlayOff')}</AppText>
                )}
              </Pressable>
            ) : null}
          </LinearGradient>
        </ScrollView>
      </SafeAreaView>

      <JumuahTimeSheet
        visible={jumuahOpen}
        day={findDay(prayerDays, localDayKey(new Date()))}
        initial={jumuahTime}
        onClose={() => setJumuahOpen(false)}
        onSave={(hhmm) => {
          setJumuahTime(hhmm);
          setJumuahState(hhmm);
          setJumuahOpen(false);
          usePrayerStore.getState().refreshSoon();
        }}
      />
      <PlanEditSheet
        prayer={editing}
        anchor={anchors.find((a) => a.prayer === editing) ?? null}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setAnchors(loadAnchors());
          setJumuahState(getJumuahTime());
          setEditing(null);
          usePrayerStore.getState().refreshSoon();
        }}
      />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { flexGrow: 1, gap: 14, paddingBottom: 24 },
    plan: {
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(95,176,138,0.4)',
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 4,
    },
    planTitle: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 27,
      color: colors.textStrong,
      marginBottom: 6,
    },
    planRow: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    planText: { flex: 1 },
    planName: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
    planSub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    sleeping: {
      marginVertical: 6,
      fontSize: 13,
      lineHeight: 22,
      color: colors.textSubtle,
    },
    pauseAsk: { gap: 6, paddingBottom: 6 },
    pauseAskRow: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    pauseAskTime: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 22,
      color: colors.gold,
    },
    planDivRow: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    overlayRow: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    overlayLabel: { flex: 1, fontSize: 15, lineHeight: 24 },
    overlayOn: { fontSize: 14, lineHeight: 22 },
    overlayOff: { fontSize: 14, lineHeight: 22, color: colors.gold },
    pressed: { opacity: 0.8 },
    segment: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.06)',
    },
    segBtn: {
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segOn: { backgroundColor: 'rgba(46,74,63,0.95)' },
    segText: { ...type.small, color: colors.textSubtle },
    segTextOn: { color: colors.text },
    footer: {
      ...type.caption,
      color: colors.textFaint,
      textAlign: 'center',
      marginTop: 'auto',
    },
  }),
);
