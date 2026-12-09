import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, I18nManager, Pressable, ScrollView, StyleSheet, Vibration, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { loadSurah, SURAHS } from '@/features/quran/content';
import { ayahKey } from '@/features/quran/mushaf';
import { stopAyah, toggleAyah, useRecitation, useRecitationEvents, verseKey } from '@/features/quran/recitation';
import { isPartStarted, readKeys, revealedParts, revealPart, setAyahRead } from '@/features/story/storyRepo';
import { getUnit, partAyat, partId, type StoryUnit } from '@/features/story/units';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { LockIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { StoryHeader } from '@/ui/components/StoryHeader';
import { ReciterChip, ReciterSheet } from '@/ui/components/ReciterSheet';
import { LoadingRing, SoundBars } from '@/ui/components/ListenIndicator';
import { SurahVine } from '@/ui/components/SurahVine';
import { getReciter } from '@/features/quran/reciters';
import { colors, fonts, gradients, lc, makeStyles } from '@/ui/theme';

export default function ReaderRoute() {
  const params = useLocalSearchParams<{ unitId: string; part: string }>();
  const unit = getUnit(String(params.unitId));
  const part = Number(params.part);
  if (!unit || !Number.isInteger(part) || part < 1 || part > unit.parts.length) return <Redirect href="/journey" />;
  return <Reader key={partId(unit.id, part)} unit={unit} part={part} />;
}

/** The reader (D-Reader): one card per ayah, «قرأتها» in order, and the story locked until the last. */
function Reader({ unit, part }: { unit: StoryUnit; part: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits } = useAppStore();
  const content = loadSurah(unit.surah);
  const ayat = partAyat(unit, part);
  const info = SURAHS[unit.surah - 1];

  const [alreadyOpen] = useState(() => revealedParts().has(partId(unit.id, part)));
  // Only a part that was opened for the user (after Isha, target met) can be read here (F04).
  const [started] = useState(() => isPartStarted(unit.id, part));
  const [read, setRead] = useState(() => readKeys(unit.id));
  const [translation, setTranslation] = useState(() => getSetting<boolean>(`readerTranslation.${language}`, language === 'en'));
  const [size] = useState(() => getSetting<number>('mushafSize', 26));
  const [revealing, setRevealing] = useState(false);
  const [fade] = useState(() => new Animated.Value(1));
  const rec = useRecitation();
  useRecitationEvents();
  useEffect(() => () => stopAyah(), []);
  const scroll = useRef<ScrollViewInstance>(null);
  const [reciter, setReciterState] = useState(getReciter);
  const [picking, setPicking] = useState(false);
  const loadingNow = (a: number) => rec.key === verseKey(content.n, a) && rec.state === 'loading';
  const playingNow = (a: number) => rec.key === verseKey(content.n, a) && rec.state === 'playing';
  const tops = useRef<Record<number, number>>({});
  const jumped = useRef(false);

  const story = {
    pathname: '/story/[unitId]/[part]',
    params: { unitId: unit.id, part: String(part) },
  } as const;
  if (alreadyOpen) return <Redirect href={story} />;
  if (!started) return <Redirect href="/journey" />;

  const isRead = (a: number) => read.has(ayahKey(unit.surah, a));
  const done = ayat.filter(isRead).length;
  const current = ayat.find((a) => !isRead(a));
  const num = (n: number) => localizeDigits(n, digits);

  const toggle = (ayah: number) => {
    if (revealing) return;
    const on = !isRead(ayah);
    setAyahRead(unit, part, ayah, on);
    const next = readKeys(unit.id);
    setRead(next);
    if (!on) return;
    const following = ayat.find((a) => !next.has(ayahKey(unit.surah, a)));
    if (following) {
      scroll.current?.scrollTo({
        y: Math.max(0, (tops.current[following] ?? 0) - 120),
        animated: true,
      });
      return;
    }
    revealPart(unit, part);
    // Tonight is read: rebuild the Isha card and the reminder.
    void usePrayerStore.getState().refresh();
    setRevealing(true);
    Vibration.vibrate(40);
    scroll.current?.scrollToEnd({ animated: true });
    Animated.timing(fade, {
      toValue: 0,
      duration: 900,
      delay: 300,
      useNativeDriver: true,
    }).start(() => router.replace(story));
  };

  // Natural line height: a tighter one cuts off Amiri Quran's low marks in short cards.
  const quran = { fontSize: size };
  const left = ayat.length - done;

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.top}>
          <StoryHeader
            title={unit.title[language]}
            subtitle={t('mushaf.surahTitle', {
              name: language === 'ar' ? info.ar : info.en,
            })}
          >
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: translation }}
              onPress={() => {
                setSetting(`readerTranslation.${language}`, !translation);
                setTranslation(!translation);
              }}
              style={[styles.toggle, translation && styles.toggleOn]}
            >
              <AppText style={styles.toggleText}>{t('mushaf.translation')}</AppText>
            </Pressable>
            <AppText style={styles.count}>
              {t(`reader.count_${pluralForm(ayat.length, language)}`, {
                done: num(done),
                total: num(ayat.length),
              })}
            </AppText>
          </StoryHeader>
          {/* The same vine as the Quran space's surah progress (owner, 2026-12-08). */}
          <SurahVine fraction={ayat.length ? done / ayat.length : 0} />
          {/* D140: the reciter is shown and can be changed here; tapping an ayah recites it in that voice. */}
          <View style={styles.reciterRow}>
            <ReciterChip name={language === 'ar' ? reciter.ar : reciter.en} onPress={() => setPicking(true)} />
            <AppText style={styles.reciterHint}>{t('recite.tapHint')}</AppText>
          </View>
        </View>

        <ScrollView ref={scroll} contentContainerStyle={styles.list}>
          {ayat.map((a) => {
            const was = isRead(a);
            const now = a === current;
            return (
              <View
                key={a}
                onLayout={(e) => {
                  tops.current[a] = e.nativeEvent.layout.y;
                  // Coming back to a half-read part: show the next ayah to read.
                  if (now && done > 0 && !jumped.current) {
                    jumped.current = true;
                    scroll.current?.scrollTo({
                      y: Math.max(0, e.nativeEvent.layout.y - 120),
                      animated: false,
                    });
                  }
                }}
                style={[styles.card, was && styles.cardRead, now && styles.cardNow, !was && !now && styles.cardLater]}
              >
                <Pressable accessibilityRole="button" accessibilityLabel={t('recite.play')} onPress={() => toggleAyah(content.n, a)}>
                  <AppText style={[styles.quran, quran, rec.key === verseKey(content.n, a) && rec.state === 'playing' && styles.reciting]}>
                    {`${content.ar[a - 1]} ﴿${localizeDigits(a, 'arab')}﴾`}
                  </AppText>
                </Pressable>
                {translation ? <AppText style={styles.translation}>{content.en[a - 1]}</AppText> : null}
                {was ? (
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: true }} hitSlop={10} onPress={() => toggle(a)} style={styles.undo}>
                    <AppText style={styles.undoText}>{t('reader.markRead')}</AppText>
                  </Pressable>
                ) : null}
                {now ? (
                  <View style={styles.actions}>
                    {/* D142: «استمع» beside «قرأتها»: ready → loading (ring) → playing (sound bars + stop). */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ busy: loadingNow(a) }}
                      accessibilityLabel={t(playingNow(a) ? 'recite.stop' : 'recite.play')}
                      onPress={() => toggleAyah(content.n, a)}
                      style={[styles.listen, (loadingNow(a) || playingNow(a)) && styles.listenOn]}
                    >
                      {loadingNow(a) ? <LoadingRing /> : playingNow(a) ? <SoundBars /> : <AppText style={styles.listenIcon}>▶</AppText>}
                      <AppText style={styles.listenText}>{t(loadingNow(a) ? 'recite.loading' : playingNow(a) ? 'recite.stopShort' : 'recite.listen')}</AppText>
                    </Pressable>
                    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: false }} onPress={() => toggle(a)} style={styles.mark}>
                      <LinearGradient colors={gradients.gold} style={styles.markFill}>
                        <AppText style={styles.markText}>{t('reader.markRead')}</AppText>
                      </LinearGradient>
                    </Pressable>
                  </View>
                ) : null}
                {now && rec.key === verseKey(content.n, a) && rec.state === 'error' ? (
                  <AppText style={styles.listenError} accessibilityRole="alert">
                    {t(`recite.err_${rec.code}`, { defaultValue: t('recite.err_failed') })}
                  </AppText>
                ) : null}
              </View>
            );
          })}

          <Animated.View style={[styles.lock, { opacity: fade }]} accessibilityLabel={t('reader.lockedLabel')}>
            {[80, 95, 70, 88].map((w) => (
              <View key={w} style={[styles.blur, { width: `${w}%` }]} />
            ))}
            <View style={styles.lockFront}>
              <LockIcon color={colors.gold} size={40} />
              <AppText style={styles.lockTitle}>{t('reader.story')}</AppText>
              <AppText style={styles.lockText}>
                {left > 0
                  ? `${t('reader.locked')} · ${t('reader.left', { ayat: t(`quran.ayat_${pluralForm(left, language)}`, { n: num(left) }) })}`
                  : t('reader.locked')}
              </AppText>
            </View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
      <ReciterSheet visible={picking} onClose={() => setPicking(false)} preview={{ surah: unit.surah, ayah: ayat[0] }} onPicked={setReciterState} />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1 },
    top: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 12 },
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
    count: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 23,
      color: colors.gold,
    },
    reciterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10, flexWrap: 'wrap' },
    reciterHint: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    list: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 24, gap: 12 },
    card: {
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 8,
      borderWidth: 1,
      backgroundColor: 'rgba(18,34,28,0.55)',
    },
    cardRead: { borderColor: 'rgba(95,176,138,0.35)', opacity: 0.85 },
    cardNow: {
      borderWidth: 1.5,
      borderColor: 'rgba(240,207,133,0.6)',
      backgroundColor: 'rgba(30,48,42,0.85)',
    },
    cardLater: { borderColor: 'rgba(169,181,174,0.18)', opacity: 0.6 },
    reciting: { color: colors.gold },
    quran: {
      fontFamily: fonts.quran,
      color: '#F2EEE3',
      textAlign: 'justify',
      writingDirection: 'rtl',
      direction: 'rtl',
    },
    // English is read from the left; in the Arabic layout React Native swaps left and right.
    translation: {
      fontSize: 15,
      lineHeight: 25,
      color: colors.textMuted,
      textAlign: I18nManager.isRTL ? 'right' : 'left',
      writingDirection: 'ltr',
    },
    undo: { alignSelf: 'flex-end', minHeight: 24, justifyContent: 'center' },
    undoText: { fontSize: 13, lineHeight: 20, color: colors.leafGlow },
    actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    listen: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      height: 46,
      paddingHorizontal: 16,
      borderRadius: 23,
      borderWidth: 1.2,
      borderColor: 'rgba(240,207,133,0.7)',
      backgroundColor: 'rgba(240,207,133,0.08)',
    },
    listenOn: { backgroundColor: 'rgba(240,207,133,0.18)' },
    listenError: { fontSize: 13, lineHeight: 20, color: lc('#E9A27A') },
    listenIcon: { fontSize: 12, lineHeight: 18, color: colors.gold },
    listenText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: colors.gold },
    mark: { alignSelf: 'flex-end', borderRadius: 23, overflow: 'hidden' },
    markFill: { height: 46, paddingHorizontal: 18, justifyContent: 'center' },
    markText: {
      fontFamily: fonts.bold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.onGold,
    },
    lock: {
      minHeight: 170,
      borderRadius: 24,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.4)',
      backgroundColor: '#0E1C18',
      padding: 18,
      gap: 10,
    },
    blur: {
      height: 14,
      borderRadius: 7,
      backgroundColor: 'rgba(59,90,77,0.35)',
    },
    lockFront: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 16,
    },
    lockTitle: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 27,
      color: colors.textStrong,
    },
    lockText: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.textMuted,
      textAlign: 'center',
    },
  }),
);
