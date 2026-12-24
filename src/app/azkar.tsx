import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { defaultAzkarTime, type AzkarTime } from '@/features/azkar/azkar';
import { getAzkarProgress, recordAzkarDone, setAzkarProgress } from '@/features/azkar/azkarRepo';
import { allDone, bump, completeAll, countOf, doneCount, isDone, resetItem, type Progress } from '@/features/azkar/progress';
import { itemName, itemParts, listFor } from '@/features/azkar/text';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useMotionStore } from '@/state/motionStore';
import { AppText } from '@/ui/components/AppText';
import { BeadCounter } from '@/ui/components/azkar/BeadCounter';
import { CheckIcon, CrescentIcon, SunIcon } from '@/ui/components/Icons';
import { useSideways } from '@/ui/components/prayerCard/CardFrame';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fixed, fonts, lc, makeStyles } from '@/ui/theme';

/**
 * «الأذكار» (M12, redesigned D138): morning / evening tabs on a soft dawn or night glow; each item with its name
 * (Quran items by surah and ayah) and a gold repeat badge; the three surahs shown apart with a ۞ between; in English
 * the Arabic stays and its meaning follows. Counting (design §٣٨ A, the misbaha): tap an item to count it, long press to
 * start it again; a quiet docked footer shows the progress and «قرأتها كلها»; a finished list is recorded once and
 * becomes a dew drop (morning) or a firefly light (evening) on the tree.
 */
