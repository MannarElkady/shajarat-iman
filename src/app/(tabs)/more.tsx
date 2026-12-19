import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { memo, useCallback, useEffect, useState, type ReactNode } from 'react';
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
import { getHadith, type HeenRecord } from '@/features/hadith/heen';
import { getCategory, ITEMS } from '@/features/hadith/heenIndex';
import { isSaved, toggleSaved } from '@/features/hadith/saved';
import { hadithOfDay } from '@/features/hadith/today';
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
import { BookIcon, BookmarkIcon, DuaIcon, ForwardIcon, HadithIcon } from '@/ui/components/Icons';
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
          <Circle
            cx={23}
            cy={23}
            r={19}
            fill="none"
            stroke={color}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeDasharray={`${(c * done) / total} ${c}`}
            transform="rotate(-90 23 23)"
          />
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
/**
 * «الحديث والأدعية» (D172, design §٥٥): the one door for hadith and duas on this page. Its head opens the library; inside it
 * «حديث اليوم» word for word (4 lines, a fixed height so the page never jumps), save, «اقرأ الشرح» (its page, which carries the HadeethEnc credit); then the
 * occasions, each opening its duas.
 */
const HadithDoor = memo(function HadithDoor({ day, language, num }: { day: string; language: string; num: (n: number) => string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const item = hadithOfDay(day);
  const [rec, setRec] = useState<HeenRecord | null>(null);
  const [saved, setSaved] = useState(() => isSaved(item.id));
  const [long, setLong] = useState(false);
  useEffect(() => {
    let live = true;
    void getHadith(item.id).then((r) => live && setRec(r));
    return () => {
      live = false;
    };
  }, [item.id]);
  // Saved or unsaved on the hadith page meanwhile: read again on every visit.
  useFocusEffect(useCallback(() => setSaved(isSaved(item.id)), [item.id]));
  const en = language === 'en' && rec?.en?.x ? rec.en : null;
  // Until the record is read (a few ms), the index title stands in.
  const text = rec ? (en ? en.x : rec.x) : language === 'en' ? item.en : item.ar;
  const topic = item.cats[0] ? getCategory(item.cats[0]) : undefined;
  const meta = [topic ? (language === 'en' ? topic.en : topic.ar) : '', rec ? (en ? en.k : rec.k) : ''].filter(Boolean).join(' · ');
  const openHadith = () => router.push({ pathname: '/hadith/h/[id]', params: { id: item.id } });
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={t('more2.tile_library')} onPress={() => router.push('/hadith' as Href)} style={styles.door}>
      <View style={styles.doorHead}>
        <View style={styles.beads}>
          <FruitBead tint="#E8B46A" size={36}>
            <HadithIcon size={16} color={lc('#E8B46A')} />
          </FruitBead>
          <FruitBead tint="#F4B6A8" size={36}>
            <DuaIcon size={16} color={lc('#F4B6A8')} />
          </FruitBead>
        </View>
        <View style={styles.flex}>
          <AppText style={styles.doorTitle} numberOfLines={1}>
            {t('more2.tile_library')}
          </AppText>
          <AppText style={styles.meta} numberOfLines={1}>
            {t('more2.libraryMeta', { h: num(ITEMS.length), d: num(LIBRARY_OCCASIONS.length) })}
          </AppText>
        </View>
        <View style={styles.full}>
          <AppText style={styles.fullText}>{t('dailyHadith.library')}</AppText>
          <ForwardIcon size={14} color={colors.gold} />
        </View>
      </View>

      <Pressable accessibilityRole="link" accessibilityLabel={`${t('dailyHadith.title')}. ${text}`} onPress={openHadith} style={styles.today}>
        <View style={styles.todayHead}>
          <AppText style={styles.todayLabel}>{t('dailyHadith.title')}</AppText>
          <AppText style={[styles.meta, styles.flex]} numberOfLines={1}>
            {meta}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(saved ? 'dailyHadith.saved' : 'dailyHadith.save')}
            accessibilityState={{ selected: saved }}
            hitSlop={8}
            onPress={() => setSaved(toggleSaved(item.id))}
            style={[styles.save, saved && styles.saveOn]}
          >
            <BookmarkIcon size={15} color={saved ? colors.onGold : colors.textMuted} />
          </Pressable>
        </View>
        <View>
          <AppText style={styles.todayText} numberOfLines={4}>
            {text}
          </AppText>
          {/* Measures the whole text once (unseen) to tell whether it was cut. */}
          <AppText
            style={[styles.todayText, styles.measure]}
            onTextLayout={(e) => setLong(e.nativeEvent.lines.length > 4)}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            {text}
          </AppText>
        </View>
        <View style={styles.todayFoot}>
          <View style={styles.readBtn}>
            <AppText style={styles.readText}>{t(long ? 'dailyHadith.readFull' : 'dailyHadith.read')}</AppText>
          </View>
        </View>
      </Pressable>

      <View style={styles.chips}>
        <AppText style={styles.meta}>{t('dailyHadith.duas')}</AppText>
        {LIBRARY_OCCASIONS.filter((o) => CHIPS.includes(o.id)).map((o) => (
          <Pressable
            key={o.id}
            accessibilityRole="link"
            hitSlop={6}
            onPress={() => router.push({ pathname: '/dua/[id]', params: { id: o.id } })}
            style={styles.chip}
          >
            <AppText style={styles.chipText}>{language === 'en' ? o.en : o.ar}</AppText>
          </Pressable>
        ))}
      </View>
    </Pressable>
  );
});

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
  const qiblaMeta =
    bearing === null ? t('more2.qiblaMeta') : t('more2.qiblaDir', { deg: num(Math.round(bearing)), dir: t(`qibla.dir${compassIndex(bearing)}`) });

  let nextMeta = '';
  if (s.next) {
    const n = dayDiff(s.day, s.next.date);
    const key = n <= 0 ? 'nextToday' : n === 1 ? 'nextOne' : n === 2 ? 'nextTwo' : n <= 10 ? 'nextFew' : 'nextIn';
    nextMeta = t(`more2.${key}`, { name: t(s.next.nameKey), n: num(n) });
  }

  const card = (key: string, href: string, meta: string, art: ReactNode, on = false) => (
    <Pressable
      key={key}
      accessibilityRole="link"
      accessibilityLabel={`${t(`more2.tile_${key}`)}. ${meta}`}
      onPress={() => go(href)}
      style={[styles.card, on && styles.cardNow]}
    >
      {on ? <AppText style={styles.nowTag}>{t('more2.now')}</AppText> : null}
      <View style={styles.art}>{art}</View>
      <AppText style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
        {t(`more2.tile_${key}`)}
      </AppText>
      <AppText style={styles.meta} numberOfLines={2}>
        {meta}
      </AppText>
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
              onPress={() =>
                s.position
                  ? router.push({ pathname: '/mushaf/[surah]', params: { surah: String(s.position.surah), ayah: String(s.position.ayah) } })
                  : go('/mushaf')
              }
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
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push({ pathname: '/mushaf/[surah]', params: { surah: '18', ayah: '1' } })}
                style={styles.kahf}
              >
                <AppText style={[styles.kahfText, styles.flex]}>{t('more2.kahf')}</AppText>
                <View style={styles.readBtn}>
                  <AppText style={styles.readText}>{t('more2.read')}</AppText>
                </View>
              </Pressable>
            ) : null}
          </View>

          <HadithDoor key={s.day} day={s.day} language={language} num={num} />

          {/* The three tools in one row (D172, §٥٥): the azkar ring (gold with «الآن» in its time), the compass, the date. */}
          <View style={styles.tools}>
            {card(
              'azkar',
              lit ? `/azkar?time=${lit}` : '/azkar',
              azkarMeta,
              <Ring done={done} total={total} color={lit ? colors.gold : colors.leafLight}>
                <AppText style={styles.ringNum}>{num(done)}</AppText>
              </Ring>,
              !!lit,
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
    tools: { flexDirection: 'row', gap: 10 },
    card: {
      flex: 1,
      minWidth: 0,
      minHeight: 150,
      padding: 12,
      gap: 3,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.borderMuted,
      backgroundColor: colors.glass,
    },
    door: { padding: 14, gap: 12, borderRadius: 24, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    doorHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    beads: { flexDirection: 'row', gap: 6 },
    doorTitle: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 26, color: colors.textStrong },
    today: { padding: 12, gap: 6, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(232,180,106,0.32)', backgroundColor: 'rgba(232,180,106,0.07)' },
    todayHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    todayLabel: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 22, color: lc('#E8B46A') },
    save: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, alignItems: 'center', justifyContent: 'center' },
    saveOn: { backgroundColor: colors.goldLight, borderColor: colors.goldLight },
    todayText: { fontSize: 15, lineHeight: 26, height: 104, color: colors.text },
    measure: { position: 'absolute', top: 0, start: 0, end: 0, height: undefined, opacity: 0 },
    todayFoot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    chipText: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
    cardNow: { borderColor: lc('#F0CF85'), backgroundColor: 'rgba(240,207,133,0.08)' },
    nowTag: {
      position: 'absolute',
      top: 10,
      end: 10,
      overflow: 'hidden',
      paddingHorizontal: 10,
      borderRadius: 10,
      fontFamily: fonts.bold,
      fontSize: 11.5,
      lineHeight: 20,
      color: colors.onGold,
      backgroundColor: colors.goldLight,
    },
    art: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginBottom: 'auto' },
    ring: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
    ringNum: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.textStrong },
    name: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 25, color: colors.textStrong, marginTop: 6 },
    meta: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    chip: { minHeight: 30, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(244,182,168,0.45)' },
    date: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    dateDay: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 46, color: lc('#B8C4F0') },
    dateMonth: { flexShrink: 1, fontSize: 12, lineHeight: 17, color: lc('#B8C4F0') },
  }),
);
