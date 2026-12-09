import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { getAzkarProgress } from '@/features/azkar/azkarRepo';
import { doneCount } from '@/features/azkar/progress';
import { EVENING, MORNING } from '@/features/azkar/text';
import { dayInfo, timeline } from '@/features/calendar/events';
import { calendarShift } from '@/features/calendar/remindRepo';
import { LIBRARY_OCCASIONS } from '@/features/dua/occasions';
import { ITEMS } from '@/features/hadith/heenIndex';
import { azkarNow, azkarTimeOf, kahfNow } from '@/features/more/now';
import { compassIndex, qiblaBearing } from '@/features/qibla/bearing';
import { TOTAL_AYAT } from '@/features/quran/mushaf';
import { SURAHS } from '@/features/quran/content';
import { currentKhatma, loadFullPosition, seenKeys } from '@/features/quran/readingRepo';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { useCalFormat } from '@/ui/components/calendar/useCalFormat';
import { FruitBead } from '@/ui/components/FruitBead';
import { BookIcon, DuaIcon, ForwardIcon, HadithIcon, LeafIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { SurahVine } from '@/ui/components/SurahVine';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

/** The three occasions shown on the library card. */
const CHIPS = ['travel', 'distress', 'forgiveness'];
const dayDiff = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00`) - Date.parse(`${from}T12:00:00`)) / 86_400_000);

/** Everything the page reads, taken once per visit (nothing here runs on a timer). */
const snapshot = () => {
  const now = new Date();
  const day = localDayKey(now);
  const p = getAzkarProgress(day);
  const n = currentKhatma();
  const shift = calendarShift();
  return {
    hour: now.getHours(),
    weekday: now.getDay(),
    day,
    left: { morning: MORNING.length - doneCount(p.morning, MORNING), evening: EVENING.length - doneCount(p.evening, EVENING) },
    position: loadFullPosition(),
    seen: seenKeys(n).size,
    khatma: n,
    hijri: dayInfo(day, shift)?.hijri ?? null,
    next: timeline(day, 1, shift, 90)[0] ?? null,
  };
};

function Ring({ done, total, color, children }: { done: number; total: number; color: string; children: ReactNode }) {
  const c = 2 * Math.PI * 19;
  return (
    <View style={styles.ring}>
      <Svg width={46} height={46} viewBox="0 0 46 46" style={StyleSheet.absoluteFill}>
        <Circle cx={23} cy={23} r={19} fill="none" stroke={colors.borderMuted} strokeWidth={3.5} />
        {done > 0 ? (
          <Circle cx={23} cy={23} r={19} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={`${(c * done) / total} ${c}`} transform="rotate(-90 23 23)" />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/** A still compass: the needle points to the qibla of the saved city. The live one is on the Qibla screen. */
function MiniCompass({ bearing }: { bearing: number | null }) {
  return (
    <Svg width={46} height={46} viewBox="0 0 46 46">
      <Circle cx={23} cy={23} r={21} fill="none" stroke={colors.borderMuted} strokeWidth={1.2} />
      <Circle cx={23} cy={23} r={16} fill="none" stroke={colors.borderMuted} strokeWidth={0.8} strokeDasharray="1 4" />
      <Path d="M23 6l4.5 17h-9z" fill={colors.gold} transform={`rotate(${bearing ?? 0} 23 23)`} />
      <Path d="M23 40l-4.5-17h9z" fill={colors.borderMuted} transform={`rotate(${bearing ?? 0} 23 23)`} />
      <Circle cx={23} cy={23} r={2.2} fill={colors.textStrong} />
    </Svg>
  );
}

/**
 * «البستان» (design §٤٣, §٤٧): the third tab. «تابع القراءة» with the khatma's vine (al-Kahf inside it on Friday), then four
 * large cards: azkar, hadith and duas, qibla, calendar. What fits the time lights up on its own card. Nothing moves here.
 */
export default function OrchardScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const place = usePrayerStore((s) => s.place);
  const f = useCalFormat();
  const [s, setS] = useState(snapshot);
  useFocusEffect(useCallback(() => setS(snapshot()), []));

  const num = (n: number) => localizeDigits(n, digits);
  const go = (href: string) => router.push(href as Href);
  const surah = s.position ? (language === 'ar' ? SURAHS[s.position.surah - 1].ar : SURAHS[s.position.surah - 1].en) : '';

  const lit = azkarNow(s.hour, s.left);
  const time = azkarTimeOf(s.hour);
  const shown = time ?? 'morning';
  const total = shown === 'morning' ? MORNING.length : EVENING.length;
  const done = total - s.left[shown];
  const azkarMeta = lit
    ? t(`more2.azkarLeft_${lit}`, { n: num(s.left[lit]) })
    : time
      ? t(`more2.azkarDone_${time}`)
      : `${s.left.morning ? t('more2.azkarMid_morning', { n: num(s.left.morning) }) : t('more2.azkarDone_morning')} · ${t('more2.azkarLater')}`;

  const bearing = place ? qiblaBearing(place.lat, place.lng) : null;
  const qiblaMeta = bearing === null ? t('more2.qiblaMeta') : t('more2.qiblaDir', { deg: num(Math.round(bearing)), dir: t(`qibla.dir${compassIndex(bearing)}`) });

  let nextMeta = '';
  if (s.next) {
    const n = dayDiff(s.day, s.next.date);
    const key = n <= 0 ? 'nextToday' : n === 1 ? 'nextOne' : n === 2 ? 'nextTwo' : n <= 10 ? 'nextFew' : 'nextIn';
    nextMeta = t(`more2.${key}`, { name: t(s.next.nameKey), n: num(n) });
  }

  const card = (key: string, href: string, meta: string, art: ReactNode, on = false, extra: ReactNode = null) => (
    <Pressable key={key} accessibilityRole="link" accessibilityLabel={`${t(`more2.tile_${key}`)}. ${meta}`} onPress={() => go(href)} style={[styles.card, on && styles.cardNow]}>
      {on ? <AppText style={styles.nowTag}>{t('more2.now')}</AppText> : null}
      <View style={styles.art}>{art}</View>
      <AppText style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
        {t(`more2.tile_${key}`)}
      </AppText>
      <AppText style={styles.meta} numberOfLines={2}>
        {meta}
      </AppText>
      {extra}
    </Pressable>
  );

  return (
    <ScreenBackground>
      <SafeAreaView edges={['top']} style={styles.safe}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 96 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('more2.title')}
          </AppText>

          <View style={styles.hero}>
            <Pressable
              accessibilityRole="button"
              onPress={() => (s.position ? router.push({ pathname: '/mushaf/[surah]', params: { surah: String(s.position.surah), ayah: String(s.position.ayah) } }) : go('/mushaf'))}
              style={styles.heroMain}
            >
              <View style={styles.heroTop}>
                <FruitBead tint={colors.gold}>
                  <BookIcon size={18} color={colors.gold} />
                </FruitBead>
                <View style={styles.flex}>
                  <AppText style={styles.heroLabel}>{t(s.position ? 'more2.continue' : 'more2.startReading')}</AppText>
                  {s.position ? <AppText style={styles.heroAt}>{t('mushaf.position', { surah, ayah: num(s.position.ayah) })}</AppText> : null}
                </View>
                <View style={styles.goBtn}>
                  <AppText style={styles.goText}>{t('more2.go')}</AppText>
                </View>
              </View>
              <SurahVine fraction={s.seen / TOTAL_AYAT} />
            </Pressable>
            <View style={styles.heroBottom}>
              <AppText style={styles.heroMeta}>{t('more2.khatma', { n: num(s.khatma), p: num(Math.floor((s.seen / TOTAL_AYAT) * 100)) })}</AppText>
              <Pressable accessibilityRole="link" hitSlop={12} onPress={() => go('/mushaf')} style={styles.full}>
                <AppText style={styles.fullText}>{t('more2.fullQuran')}</AppText>
                <ForwardIcon size={14} color={colors.gold} />
              </Pressable>
            </View>
            {kahfNow(s.hour, s.weekday) ? (
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/mushaf/[surah]', params: { surah: '18', ayah: '1' } })} style={styles.kahf}>
                <AppText style={[styles.kahfText, styles.flex]}>{t('more2.kahf')}</AppText>
                <View style={styles.readBtn}>
                  <AppText style={styles.readText}>{t('more2.read')}</AppText>
                </View>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.grid}>
            {card(
              'azkar',
              lit ? `/azkar?time=${lit}` : '/azkar',
              azkarMeta,
              <>
                <Ring done={done} total={total} color={lit ? colors.gold : colors.leafLight}>
                  <AppText style={styles.ringNum}>{num(done)}</AppText>
                </Ring>
                <FruitBead tint="#8FD3AE">
                  <LeafIcon size={18} color={colors.leafLight} />
                </FruitBead>
              </>,
              !!lit,
            )}
            {card(
              'library',
              '/hadith',
              t('more2.libraryMeta', { h: num(ITEMS.length), d: num(LIBRARY_OCCASIONS.length) }),
              <>
                <FruitBead tint="#E8B46A">
                  <HadithIcon size={18} color="#E8B46A" />
                </FruitBead>
                <FruitBead tint="#F4B6A8">
                  <DuaIcon size={18} color="#F4B6A8" />
                </FruitBead>
              </>,
              false,
              <View style={styles.chips}>
                {LIBRARY_OCCASIONS.filter((o) => CHIPS.includes(o.id)).map((o) => (
                  <AppText key={o.id} style={styles.chip}>
                    {language === 'en' ? o.en : o.ar}
                  </AppText>
                ))}
              </View>,
            )}
            {card('qibla', '/qibla', qiblaMeta, <MiniCompass bearing={bearing} />)}
            {card(
              'calendar',
              '/calendar',
              nextMeta,
              s.hijri ? (
                <View style={styles.date}>
                  <AppText style={styles.dateDay}>{num(s.hijri.day)}</AppText>
                  <AppText style={styles.dateMonth} numberOfLines={2}>
                    {f.hijri[s.hijri.month - 1]}
                  </AppText>
                </View>
              ) : null,
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1 },
    flex: { flex: 1 },
    scroll: { paddingHorizontal: 16, paddingTop: 18, gap: 14 },
    title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 38, color: colors.textStrong, paddingHorizontal: 4 },
    hero: { padding: 14, gap: 8, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(240,207,133,0.35)', backgroundColor: 'rgba(240,207,133,0.07)' },
    heroMain: { gap: 10 },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    heroLabel: { fontSize: 13, lineHeight: 20, color: colors.gold },
    heroAt: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 27, color: colors.textStrong },
    goBtn: { minHeight: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
    goText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onGold },
    heroBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    heroMeta: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    full: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    fullText: { fontSize: 12.5, lineHeight: 19, color: colors.gold },
    kahf: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 10 },
    kahfText: { fontSize: 14, lineHeight: 22, color: colors.text },
    readBtn: { minHeight: 32, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
    readText: { fontFamily: fonts.bold, fontSize: 13, color: colors.onGold },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    card: { width: '47%', flexGrow: 1, minHeight: 166, padding: 14, gap: 4, borderRadius: 22, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    cardNow: { borderColor: lc('#F0CF85'), backgroundColor: 'rgba(240,207,133,0.08)' },
    nowTag: { position: 'absolute', top: 10, end: 10, overflow: 'hidden', paddingHorizontal: 10, borderRadius: 10, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 20, color: colors.onGold, backgroundColor: colors.goldLight },
    art: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginBottom: 'auto' },
    ring: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
    ringNum: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.textStrong },
    name: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 25, color: colors.textStrong, marginTop: 8 },
    meta: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 2 },
    chip: { overflow: 'hidden', paddingHorizontal: 7, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(244,182,168,0.45)', fontSize: 10.5, lineHeight: 17, color: colors.textMuted },
    date: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    dateDay: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 46, color: lc('#B8C4F0') },
    dateMonth: { flexShrink: 1, fontSize: 12, lineHeight: 17, color: lc('#B8C4F0') },
  }),
);
