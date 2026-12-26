import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { hadithOfDay } from '@/features/hadith/today';
import { itemsOf, LIBRARY_OCCASIONS, type Occasion, type OccasionIcon } from '@/features/dua/occasions';
import { searchText } from '@/features/hadith/heen';
import { childrenOf, countOf, getCategory, getItem, searchTitles, type HeenCategory, type HeenItem } from '@/features/hadith/heenIndex';
import { getSaved } from '@/features/hadith/saved';
import { normalizeArabic, splitMatch } from '@/features/hadith/text';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GlassIconButton } from '@/ui/components/GlassIconButton';
import { HeenTags } from '@/ui/components/HeenTags';
import { BackIcon, BookIcon, BookmarkIcon, DuaIcon, ForwardIcon, LeafIcon, MoonIcon, PlaneIcon, SearchIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

const ICONS: Record<OccasionIcon, (c: string, size: number) => ReactNode> = {
  leaf: (c, size) => <LeafIcon size={size} color={c} />,
  hands: (c, size) => <DuaIcon size={size} color={c} />,
  plane: (c, size) => <PlaneIcon size={size} color={c} />,
  moon: (c, size) => <MoonIcon size={size} color={c} />,
};

const ROSE = '#F4B6A8';
/** «فقه العبادات»: its books sit one tap from this page, because they are what people look for most. */
const WORSHIP = '121';

/**
 * «الحديث والأدعية» (design §٤٣, new in §٤٨): one search over both and the saved button; then «حديث اليوم», the occasions
 * as one row that scrolls sideways, and the hadith topics in one column with their counts in gold rings. Search results keep the occasion chips. The search box sits outside the list so typing never remounts it (the keyboard stays open).
 */
export default function LibraryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const [q, setQ] = useState('');
  const [live, setLive] = useState<{ q: string; ids: string[]; done: boolean } | null>(null);
  const [saved, setSaved] = useState(() => getSaved().length);
  useFocusEffect(useCallback(() => setSaved(getSaved().length), []));
  const num = (n: number) => localizeDigits(n, digits);
  const word = q.trim();

  // Titles are searched at once; the hadith texts are searched file by file in the background and added as they are found.
  useEffect(() => {
    if (!word) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void searchText(word, { stop: () => cancelled, onProgress: (ids) => !cancelled && setLive({ q: word, ids, done: false }) }).then((ids) => {
        if (!cancelled) setLive({ q: word, ids, done: true });
      });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [word]);

  const titles = useMemo(() => (word ? searchTitles(word) : []), [word]);
  const answered = live?.q === word;
  const busy = !!word && !(answered && live.done);
  const found = useMemo(() => {
    if (!word || live?.q !== word) return titles;
    const have = new Set(titles.map((x) => x.id));
    return [...titles, ...live.ids.filter((id) => !have.has(id)).map(getItem).filter((i): i is HeenItem => !!i)];
  }, [word, titles, live]);
  const occasions = useMemo(() => {
    const key = normalizeArabic(word.toLowerCase());
    return word ? LIBRARY_OCCASIONS.filter((o) => normalizeArabic(o.ar).includes(key) || o.en.toLowerCase().includes(key)) : LIBRARY_OCCASIONS;
  }, [word]);
  const topics = useMemo(() => childrenOf(null), []);
  const worship = useMemo(() => childrenOf(WORSHIP), []);
  const catName = (c: HeenCategory) => (language === 'en' && c.en) || c.ar;
  const inside = (c: HeenCategory) =>
    childrenOf(c.id).sort((a, b) => countOf(b.id) - countOf(a.id)).slice(0, 3).map(catName).join(language === 'en' ? ', ' : '، ');
  // «حديث اليوم»: the same pick as «البستان» and the card over apps (D172).
  const today = useMemo(() => hadithOfDay(), []);
  const topic = today.cats[0] ? getCategory(today.cats[0]) : undefined;

  const name = (o: Occasion) => (language === 'en' ? o.en : o.ar);
  const count = (o: Occasion) => {
    const n = itemsOf(o).length;
    return t(`dua.count_${pluralForm(n, language)}`, { n: num(n) });
  };
  const chips = (
    <View style={styles.chips}>
      {occasions.map((o) => (
        <Pressable key={o.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/dua/[id]', params: { id: o.id } })} style={styles.chip}>
          {ICONS[o.icon](lc(ROSE), 15)}
          <AppText style={styles.chipText}>{word ? `${name(o)} · ${count(o)}` : name(o)}</AppText>
        </Pressable>
      ))}
    </View>
  );
  const row = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.rowOut}>
      {occasions.map((o) => (
        <Pressable key={o.id} accessibilityRole="link" accessibilityLabel={`${name(o)} · ${count(o)}`} onPress={() => router.push({ pathname: '/dua/[id]', params: { id: o.id } })} style={styles.tile}>
          <View style={styles.tileIcon}>{ICONS[o.icon](lc(ROSE), 20)}</View>
          <AppText style={styles.tileText} numberOfLines={1} adjustsFontSizeToFit>
            {name(o)}
          </AppText>
          <AppText style={styles.tileCount}>{num(itemsOf(o).length)}</AppText>
        </Pressable>
      ))}
    </ScrollView>
  );
  const hero = (
    <Pressable accessibilityRole="link" onPress={() => router.push(`/hadith/h/${today.id}` as Href)} style={styles.hero}>
      <View style={styles.vein} pointerEvents="none">
        <LeafIcon size={96} color={colors.gold} strokeWidth={0.6} />
      </View>
      <View style={styles.heroTop}>
        <View style={styles.medal}>
          <BookIcon size={22} color={lc('#14201B')} strokeWidth={1.8} />
        </View>
        <View style={styles.heroLabels}>
          <AppText style={styles.heroLabel}>{t('hadith.todayTitle')}</AppText>
          {topic ? (
            <AppText style={styles.heroTopic} numberOfLines={1}>
              {(language === 'en' && topic.en) || topic.ar}
            </AppText>
          ) : null}
        </View>
      </View>
      <AppText style={styles.heroText} numberOfLines={4}>
        «{(language === 'en' && today.en) || today.ar}»
      </AppText>
      <View style={styles.heroFoot}>
        <View style={styles.heroTags}>
          <HeenTags item={today} />
        </View>
        <View style={styles.read}>
          <AppText style={styles.readText}>{t('hadith.todayOpen')}</AppText>
        </View>
      </View>
    </Pressable>
  );
  const heading = (title: string, sub?: string) => (
    <View style={styles.heading}>
      <AppText style={styles.headingText}>{title}</AppText>
      {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
    </View>
  );

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.header}>
          <GlassIconButton label={t('common.back')} onPress={() => router.back()}>
            <BackIcon color={lc('#DCE3DE')} />
          </GlassIconButton>
          <AppText accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
            {t('hadith.title')}
          </AppText>
          <Pressable accessibilityRole="link" accessibilityLabel={t('hadith.savedButton', { n: num(saved) })} onPress={() => router.push('/hadith/saved' as Href)} style={styles.saved}>
            <BookmarkIcon size={18} color={colors.gold} />
            <AppText style={styles.savedText}>{num(saved)}</AppText>
          </Pressable>
        </View>
        <View style={styles.search}>
          <SearchIcon size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel={t('hadith.searchHint')}
            value={q}
            onChangeText={setQ}
            placeholder={t('hadith.searchHint')}
            placeholderTextColor={colors.textFaint}
            returnKeyType="search"
            style={styles.input}
          />
          {q ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('hadith.clear')} hitSlop={12} onPress={() => setQ('')}>
              <AppText style={styles.clear}>✕</AppText>
            </Pressable>
          ) : null}
        </View>
        {word ? (
          <FlatList
            key="results"
            data={found}
            keyExtractor={(i) => i.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={8}
            windowSize={7}
            ListHeaderComponent={
              <View style={styles.block}>
                {occasions.length ? heading(t('hadith.occasionsHits')) : null}
                {occasions.length ? chips : null}
                {heading(t('hadith.hadithHits'), busy ? t('hadith.searching') : t('hadith.results', { n: num(found.length) }))}
                {busy ? <ActivityIndicator color={colors.gold} size="small" /> : null}
              </View>
            }
            ListEmptyComponent={busy ? undefined : <AppText style={styles.empty}>{t('hadith.noResults')}</AppText>}
            renderItem={({ item }) => <Hit item={item} word={word} />}
          />
        ) : (
          <FlatList
            key="home"
            data={topics}
            keyExtractor={(c) => c.id}
            contentContainerStyle={styles.home}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <View>
                {hero}
                <View style={styles.section}>{heading(t('hadith.occasionsTitle'))}</View>
                {row}
                <View style={styles.section}>{heading(t('hadith.worshipTitle'))}</View>
                <View style={styles.books}>
                  {worship.map((c) => (
                    <Pressable key={c.id} accessibilityRole="link" onPress={() => router.push(`/hadith/c/${c.id}` as Href)} style={styles.book}>
                      <AppText style={styles.bookName} numberOfLines={2}>
                        {catName(c)}
                      </AppText>
                      <AppText style={styles.ringText}>{num(countOf(c.id))}</AppText>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.section}>{heading(t('hadith.libraryTitle'))}</View>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable accessibilityRole="link" onPress={() => router.push(`/hadith/c/${item.id}` as Href)} style={styles.topic}>
                <View style={styles.ring}>
                  <AppText style={styles.ringText} numberOfLines={1} adjustsFontSizeToFit>
                    {num(countOf(item.id))}
                  </AppText>
                </View>
                <View style={styles.topicText}>
                  <AppText style={styles.topicName}>{catName(item)}</AppText>
                  {inside(item) ? (
                    <AppText style={styles.topicInside} numberOfLines={2}>
                      {inside(item)}
                    </AppText>
                  ) : null}
                </View>
                <ForwardIcon size={16} color={colors.textSubtle} />
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
    </ScreenBackground>
  );
}

/** One search hit: the title with the typed word lit. */
function Hit({ item, word }: { item: HeenItem; word: string }) {
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const parts = splitMatch((language === 'en' && item.en) || item.ar, word);
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(`/hadith/h/${item.id}` as Href)} style={styles.hit}>
      <AppText numberOfLines={3} style={styles.hitText}>
        {parts.before}
        {parts.match ? <AppText style={styles.mark}>{parts.match}</AppText> : null}
        {parts.after}
      </AppText>
      <ForwardIcon color={colors.textSubtle} />
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 12 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    title: { flex: 1, fontFamily: fonts.bold, fontSize: 22, lineHeight: 34, color: colors.textStrong },
    saved: { minHeight: 40, minWidth: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(240,207,133,0.4)', backgroundColor: colors.glass },
    savedText: { fontSize: 13, color: colors.gold },
    search: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(240,207,133,0.45)', backgroundColor: colors.glass },
    input: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text, textAlign: 'auto' },
    clear: { fontSize: 15, color: colors.textMuted },
    list: { gap: 8, paddingBottom: 40 },
    block: { gap: 8, paddingBottom: 4 },
    heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8, marginTop: 4 },
    headingText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, color: colors.gold },
    sub: { fontSize: 11.5, lineHeight: 18, color: colors.textFaint },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(244,182,168,0.4)', backgroundColor: colors.glass },
    chipText: { fontSize: 13, lineHeight: 20, color: colors.text },
    home: { gap: 7, paddingBottom: 40 },
    hero: { overflow: 'hidden', gap: 10, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(240,207,133,0.38)', backgroundColor: lc('#11291F') },
    vein: { position: 'absolute', top: -20, end: -16, opacity: 0.14 },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    medal: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9C373', shadowColor: '#F0CF85', shadowOpacity: 0.5, shadowRadius: 10, elevation: 6 },
    heroLabels: { flex: 1 },
    heroLabel: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.gold },
    heroTopic: { fontSize: 11, lineHeight: 16, color: colors.textMuted },
    heroText: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 30, color: colors.textStrong, textAlign: 'auto' },
    heroFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    heroTags: { flex: 1 },
    read: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: '#E9C373' },
    readText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: '#14201B' },
    section: { marginTop: 16, marginBottom: 8 },
    rowOut: { marginHorizontal: -16, marginBottom: 2 },
    row: { gap: 8, paddingHorizontal: 16 },
    tile: { width: 80, height: 96, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4, borderRadius: 19, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    tileIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(244,182,168,0.35)', backgroundColor: 'rgba(244,182,168,0.1)' },
    tileText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 16, color: colors.text, textAlign: 'center' },
    tileCount: { fontSize: 10, lineHeight: 13, color: colors.textFaint },
    topic: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    ring: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1, borderColor: 'rgba(240,207,133,0.55)', backgroundColor: lc('#16301F') },
    ringText: { fontFamily: fonts.bold, fontSize: 11, color: colors.gold },
    topicText: { flex: 1, paddingVertical: 8 },
    topicName: { fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 22, color: colors.textStrong },
    topicInside: { fontSize: 11.5, lineHeight: 18, color: colors.textFaint },
    books: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    book: { flexGrow: 1, flexBasis: '30%', minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    bookName: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 21, color: colors.textStrong, textAlign: 'center' },
    hit: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    hitText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 25, color: colors.text, textAlign: 'auto' },
    mark: { color: colors.gold, backgroundColor: 'rgba(240,207,133,0.22)' },
    empty: { fontSize: 15, lineHeight: 24, color: colors.textMuted, textAlign: 'center', marginTop: 24 },
  }),
);