export default function AzkarScreen() {
  const { t, i18n } = useTranslation();
  const { language, digits } = useAppStore();
  const haptics = useMotionStore((s) => !s.reduceSwitch);
  const { time } = useLocalSearchParams<{ time?: string }>();
  const [which, setWhich] = useState<AzkarTime>(() => (time === 'evening' || time === 'morning' ? time : defaultAzkarTime(new Date())));
  const scroll = useRef<ScrollViewInstance>(null);
  // Sideways: the tabs join the title and the list takes two columns.
  const side = useSideways();
  const named = (id: string) => (i18n.exists(`azkar.name_${id}`) ? t(`azkar.name_${id}`) : null);
  const show = (w: AzkarTime) => {
    setWhich(w);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  // Today's counts for both lists, saved a moment after the last tap.
  const [day] = useState(() => localDayKey(new Date()));
  const [progress, setProgress] = useState<Progress>(() => getAzkarProgress(day));
  const latest = useRef(progress);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const change = useCallback((update: (p: Progress) => Progress) => {
    const next = update(latest.current);
    latest.current = next;
    setProgress(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setAzkarProgress(latest.current), 400);
  }, []);
  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        setAzkarProgress(latest.current);
      }
    },
    [],
  );
  const items = listFor(which);
  const counts = progress[which];
  const finished = allDone(counts, items);
  // A finished list is recorded once (the tree shows it); recording again is harmless.
  useEffect(() => {
    if (!finished) return;
    recordAzkarDone(day, which);
    if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [finished, day, which, haptics]);
  const tap = (item: (typeof items)[number]) => {
    if (isDone(counts, item)) return;
    if (haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    change((p) => ({ ...p, [which]: bump(p[which], item) }));
  };
  const total = items.length;
  const doneN = doneCount(counts, items);
  const L = (n: number) => localizeDigits(n, digits);

  const glow = which === 'morning' ? ['rgba(240,207,133,0.20)', 'rgba(240,207,133,0)'] : ['rgba(130,160,230,0.18)', 'rgba(130,160,230,0)'];

  return (
    <ScreenBackground stars={which === 'evening'} wide={side}>
      <LinearGradient colors={glow as [string, string]} style={styles.glow} pointerEvents="none" />
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={side ? styles.sideHead : styles.upright}>
        <ScreenHeader title={t('azkar.screenTitle')} backLabel={t('common.back')} />
        <View style={[styles.tabs, side && styles.flex]} accessibilityRole="tablist">
          {(['morning', 'evening'] as const).map((w) => {
            const on = w === which;
            const evening = w === 'evening';
            const ink = on ? (evening ? fixed('#E6EBFF') : colors.onGold) : colors.textMuted;
            return (
              <Pressable
                key={w}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => show(w)}
                style={[styles.tab, on && (evening ? styles.tabOnEvening : styles.tabOnMorning)]}
              >
                {evening ? <CrescentIcon color={ink} size={16} /> : <SunIcon color={ink} size={16} />}
                <AppText style={[styles.tabText, { color: ink }, on && styles.tabTextOn]}>{t(evening ? 'azkar.tabEvening' : 'azkar.tabMorning')}</AppText>
              </Pressable>
            );
          })}
        </View>
        </View>
        {side ? null : (
        <View style={styles.subRow}>
          <View style={styles.pill} accessibilityLabel={t('azkar.ofCount', { n: L(doneN), m: L(total) })}>
            <AppText style={styles.pillText}>{t('azkar.ofCount', { n: L(doneN), m: L(total) })}</AppText>
          </View>
          <AppText style={styles.sub}>{t(which === 'morning' ? 'azkar.subMorning' : 'azkar.subEvening')}</AppText>
        </View>
        )}

        <ScrollView ref={scroll} contentContainerStyle={[styles.scroll, side && styles.cols]}>
          {items.map((item) => {
            const name = itemName(item, language, digits, named);
            const arParts = itemParts(item, 'ar');
            const enParts = language === 'en' ? itemParts(item, 'en') : [];
            const n = countOf(counts, item.id);
            const itemDone = n >= item.repeat;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={t('azkar.countA11y', { n: L(n), m: L(item.repeat) })}
                onPress={() => tap(item)}
                onLongPress={() => change((p) => ({ ...p, [which]: resetItem(p[which], item.id) }))}
                delayLongPress={500}
                style={[styles.box, side && styles.half, itemDone && styles.boxDone]}
              >
                <View style={styles.top}>
                  {name ? (
                    <AppText style={styles.name} numberOfLines={1}>
                      {name}
                    </AppText>
                  ) : (
                    <View style={styles.flex} />
                  )}
                  <BeadCounter n={n} total={item.repeat} digits={digits} />
                </View>
                {arParts.map((part, i) => (
                  <Fragment key={i}>
                    {i > 0 ? <AppText style={styles.orn}>۞</AppText> : null}
                    <AppText style={[styles.text, item.q && styles.quran]}>{part}</AppText>
                    {enParts[i] ? <AppText style={styles.meaning}>{enParts[i]}</AppText> : null}
                  </Fragment>
                ))}
                <View style={styles.bottom}>
                  <AppText style={styles.meta}>{item.src[language]}</AppText>
                  {itemDone ? (
                    <View style={styles.doneChip}>
                      <CheckIcon color={colors.gold} size={12} />
                      <AppText style={styles.doneText}>{t('azkar.doneChip')}</AppText>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={[styles.footer, finished && styles.footerDone]}>
          <View style={styles.ring}>
            <Svg width={46} height={46} viewBox="0 0 46 46" style={styles.ringSvg}>
              <Circle cx={23} cy={23} r={19} fill="none" stroke={lc('rgba(240,207,133,0.25)')} strokeWidth={3} />
              <Circle
                cx={23}
                cy={23}
                r={19}
                fill="none"
                stroke={colors.gold}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray={`${(2 * Math.PI * 19 * (total ? doneN / total : 0)).toFixed(1)} 200`}
                transform="rotate(-90 23 23)"
              />
            </Svg>
            {finished ? <CheckIcon color={colors.gold} size={18} /> : <AppText style={styles.ringText}>{L(doneN)}</AppText>}
          </View>
          <View style={styles.footerText}>
            <AppText style={styles.footerTitle}>
              {t(
                finished ? (which === 'morning' ? 'azkar.finishedMorning' : 'azkar.finishedEvening') : which === 'morning' ? 'azkar.morning' : 'azkar.evening',
              )}
            </AppText>
            <AppText style={styles.footerSub} numberOfLines={2}>
              {finished
                ? t(which === 'morning' ? 'azkar.dewNote' : 'azkar.fireflyNote')
                : `${t('azkar.ofCount', { n: L(doneN), m: L(total) })} · ${t('azkar.tapHint')}`}
            </AppText>
          </View>
          {finished ? null : (
            <Pressable accessibilityRole="button" onPress={() => change((p) => ({ ...p, [which]: completeAll(items) }))} style={styles.readAll}>
              <AppText style={styles.readAllText}>{t('azkar.readAll')}</AppText>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 260 },
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 10 },
    tabs: {
      flexDirection: 'row',
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.35)',
      backgroundColor: colors.glass,
      overflow: 'hidden',
    },
    tab: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    tabOnMorning: { backgroundColor: colors.gold },
    tabOnEvening: { backgroundColor: fixed('#2E3B66') },
    tabText: { fontSize: 15, lineHeight: 22 },
    tabTextOn: { fontFamily: fonts.bold },
    subRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    sub: { flex: 1, fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    pill: { borderRadius: 12, borderWidth: 1, borderColor: 'rgba(240,207,133,0.55)', paddingHorizontal: 10, paddingVertical: 1 },
    pillText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 19, color: colors.gold },
    flex: { flex: 1 },
    scroll: { gap: 12, paddingBottom: 12 },
    upright: { gap: 10 },
    sideHead: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    cols: { flexDirection: 'row', flexWrap: 'wrap' },
    half: { width: '48.5%' },
    box: { borderRadius: 18, borderWidth: 1, borderColor: 'rgba(169,181,174,0.2)', backgroundColor: colors.glass, padding: 14, gap: 8 },
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    boxDone: { opacity: 0.6 },
    bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    doneChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    doneText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, color: colors.gold },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.25)',
      backgroundColor: colors.glass,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginBottom: 4,
    },
    footerDone: { borderColor: 'rgba(240,207,133,0.6)', backgroundColor: 'rgba(240,207,133,0.12)' },
    ring: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
    ringSvg: { position: 'absolute' },
    ringText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.gold },
    footerText: { flex: 1, gap: 1 },
    footerTitle: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
    footerSub: { fontSize: 11.5, lineHeight: 17, color: colors.textSubtle },
    readAll: {
      minHeight: 36,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.6)',
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    readAllText: { fontSize: 12.5, lineHeight: 18, color: colors.gold },
    name: {
      flexShrink: 1,
      fontSize: 12,
      lineHeight: 18,
      color: colors.leafGlow,
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.4)',
      borderRadius: 10,
      paddingHorizontal: 8,
    },
    repeat: {
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.6)',
      backgroundColor: 'rgba(240,207,133,0.1)',
      paddingHorizontal: 9,
    },
    repeatText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 19, color: colors.gold },
    text: { fontSize: 18, lineHeight: 34, color: colors.text, writingDirection: 'rtl' },
    quran: { fontFamily: fonts.quran, fontSize: 24, lineHeight: 44 },
    orn: { textAlign: 'center', fontSize: 14, lineHeight: 20, color: colors.gold },
    meaning: { fontSize: 14, lineHeight: 22, color: colors.textMuted },
    meta: { fontSize: 12.5, lineHeight: 20, color: colors.textSubtle },
    otherLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
    otherText: { fontSize: 14, lineHeight: 22, color: colors.gold },
  }),
);
