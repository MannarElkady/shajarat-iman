import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AT_TIME, CUES_FOR, isInWindow, isPlanComplete, suggestFocus, type Anchor } from '@/features/habit/anchors';
import { saveAnchors, saveAwake } from '@/features/habit/planRepo';
import { setOnbStep, SETUP_STEPS, stepIndex } from '@/features/onboarding/steps';
import { findDay } from '@/features/prayer/times';
import { TimeSheet } from '@/ui/components/TimeSheet';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { CheckText } from '@/ui/components/CheckText';
import { ClockIcon, LeafIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, gradients, makeStyles } from '@/ui/theme';

type Draft = { cue: string | null; custom: string; time: string | null };
const OTHER = '__other__';

/**
 * Onboarding 3 «خطتك» (D-Onb3, F01 screen 3): every prayer the user already prays becomes a focus
 * prayer (awake limb, D64). Each one needs an if-then cue and a time inside its window (D65)
 * before «التالي» is enabled — or the user turns on «كل الصلوات في وقتها» (AT_TIME, D134): no cue, no custom time,
 * the prayer-time card is the reminder, and «التالي» is enabled at once.
 */
export default function PlanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, digits } = useAppStore();
  const days = usePrayerStore((s) => s.days);
  const today = findDay(days, localDayKey(new Date()));
  const [now, setNow] = useState<Prayer[]>(['maghrib', 'isha']);
  const [drafts, setDrafts] = useState<Partial<Record<Prayer, Draft>>>({});
  const [atTime, setAtTime] = useState(false);
  const focus = suggestFocus(now);
  const name = (p: Prayer) => t(`prayers.${p}`);

  const toggle = (p: Prayer) => setNow((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  const draft = (p: Prayer): Draft => drafts[p] ?? { cue: CUES_FOR[p][0], custom: '', time: null };
  const update = (p: Prayer, d: Partial<Draft>) => setDrafts((cur) => ({ ...cur, [p]: { ...draft(p), ...d } }));
  /** The cue the user chose: a chip key, or their own words for «غير ذلك…». */
  const cueOf = (d: Draft) => (d.cue === OTHER ? d.custom.trim() : d.cue);
  const complete = (p: Prayer) => isPlanComplete(today, p, cueOf(draft(p)), draft(p).time);
  const canContinue = atTime || focus.every(complete);

  // «نبدأ بغصن واحد: …» / «نبدأ بغصنين: …» / «نبدأ بـ٣ أغصان: …» (all five: one sentence, below).
  let focusLead = t('plan.focusMany', {
    n: localizeDigits(focus.length, digits),
  });
  if (focus.length === 1) focusLead = t('plan.focusOne');
  if (focus.length === 2) focusLead = t('plan.focusTwo');
  const joiner = (i: number) => (i === focus.length - 1 ? t('plan.and') : t('plan.sep'));

  // The wheel clock of «خطتي» (one component, two places).
  const [timeFor, setTimeFor] = useState<Prayer | null>(null);
  const pickTime = (p: Prayer) => setTimeFor(p);

  const next = () => {
    if (!canContinue) return;
    saveAwake(focus);
    const anchors: Anchor[] = focus.map((p) =>
      atTime ? { prayer: p, cue: AT_TIME, time: null } : { prayer: p, cue: cueOf(draft(p)) ?? '', time: draft(p).time },
    );
    saveAnchors(anchors);
    void usePrayerStore.getState().refresh();
    setOnbStep('reminders');
    router.replace('/reminders');
  };

  const total = SETUP_STEPS.length;
  const n = stepIndex('plan') + 1;

  return (
    <ScreenBackground stars={false}>
      {/* The status bar area stays clear: content scrolls below it, not under it. */}
      <ScrollView style={{ marginTop: insets.top }} contentContainerStyle={[styles.body, { paddingTop: 24, paddingBottom: 30 + insets.bottom }]}>
        <View style={styles.header}>
          <AppText style={styles.step}>
            {t('onb.stepOf', {
              n: localizeDigits(n, digits),
              total: localizeDigits(total, digits),
            })}
          </AppText>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('plan.title')}
          </AppText>
          <AppText style={styles.sub}>{t('plan.sub')}</AppText>
        </View>

        {/* What «خطتك» is: the habit engine in plain words (D134). */}
        <View style={styles.desc}>
          <AppText style={styles.descTitle}>{t('plan.descTitle')}</AppText>
          <AppText style={styles.descText}>{t('plan.desc')}</AppText>
        </View>
        <View style={[styles.card, styles.toggleRow]}>
          <View style={styles.toggleText}>
            <AppText style={styles.h2}>{t('plan.atTime')}</AppText>
            <AppText style={styles.timeNote}>{t('plan.atTimeHint')}</AppText>
          </View>
          <Toggle value={atTime} onChange={setAtTime} label={t('plan.atTime')} />
        </View>

        <View style={styles.card}>
          <AppText style={styles.h2}>{t('plan.question')}</AppText>
          <View style={styles.chips}>
            {PRAYERS.map((p) => {
              const on = now.includes(p);
              return (
                <Pressable
                  key={p}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => toggle(p)}
                  style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
                >
                  {on ? (
                    <CheckText style={styles.chipTextOn} color={colors.textStrong} size={13}>
                      {`${name(p)} ✓`}
                    </CheckText>
                  ) : (
                    <AppText style={styles.chipText}>{name(p)}</AppText>
                  )}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.focusBox}>
            <LeafIcon color={colors.gold} size={20} />
            <AppText style={styles.focusText}>
              {focus.length === 5 ? (
                t('plan.focusAll')
              ) : (
                <>
                  {focusLead}
                  {focus.map((p, i) => (
                    <Fragment key={p}>
                      {i > 0 ? joiner(i) : null}
                      <AppText style={styles.gold}>{name(p)}</AppText>
                    </Fragment>
                  ))}
                </>
              )}
            </AppText>
          </View>
        </View>

        {atTime ? (
          <View style={[styles.card, styles.cardTight]}>
            <CheckText style={styles.atTimeTag} color={colors.leafGlow} size={14}>
              {t('plan.atTimeTag')}
            </CheckText>
            <AppText style={styles.timeNote}>
              {t('plan.atTimeOn', { prayers: focus.map((p, i) => (i === 0 ? '' : joiner(i)) + name(p)).join('') })}
            </AppText>
          </View>
        ) : null}

        {(atTime ? [] : focus).map((p) => {
          const d = draft(p);
          const valid = d.time && today ? isInWindow(today, p, d.time) : true;
          return (
            <View key={p} style={[styles.card, styles.cardTight]}>
              <AppText style={styles.h2}>{t('plan.when', { prayer: name(p) })}</AppText>
              <View style={styles.chips}>
                {CUES_FOR[p].map((c) => {
                  const on = d.cue === c;
                  return (
                    <Pressable
                      key={c}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => update(p, { cue: c })}
                      style={[styles.cue, !on && styles.chipOff]}
                    >
                      {on ? <LinearGradient colors={gradients.gold} style={styles.cueFill} /> : null}
                      <AppText style={on ? styles.cueTextOn : styles.chipText}>{t(`cue.${c}`)}</AppText>
                    </Pressable>
                  );
                })}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: d.cue === OTHER }}
                  onPress={() => update(p, { cue: OTHER })}
                  style={[styles.cue, d.cue !== OTHER && styles.otherChip]}
                >
                  {d.cue === OTHER ? <LinearGradient colors={gradients.gold} style={styles.cueFill} /> : null}
                  <AppText style={d.cue === OTHER ? styles.cueTextOn : styles.chipText}>{t('plan.other')}</AppText>
                </Pressable>
              </View>
              {d.cue === OTHER ? (
                <TextInput
                  value={d.custom}
                  onChangeText={(text) => update(p, { custom: text })}
                  placeholder={t('plan.otherPlaceholder')}
                  placeholderTextColor={colors.textFaint}
                  style={styles.input}
                />
              ) : null}
              {d.time ? (
                <View style={styles.timeRow}>
                  <Pressable accessibilityRole="button" onPress={() => pickTime(p)} style={styles.timeBadge}>
                    <ClockIcon color={colors.gold} />
                    <AppText style={styles.timeText}>{formatHM(d.time, language, digits)}</AppText>
                  </Pressable>
                  {valid ? (
                    <CheckText style={styles.timeNote} color={colors.textSubtle} size={12}>
                      {t('plan.inWindow', { prayer: name(p) })}
                    </CheckText>
                  ) : (
                    <AppText style={[styles.timeNote, styles.timeOut]}>{t('plan.outWindow', { prayer: name(p) })}</AppText>
                  )}
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => pickTime(p)} style={styles.addTime}>
                  <AppText style={styles.addTimeText}>{t('plan.addTime')}</AppText>
                </Pressable>
              )}
            </View>
          );
        })}

        <View style={styles.actions}>
          {canContinue ? null : <AppText style={styles.need}>{t('plan.needTimes')}</AppText>}
          <GoldButton label={t('onb.next')} onPress={next} disabled={!canContinue} />
        </View>
      </ScrollView>
      <TimeSheet
        prayer={timeFor}
        day={today}
        initial={timeFor ? (drafts[timeFor]?.time ?? null) : null}
        onClose={() => setTimeFor(null)}
        onSave={(hhmm) => {
          if (timeFor) update(timeFor, { time: hhmm });
          setTimeFor(null);
        }}
      />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    body: { flexGrow: 1, paddingHorizontal: 20, gap: 18 },
    header: { gap: 4 },
    step: { fontSize: 13, lineHeight: 20, color: colors.gold },
    title: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 42,
      color: colors.textStrong,
    },
    sub: { fontSize: 15, lineHeight: 25.5, color: colors.textMuted },
    card: {
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
      padding: 16,
      gap: 12,
    },
    cardTight: { gap: 10 },
    h2: {
      fontFamily: fonts.semibold,
      fontSize: 17,
      lineHeight: 26,
      color: colors.text,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      height: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      justifyContent: 'center',
    },
    chipOff: { borderWidth: 1, borderColor: 'rgba(169,181,174,0.35)' },
    chipOn: {
      borderWidth: 1,
      borderColor: colors.leaf,
      backgroundColor: 'rgba(95,176,138,0.22)',
    },
    chipText: { fontSize: 15, lineHeight: 22, color: '#DCE3DE' },
    chipTextOn: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
    focusBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 16,
      backgroundColor: 'rgba(240,207,133,0.08)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.25)',
    },
    focusText: { flex: 1, fontSize: 15, lineHeight: 24 },
    gold: { fontFamily: fonts.bold, color: colors.gold },
    cue: {
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    cueFill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
    cueTextOn: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 22,
      color: colors.onGold,
    },
    otherChip: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: 'rgba(169,181,174,0.45)',
    },
    input: {
      height: 48,
      borderRadius: 14,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: colors.borderMuted,
      color: colors.text,
      fontFamily: fonts.regular,
      fontSize: 15,
      textAlign: 'auto',
    },
    addTime: {
      alignSelf: 'flex-start',
      height: 44,
      paddingHorizontal: 12,
      borderRadius: 22,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: 'rgba(240,207,133,0.8)',
      justifyContent: 'center',
    },
    addTimeText: { fontSize: 15, lineHeight: 22, color: colors.gold },
    timeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flexWrap: 'wrap',
    },
    timeBadge: {
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.6)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    timeText: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.gold,
    },
    timeNote: { fontSize: 13, lineHeight: 20.8, color: colors.textSubtle },
    timeOut: { color: colors.qadaText },
    need: {
      fontSize: 13,
      lineHeight: 22,
      textAlign: 'center',
      color: colors.qadaText,
    },
    actions: { marginTop: 'auto', gap: 10 },
    desc: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.35)',
      backgroundColor: 'rgba(143,211,174,0.07)',
      padding: 14,
      gap: 4,
    },
    descTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 24, color: colors.text },
    descText: { fontSize: 14, lineHeight: 23, color: colors.textMuted },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    toggleText: { flex: 1, gap: 2 },
    atTimeTag: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 24, color: colors.leafGlow },
  }),
);
