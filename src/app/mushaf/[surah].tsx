import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, I18nManager, Pressable, StyleSheet, View, type FlatListProps, type ListViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { loadSurah, SURAHS } from '@/features/quran/content';
import { ayahKey, buildBlocks, type Block } from '@/features/quran/mushaf';
import { scrollMaySave, surahFraction, surahSeen } from '@/features/quran/progress';
import { virtuesOf } from '@/features/quran/virtues';
import { loadFullPosition, markSeen, savePosition, seenKeys } from '@/features/quran/readingRepo';
import { createScrollTracker } from '@/features/quran/seen';
import { partOfAyah, storyBreaks } from '@/features/story/units';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { AyahSheet } from '@/ui/components/AyahSheet';
import { FontSizeSlider } from '@/ui/components/FontSizeSlider';
import { SurahVine } from '@/ui/components/SurahVine';
import { GlassIconButton } from '@/ui/components/GlassIconButton';
import { BackIcon, ForwardIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { VirtueSheet } from '@/ui/components/VirtueSheet';
import { colors, fonts, makeStyles, lcs, lc } from '@/ui/theme';

type Pairs = NonNullable<FlatListProps<Block>['viewabilityConfigCallbackPairs']>;
type Changed = { viewableItems: ListViewToken[] };

const range = (b: Block) => Array.from({ length: b.to - b.from + 1 }, (_, i) => b.from + i);

/** Flowing Uthmani text with ayah medallions; reading is tracked by itself (F11 §3–4). */
export default function SurahScreen() {
  const params = useLocalSearchParams<{ surah: string; ayah?: string }>();
  // Only a surah number opens a surah; anything else («index») is the Quran space itself.
  if (!/^\d+$/.test(String(params.surah))) return <Redirect href={'/mushaf' as Href} />;
  return <Surah surahParam={params.surah} ayahParam={params.ayah} />;
}

function Surah({ surahParam, ayahParam }: { surahParam: string; ayahParam?: string }) {
  const params = { surah: surahParam, ayah: ayahParam };
  const surah = Math.max(1, Math.min(114, Number(params.surah) || 1));
  const info = SURAHS[surah - 1];
  const startAt = Math.max(1, Math.min(info.ayahs, Number(params.ayah) || 1));
  const content = loadSurah(surah);

  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits } = useAppStore();
  const [size, setSize] = useState(() => getSetting<number>('mushafSize', 26));
  const [translation, setTranslation] = useState(() => getSetting<boolean>(`mushafTranslation.${language}`, language === 'en'));
  const [selected, setSelected] = useState<number | null>(null);
  const [seen, setSeen] = useState(() => seenKeys());
  const virtues = useMemo(() => virtuesOf(surah), [surah]);
  const [virtueOpen, setVirtueOpen] = useState(false);
  const name = language === 'ar' ? info.ar : info.en;

  const blocks = useMemo(
    () =>
      buildBlocks(content.ar, {
        startAt,
        perAyah: translation,
        breaks: storyBreaks(content.n),
      }),
    [content, startAt, translation],
  );
  const startIndex = Math.max(
    0,
    blocks.findIndex((b) => b.from <= startAt && startAt <= b.to),
  );

  // A tafsir the reader opened holds «تابع من حيث توقفت»: scrolling in this surah no longer moves it.
  const tafsirLock = useRef(!scrollMaySave(loadFullPosition(), surah));

  // Direction is judged by the ayah at the top, not by pixels: adding earlier blocks above shifts
  // the scroll offset forward even while the reader is going back.
  const [tracker] = useState(() => createScrollTracker(0));
  // The list reads these pairs once; they must never change.
  const [pairs] = useState<Pairs>(() => [
    {
      // Fully on screen (or filling it) for 2 s while moving forward → read.
      viewabilityConfig: {
        viewAreaCoveragePercentThreshold: 100,
        minimumViewTime: 2000,
      },
      onViewableItemsChanged: ({ viewableItems }: Changed) => {
        if (tracker.isBackward()) return;
        const keys = viewableItems.flatMap((v) => range(v.item as Block).map((a) => ayahKey(surah, a)));
        if (!keys.length) return;
        markSeen(keys, 'mushaf');
        setSeen(seenKeys());
      },
    },
    {
      // The first ayah on screen is where «تابع القراءة» returns.
      // No dwell time: leaving straight after a fling must still keep the place (F11 §4).
      viewabilityConfig: { itemVisiblePercentThreshold: 1, minimumViewTime: 0 },
      onViewableItemsChanged: ({ viewableItems }: Changed) => {
        const first = viewableItems[0];
        if (!first) return;
        const ayah = (first.item as Block).from;
        tracker.move(ayah);
        if (!tafsirLock.current) savePosition({ surah, ayah });
      },
    },
  ]);

  // The page starts at the wanted block, so any ayah opens at once and exactly; earlier blocks
  // are added above as the reader scrolls up (the visible text stays where it is).
  const [earlier, setEarlier] = useState(0);
  const first = Math.max(0, startIndex - earlier);
  const shown = useMemo(() => blocks.slice(first), [blocks, first]);

  /** Tapping an ayah opens its tafsir and records it in the khatma (owner, D104). */
  const select = (a: number) => {
    setSelected(a);
    tafsirLock.current = true;
    savePosition({ surah, ayah: a }, 'tafsir');
    markSeen([ayahKey(surah, a)], 'mushaf');
    setSeen(seenKeys());
  };

  const medallion = (a: number) => (
    <AppText style={[styles.medallion, { fontSize: size * 0.85 }, seen.has(ayahKey(surah, a)) && styles.medallionSeen]}>
      {` ﴿${localizeDigits(a, 'arab')}﴾ `}
    </AppText>
  );
  // Natural line height: with a tighter one Android cuts off Amiri Quran's low marks (the tanween
  // under the last line of a block), even with padding below.
  const quran = { fontSize: size };

  const blockText = (item: Block) =>
    translation ? (
      <Pressable accessibilityRole="button" onPress={() => select(item.from)} style={[styles.ayahRow, selected === item.from && styles.selected]}>
        <AppText style={[styles.quran, quran]}>
          {content.ar[item.from - 1]}
          {medallion(item.from)}
        </AppText>
        <AppText style={styles.translation}>{content.en[item.from - 1]}</AppText>
      </Pressable>
    ) : (
      <AppText style={[styles.quran, quran]}>
        {range(item).map((a) => (
          <AppText key={a} onPress={() => select(a)} suppressHighlighting style={[styles.quran, quran, selected === a && styles.selected]}>
            {content.ar[a - 1]}
            {medallion(a)}
          </AppText>
        ))}
      </AppText>
    );

  // A thin leaf bar in the margin marks the ayat of a story (D-MushafRead, F11 §3).
  const renderBlock = ({ item }: { item: Block }) => (
    <View style={styles.block}>
      {partOfAyah(surah, item.from) ? <View style={styles.storyBar} /> : null}
      {blockText(item)}
    </View>
  );

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.header}>
          <GlassIconButton label={t('common.back')} onPress={() => router.back()}>
            <BackIcon color={lc('#DCE3DE')} />
          </GlassIconButton>
          <AppText accessibilityRole="header" style={styles.title} numberOfLines={1}>
            {name}
          </AppText>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: translation }}
            onPress={() => {
              setSetting(`mushafTranslation.${language}`, !translation);
              setTranslation(!translation);
              setEarlier(0);
            }}
            style={[styles.toggle, translation && styles.toggleOn]}
          >
            <AppText style={styles.toggleText}>{t('mushaf.translation')}</AppText>
          </Pressable>
          <FontSizeSlider
            value={size}
            label={t('mushaf.fontSize')}
            onChange={(v) => {
              setSetting('mushafSize', v);
              setSize(v);
            }}
          />
        </View>

        <View style={styles.vine}>
          <SurahVine fraction={surahFraction(seen, surah, info.ayahs)} />
          <View style={styles.vineCaption}>
            <AppText style={styles.vineText}>
              {t('mushaf.vine', {
                n: localizeDigits(surahSeen(seen, surah, info.ayahs), digits),
                total: localizeDigits(info.ayahs, digits),
              })}
            </AppText>
            <AppText style={styles.vineText}>{name}</AppText>
          </View>
        </View>

        <FlatList
          key={translation ? 'rows' : 'flow'}
          data={shown}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onStartReached={() => first > 0 && setEarlier((n) => n + 8)}
          onStartReachedThreshold={0.5}
          keyExtractor={(b) => String(b.from)}
          renderItem={renderBlock}
          extraData={`${size}|${selected}|${seen.size}`}
          viewabilityConfigCallbackPairs={pairs}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            first === 0 ? (
              <View style={styles.surahHead}>
                <LinearGradient colors={lcs(['rgba(240,207,133,0.18)', 'rgba(18,34,28,0.7)'] as const)} style={styles.surahCard}>
                  <AppText style={styles.surahTitle}>{t('mushaf.surahTitle', { name })}</AppText>
                  <AppText style={styles.surahMeta}>
                    {`${t(`quran.ayat_${pluralForm(info.ayahs, language)}`, { n: localizeDigits(info.ayahs, digits) })} · ${t(`mushaf.${info.type}`)}`}
                  </AppText>
                  {/* «✦ فضلها»: only on surahs with an authentic hadith on their virtue (D172, §٥٦). */}
                  {virtues.length ? (
                    <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setVirtueOpen(true)} style={styles.virtueChip}>
                      <AppText style={styles.virtueText}>{`✦ ${t('virtue.chip')}`}</AppText>
                    </Pressable>
                  ) : null}
                </LinearGradient>
                {content.basmala ? <AppText style={[styles.basmala, { fontSize: size }]}>{content.basmala}</AppText> : null}
              </View>
            ) : undefined
          }
          ListFooterComponent={
            surah < 114 ? (
              // The end of a surah: carry on to the next one (owner, 2026-12-02).
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.replace({
                    pathname: '/mushaf/[surah]',
                    params: { surah: String(surah + 1) },
                  })
                }
                style={styles.next}
              >
                <View style={styles.nextText}>
                  <AppText style={styles.nextLabel}>{t('mushaf.nextSurah')}</AppText>
                  <AppText style={styles.nextName}>{language === 'ar' ? SURAHS[surah].ar : SURAHS[surah].en}</AppText>
                </View>
                <ForwardIcon color={colors.gold} />
              </Pressable>
            ) : undefined
          }
        />
      </SafeAreaView>
      <AyahSheet
        content={content}
        surahName={name}
        ayah={selected}
        showTranslation={translation}
        onClose={() => setSelected(null)}
        onMarked={() => setSeen(seenKeys())}
      />
      {virtues.length ? <VirtueSheet visible={virtueOpen} onClose={() => setVirtueOpen(false)} surahName={name} virtues={virtues} /> : null}
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 6,
    },
    title: {
      flex: 1,
      fontFamily: fonts.bold,
      fontSize: 21,
      lineHeight: 32,
      color: colors.textStrong,
    },
    toggle: {
      height: 32,
      paddingHorizontal: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderMuted,
      justifyContent: 'center',
    },
    toggleOn: {
      backgroundColor: 'rgba(46,74,63,0.95)',
      borderColor: colors.leafDeep,
    },
    toggleText: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
    content: { paddingHorizontal: 14, paddingBottom: 40 },
    vine: { paddingHorizontal: 16, paddingBottom: 4 },
    vineCaption: { flexDirection: 'row', justifyContent: 'space-between' },
    vineText: { fontSize: 12.5, lineHeight: 19, color: colors.textMuted },
    next: {
      marginTop: 22,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 20,
      paddingVertical: 14,
      paddingHorizontal: 16,
      backgroundColor: 'rgba(240,207,133,0.1)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
    },
    nextText: { flex: 1 },
    nextLabel: { fontSize: 13, lineHeight: 20, color: colors.gold },
    nextName: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 27,
      color: colors.textStrong,
    },
    block: { paddingStart: 10 },
    storyBar: {
      position: 'absolute',
      top: 8,
      bottom: 8,
      start: 0,
      width: 3,
      borderRadius: 2,
      backgroundColor: 'rgba(155,227,184,0.6)',
    },
    surahHead: { gap: 10, marginBottom: 6, paddingStart: 10 },
    surahCard: {
      borderRadius: 20,
      padding: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.45)',
    },
    surahTitle: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 27,
      color: colors.textStrong,
    },
    surahMeta: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    virtueChip: { position: 'absolute', top: 10, end: 10, minHeight: 28, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(240,207,133,0.7)', backgroundColor: 'rgba(240,207,133,0.1)', justifyContent: 'center' },
    virtueText: { fontSize: 12, lineHeight: 18, color: colors.gold },
    basmala: { fontFamily: fonts.quran, color: '#F2EEE3', textAlign: 'center' },
    // `direction` keeps a block's last line on the right in the English (left-to-right) layout too.
    quran: {
      fontFamily: fonts.quran,
      color: '#F2EEE3',
      textAlign: 'justify',
      writingDirection: 'rtl',
      direction: 'rtl',
    },
    medallion: { fontFamily: fonts.quran, color: colors.textFaint },
    medallionSeen: { color: colors.gold },
    selected: { backgroundColor: 'rgba(240,207,133,0.16)' },
    ayahRow: {
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
      gap: 4,
    },
    // English is read from the left; in the Arabic layout React Native swaps left and right.
    translation: {
      fontSize: 15,
      lineHeight: 25,
      color: colors.textMuted,
      textAlign: I18nManager.isRTL ? 'right' : 'left',
      writingDirection: 'ltr',
    },
  }),
);
