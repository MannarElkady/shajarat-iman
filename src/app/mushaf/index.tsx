import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { JUZ_STARTS, SURAHS } from '@/features/quran/content';
import { juzOf, type AyahRef } from '@/features/quran/mushaf';
import { surahFraction } from '@/features/quran/progress';
import { hasVirtue } from '@/features/quran/virtues';
import { ensureIndex, highlight, searchQuran, type AyahHit, type SearchResult } from '@/features/quran/search';
import { currentKhatma, loadFullPosition, seenKeys } from '@/features/quran/readingRepo';
import { ramadanState } from '@/features/ramadan/ramadan';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';
import { localDayKey } from '@/lib/dates';
import { unitsInSurah } from '@/features/story/units';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GlassIconButton } from '@/ui/components/GlassIconButton';
import { BackIcon, BookIcon, ForwardIcon, SearchIcon } from '@/ui/components/Icons';
import { KhatmaCard } from '@/ui/components/KhatmaCard';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { colors, fonts, makeStyles, lc } from '@/ui/theme';

/** A thin gold ring around a surah's number, filled by how much of it is recorded (like the prayer ring). */
function ProgressRing({ fraction }: { fraction: number }) {
  const R = 19;
  const C = 2 * Math.PI * R;
  return (
    <Svg width={42} height={42} style={styles.ring} pointerEvents="none">
      <Circle cx={21} cy={21} r={R} stroke={lc('rgba(240,207,133,0.18)')} strokeWidth={2.2} fill="none" />
      <Circle
        cx={21}
        cy={21}
        r={R}
        stroke={lc('#F0CF85')}
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${C * Math.min(1, fraction)} ${C}`}
        transform="rotate(-90 21 21)"
      />
    </Svg>
  );
}

const load = () => {
  const n = currentKhatma();
  return { position: loadFullPosition(), khatma: n, seen: seenKeys(n) };
};

/** The Quran space (F11, D-Mushaf): continue, surahs or juz, and the khatma path. Never gated. */
export default function MushafScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits } = useAppStore();
  const [tab, setTab] = useState<'surahs' | 'juz'>('surahs');
  const [state, setState] = useState(load);
  useFocusEffect(useCallback(() => setState(load()), []));

  // Search (design §٣٩): surah names and numbers, and the words of any ayah; the index builds on the first search.
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [shown, setShown] = useState(30);
  const q = query.trim();
  useEffect(() => {
    if (!q) return;
    let live = true;
    const timer = setTimeout(() => {
      void ensureIndex().then(() => {
        if (!live) return;
        setResult(searchQuran(q));
        setShown(30);
      });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);
  type Item = { k: 'head'; title: string; note?: string } | { k: 'surah'; n: number } | { k: 'ayah'; hit: AyahHit } | { k: 'more' } | { k: 'none' } | { k: 'wait' } | { k: 'row'; n: number };
  const searching = q.length > 0;
  const items: Item[] = !searching
    ? (tab === 'surahs' ? SURAHS.map((x) => x.n) : JUZ_STARTS.map((_, i) => i + 1)).map((n) => ({ k: 'row' as const, n }))
    : !result
      ? [{ k: 'wait' }]
      : [
          ...(result.surahs.length ? [{ k: 'head' as const, title: t('mushaf.searchSurahs') }, ...result.surahs.map((n) => ({ k: 'surah' as const, n }))] : []),
          ...(result.ayat.length ? [{ k: 'head' as const, title: t('mushaf.searchAyat', { n: localizeDigits(result.total, digits) }), note: t('mushaf.searchNote') }, ...result.ayat.slice(0, shown).map((hit) => ({ k: 'ayah' as const, hit }))] : []),
          ...(result.ayat.length > shown ? [{ k: 'more' as const }] : []),
          ...(!result.surahs.length && !result.ayat.length ? [{ k: 'none' as const }] : []),
        ];

  const { position, khatma, seen } = state;
  const ram = ramadanState(localDayKey(new Date()), loadRamadanCtx());
  const name = (n: number) => (language === 'ar' ? SURAHS[n - 1].ar : SURAHS[n - 1].en);
  const num = (n: number) => localizeDigits(n, digits);
  const open = (at: AyahRef) =>
    router.push({
      pathname: '/mushaf/[surah]',
      params: { surah: String(at.surah), ayah: String(at.ayah) },
    });

  const stories = (n: number) => {
    const count = unitsInSurah(n).length;
    return count ? t(`mushaf.stories_${pluralForm(count, language)}`, { n: num(count) }) : '';
  };

  const row = (key: number, title: string, sub: string, at: AyahRef, current: boolean, extra = '', fraction = 0, virtue = false) => (
    <Pressable key={key} accessibilityRole="button" onPress={() => open(at)} style={[styles.row, current && styles.rowCurrent]}>
      <View style={[styles.badge, current && styles.badgeCurrent]}>
        {fraction > 0 ? <ProgressRing fraction={fraction} /> : null}
        <AppText style={styles.badgeText}>{num(key)}</AppText>
      </View>
      <View style={styles.nameRow}>
        <AppText style={styles.nameText}>
          {title}
          {extra ? <AppText style={styles.stories}>{` ${extra}`}</AppText> : null}
        </AppText>
        {/* «✦ فضل»: the surah has an authentic hadith on its virtue (D172, §٥٦). */}
        {virtue ? <AppText style={styles.virtue}>{`✦ ${t('virtue.mark')}`}</AppText> : null}
      </View>
      <AppText style={styles.sub}>{sub}</AppText>
    </Pressable>
  );

  return (
    <ScreenBackground stars={false}>
      {/* The soft gold light at the top (D-Mushaf). */}
      <Svg width="100%" height={280} style={styles.light} pointerEvents="none">
        <Defs>
          <RadialGradient id="mushafLight" cx="50%" cy="0%" r="75%">
            <Stop offset="0" stopColor={lc('#F0CF85')} stopOpacity={0.14} />
            <Stop offset="1" stopColor={lc('#F0CF85')} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#mushafLight)" />
      </Svg>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        {/* The surah list fills the screen; the title, «continue» and the tabs scroll away with it,
            the khatma card stays in its place at the bottom (owner, 2026-12-02). */}
        <View style={styles.list}>
          {/* No `key` here: the search box lives in the list's header, and a new list would remount it and close the keyboard. */}
          <FlatList
            data={items}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(it, i) => (it.k === 'row' || it.k === 'surah' ? `${it.k}${it.n}` : it.k === 'ayah' ? `a${it.hit.surah}:${it.hit.ayah}` : `${it.k}${i}`)}
            ListHeaderComponent={
              <View style={styles.listHead}>
                <View style={styles.header}>
                  <GlassIconButton label={t('common.back')} onPress={() => router.back()}>
                    <BackIcon color={lc('#DCE3DE')} />
                  </GlassIconButton>
                  <View style={styles.headerText}>
                    <AppText accessibilityRole="header" style={styles.title}>
                      {t('mushaf.title')}
                    </AppText>
                    <AppText style={styles.subtitle}>{t('mushaf.subtitle')}</AppText>
                  </View>
                </View>

                <View style={styles.search}>
                  <SearchIcon color={lc('#C3CEC8')} size={16} />
                  <TextInput
                    value={query}
                    onChangeText={(v) => {
                      setQuery(v);
                      if (!v.trim()) setResult(null);
                    }}
                    placeholder={t('mushaf.searchHint')}
                    placeholderTextColor={colors.textFaint}
                    accessibilityLabel={t('mushaf.searchHint')}
                    returnKeyType="search"
                    autoCorrect={false}
                    style={styles.searchInput}
                  />
                  {query ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => { setQuery(''); setResult(null); }} hitSlop={10}>
                      <AppText style={styles.searchClear}>✕</AppText>
                    </Pressable>
                  ) : null}
                </View>

                {position && !searching ? (
                  <Pressable accessibilityRole="button" onPress={() => open(position)} style={styles.continue}>
                    <View style={styles.continueIcon}>
                      <BookIcon color={colors.gold} />
                    </View>
                    <View style={styles.headerText}>
                      <AppText style={styles.continueLabel}>{t('mushaf.continue')}</AppText>
                      <AppText style={styles.continueAt}>
                        {t('mushaf.position', {
                          surah: name(position.surah),
                          ayah: num(position.ayah),
                        })}
                      </AppText>
                      {position.source === 'tafsir' ? <AppText style={styles.continueLabel}>{t('mushaf.lastTafsir')}</AppText> : null}
                    </View>
                    <ForwardIcon color={colors.textSubtle} />
                  </Pressable>
                ) : null}

                {searching ? null : (
                <View style={styles.tabs}>
                  {(['surahs', 'juz'] as const).map((k) => (
                    <Pressable
                      key={k}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: tab === k }}
                      onPress={() => setTab(k)}
                      style={[styles.tab, tab === k && styles.tabOn]}
                    >
                      <AppText style={[styles.tabText, tab === k && styles.tabTextOn]}>{t(`mushaf.${k}`)}</AppText>
                    </Pressable>
                  ))}
                </View>
                )}
              </View>
            }
            renderItem={({ item: it }) => {
              if (it.k === 'head')
                return (
                  <View style={styles.sHead}>
                    <AppText style={styles.sHeadText}>{it.title}</AppText>
                    {it.note ? <AppText style={styles.sNote}>{it.note}</AppText> : null}
                  </View>
                );
              if (it.k === 'wait' || it.k === 'none') return <AppText style={styles.sEmpty}>{t(it.k === 'wait' ? 'mushaf.searching' : 'mushaf.searchNone')}</AppText>;
              if (it.k === 'more')
                return (
                  <Pressable accessibilityRole="button" onPress={() => setShown((v) => v + 30)} style={styles.sMore}>
                    <AppText style={styles.sMoreText}>{t('mushaf.searchMore')}</AppText>
                  </Pressable>
                );
              if (it.k === 'ayah') {
                const { surah, ayah, text } = it.hit;
                return (
                  <Pressable accessibilityRole="button" onPress={() => open({ surah, ayah })} style={styles.hit}>
                    <View style={styles.hitRef}>
                      <AppText style={styles.hitRefText}>{`${name(surah)} ${num(ayah)}`}</AppText>
                    </View>
                    <AppText style={styles.hitText}>
                      {highlight(text, q).map((part, i) => (
                        <AppText key={i} style={part.hit ? styles.mark : undefined}>
                          {part.text}
                        </AppText>
                      ))}
                    </AppText>
                  </Pressable>
                );
              }
              const n = it.k === 'surah' || it.k === 'row' ? it.n : 0;
              if (it.k === 'surah' || tab === 'surahs') {
                const s = SURAHS[n - 1];
                return row(
                  s.n,
                  name(s.n),
                  `${t(`quran.ayat_${pluralForm(s.ayahs, language)}`, { n: num(s.ayahs) })} · ${t(`mushaf.${s.type}`)}`,
                  { surah: s.n, ayah: 1 },
                  position?.surah === s.n,
                  stories(s.n),
                  surahFraction(seen, s.n, s.ayahs),
                  hasVirtue(s.n),
                );
              }
              const at = JUZ_STARTS[n - 1];
              return row(
                n,
                t('mushaf.juzN', { n: num(n) }),
                t('mushaf.juzFrom', {
                  surah: name(at.surah),
                  ayah: num(at.ayah),
                }),
                at,
                !!position && juzOf(position.surah, position.ayah, JUZ_STARTS) === n,
              );
            }}
          />
        </View>

        <KhatmaCard
          n={khatma}
          seen={seen}
          juz={position ? juzOf(position.surah, position.ayah, JUZ_STARTS) : 1}
          ramadanDay={ram.phase === 'ramadan' ? ram.day : undefined}
        />
        <AppText style={styles.source}>{t('mushaf.textSource')}</AppText>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    light: { position: 'absolute', top: 0, left: 0, right: 0 },
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 12 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerText: { flex: 1 },
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 33,
      color: colors.textStrong,
    },
    subtitle: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    continue: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 22,
      paddingVertical: 14,
      paddingHorizontal: 16,
      backgroundColor: 'rgba(240,207,133,0.1)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
    },
    continueIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: 'rgba(226,189,107,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    continueLabel: { fontSize: 13, lineHeight: 20, color: colors.gold },
    continueAt: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 27 },
    tabs: {
      flexDirection: 'row',
      padding: 4,
      borderRadius: 24,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
    },
    tab: {
      flex: 1,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabOn: { backgroundColor: 'rgba(46,74,63,0.95)' },
    tabText: { fontSize: 15, lineHeight: 22, color: colors.textSubtle },
    tabTextOn: { fontFamily: fonts.semibold, color: colors.textStrong },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 44,
      borderRadius: 22,
      paddingHorizontal: 14,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.45)',
    },
    searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 22, color: colors.text, paddingVertical: 8 },
    searchClear: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
    sHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: 'rgba(240,207,133,0.15)' },
    sHeadText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 20, color: colors.gold },
    sNote: { fontSize: 11, lineHeight: 16, color: colors.textFaint },
    sEmpty: { textAlign: 'center', paddingVertical: 24, fontSize: 14, lineHeight: 22, color: colors.textSubtle },
    sMore: { alignItems: 'center', paddingVertical: 14 },
    sMoreText: { fontSize: 14, lineHeight: 22, color: colors.gold },
    hit: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: 'rgba(18,34,28,0.6)', borderBottomWidth: 1, borderBottomColor: colors.hairline },
    hitRef: { borderRadius: 10, borderWidth: 1, borderColor: 'rgba(240,207,133,0.4)', paddingHorizontal: 7, marginTop: 4 },
    hitRefText: { fontSize: 11.5, lineHeight: 18, color: colors.gold },
    hitText: { flex: 1, fontFamily: fonts.quran, fontSize: 20, lineHeight: 36, color: colors.text, writingDirection: 'rtl' },
    mark: { backgroundColor: 'rgba(240,207,133,0.28)', color: colors.textStrong },
    list: { flex: 1 },
    listHead: { gap: 12, paddingBottom: 12 },
    row: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      backgroundColor: 'rgba(18,34,28,0.6)',
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    rowCurrent: { backgroundColor: 'rgba(240,207,133,0.06)' },
    badge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.45)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeCurrent: {
      borderColor: colors.gold,
      backgroundColor: 'rgba(240,207,133,0.15)',
    },
    ring: { position: 'absolute' },
    badgeText: { fontSize: 13, lineHeight: 20, color: colors.gold },
    nameRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
    nameText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 17, lineHeight: 26 },
    virtue: { overflow: 'hidden', paddingHorizontal: 6, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(240,207,133,0.7)', backgroundColor: 'rgba(240,207,133,0.08)', fontSize: 10.5, lineHeight: 16, color: colors.gold },
    stories: {
      fontFamily: fonts.medium,
      fontSize: 12,
      lineHeight: 18,
      color: colors.leafGlow,
    },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    source: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textFaint,
      textAlign: 'center',
    },
  }),
);
