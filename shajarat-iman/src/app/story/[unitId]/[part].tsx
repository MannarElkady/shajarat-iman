import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { loadSurah, SURAHS } from '@/features/quran/content';
import { asbabFor } from '@/features/story/asbab';
import { tafsirBeats } from '@/features/story/beats';
import { currentPart, nextSession, revealedCount } from '@/features/story/journey';
import { storyClock, trackOn } from '@/features/story/gate';
import { stopAyah, toggleAyah, useRecitation, useRecitationEvents, verseKey } from '@/features/quran/recitation';
import { whenLabel } from '@/features/story/label';
import { blossomRows, progressRows, revealedParts } from '@/features/story/storyRepo';
import { getUnit, partAyat, partId, unitsOf, type StoryUnit } from '@/features/story/units';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { AyahPeek } from '@/ui/components/AyahPeek';
import { ReciterChip, ReciterSheet } from '@/ui/components/ReciterSheet';
import { getReciter } from '@/features/quran/reciters';
import { BlossomArt } from '@/ui/components/BlossomArt';
import { CelebrationCard, takeCelebration } from '@/ui/components/CelebrationCard';
import { GoldButton } from '@/ui/components/Buttons';
import { ChevronIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { StoryHadith } from '@/ui/components/StoryHadith';
import { StoryHeader } from '@/ui/components/StoryHeader';
import { colors, fonts, lc, makeStyles, lcs } from '@/ui/theme';

/** Longer card texts are cut to 4 lines with «اقرأ المزيد». */
const LONG = 220;

export default function StoryRoute() {
  const params = useLocalSearchParams<{ unitId: string; part: string }>();
  const unit = getUnit(String(params.unitId));
  const part = Number(params.part);
  if (!unit || !Number.isInteger(part) || part < 1 || part > unit.parts.length) return <Redirect href="/journey" />;
  return <Story key={partId(unit.id, part)} unit={unit} part={part} />;
}

type CardProps = {
  chips: number[];
  source: string;
  heading?: string;
  text: string;
  note?: string;
  onAyah: (a: number) => void;
};

/**
 * D140: the side of the story is a real, thin branch (was a straight line): a gently wavy stem shading gold-brown,
 * a bud on a short twig at each beat and a small leaf on alternating sides. Each card draws its own piece; every
 * piece starts and ends on the centre line, so the pieces join into one branch.
 */
function BranchRail({ flip }: { flip: boolean }) {
  const [h, setH] = useState(0);
  const len = h; // the rail reaches into the 14 dp gap to the next card (marginBottom -14), so the pieces join
  let stem = '';
  for (let y = 0; y <= len; y += 4) {
    const x = 10 + 2.4 * Math.sin((y / len) * Math.PI * 2);
    stem += `${y === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  const side = flip ? -1 : 1;
  return (
    <View style={styles.rail} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))} pointerEvents="none">
      {h > 0 ? (
        <Svg width={20} height={len} style={styles.railSvg}>
          <Defs>
            <SvgGradient id="stem" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lc('#B8925A')} />
              <Stop offset="1" stopColor={lc('#6B4F2F')} />
            </SvgGradient>
          </Defs>
          <Path d={stem} stroke="url(#stem)" strokeWidth={2.4} strokeLinecap="round" fill="none" />
          {/* the twig and the bud where the dot was */}
          <Path d={`M${10 + 1.5 * side} 25 C${10 + 4 * side} 23 ${10 + 6 * side} 22 ${10 + 8 * side} 21`} stroke={lc('#8A6A43')} strokeWidth={1.3} strokeLinecap="round" fill="none" />
          <Ellipse cx={10 + 8.5 * side} cy={20} rx={2.6} ry={3.4} fill={colors.gold} />
          {/* a small leaf on the other side */}
          <Path
            d={`M10 44 C${10 - 4 * side} 36 ${10 - 10 * side} 35 ${10 - 13 * side} 38 C${10 - 9 * side} 45 ${10 - 4 * side} 46 10 44 Z`}
            fill={colors.leaf}
          />
        </Svg>
      ) : null}
    </View>
  );
}

function BeatCard({ chips, source, heading, text, note, onAyah }: CardProps) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const [open, setOpen] = useState(false);
  const long = text.length > LONG;
  // The leaves of the side vine alternate left and right (D-Story).
  const flip = chips[0] % 4 === 3;
  return (
    <View style={styles.beatRow}>
      <BranchRail flip={flip} />
      <View style={styles.beat}>
        <View style={styles.chips}>
          {chips.map((a) => (
            <Pressable
              key={a}
              accessibilityRole="button"
              accessibilityLabel={t('story.ayahN', {
                n: localizeDigits(a, digits),
              })}
              onPress={() => onAyah(a)}
              hitSlop={6}
              style={styles.chip}
            >
              <AppText style={styles.chipText}>{localizeDigits(a, digits)}</AppText>
            </Pressable>
          ))}
          <AppText style={styles.source}>{source}</AppText>
        </View>
        {heading ? <AppText style={styles.beatHeading}>{heading}</AppText> : null}
        <AppText style={styles.beatText} numberOfLines={long && !open ? 4 : undefined}>
          {text}
        </AppText>
        {note && (!long || open) ? <AppText style={styles.note}>{note}</AppText> : null}
        {long ? (
          <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={styles.more}>
            <AppText style={styles.moreText}>{open ? t('story.readLess') : t('story.readMore')}</AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** The story view (D-Story, D-StoryPart): recap, cards with their ayat and source, then the blossom. */
function Story({ unit, part }: { unit: StoryUnit; part: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits, weekend } = useAppStore();
  const content = loadSurah(unit.surah);
  const info = SURAHS[unit.surah - 1];
  const surahName = language === 'ar' ? info.ar : info.en;
  const [revealed] = useState(() => revealedParts());
  const rec = useRecitation();
  useRecitationEvents();
  useEffect(() => () => stopAyah(), []);
  const [today] = useState(() => storyClock(Date.now(), usePrayerStore.getState().days).day);
  // The line of the day: only for a part opened today (re-reading an old story takes none).
  const [celebration] = useState(() =>
    blossomRows().some((b) => b.id === `blossom:${unit.id}:${part}` && b.date === today) ? takeCelebration('story') : null,
  );
  const [offeredToday] = useState(() => progressRows().some((r) => r.availableOn === today));
  const [recap, setRecap] = useState(false);
  const [peek, setPeek] = useState<number | null>(null);
  const [reciter, setReciterState] = useState(getReciter);
  const [picking, setPicking] = useState(false);
  const loadingAyah = rec.state === 'loading' ? Number(rec.key.split(':')[1]) || 0 : 0;

  if (!revealed.has(partId(unit.id, part))) {
    return (
      <Redirect
        href={{
          pathname: '/reader/[unitId]/[part]',
          params: { unitId: unit.id, part: String(part) },
        }}
      />
    );
  }

  const ayat = partAyat(unit, part);
  const [from, to] = unit.parts[part - 1];
  const total = unit.parts.length;
  const bloomed = revealedCount(unit, revealed);
  const num = (n: number | string) => localizeDigits(n, digits);
  const title = unit.title[language];
  const tafsir = language === 'ar' ? content.tafsirAr : content.tafsirEn;
  const asbab = language === 'ar' ? asbabFor(unit.surah, from, to) : [];
  const inPart = (a: number, b: number) => ayat.filter((x) => x >= a && x <= b);

  const next = currentPart(unitsOf(unit.track), revealed);
  // A carried-over part finished before tonight's new one: the next can still come tonight.
  const whenText =
    !offeredToday && trackOn(today, weekend) === unit.track ? t('story.whenTonight') : whenLabel(nextSession(unit.track, today, weekend), language);
  const same = next?.unit.id === unit.id;
  const quoted = (text: string) => (language === 'ar' ? `«${text}»` : `“${text}”`);
  const nextRange = next ? next.unit.parts[next.part - 1] : null;

  return (
    <ScreenBackground>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <StoryHeader
            title={title}
            subtitle={
              total > 1
                ? t('story.part', { n: num(part), total: num(total) })
                : `${t('mushaf.surahTitle', { name: surahName })} · ${t(unit.type === 'story' ? 'story.kindStory' : 'story.kindTafseer')}`
            }
          />

          {total > 1 && bloomed > 1 ? (
            <View style={styles.parts}>
              {unit.parts.map((_, i) =>
                revealed.has(partId(unit.id, i + 1)) ? (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i + 1 === part }}
                    accessibilityLabel={t('story.part', {
                      n: num(i + 1),
                      total: num(total),
                    })}
                    onPress={() =>
                      router.replace({
                        pathname: '/story/[unitId]/[part]',
                        params: { unitId: unit.id, part: String(i + 1) },
                      })
                    }
                    style={[styles.partChip, i + 1 === part && styles.partChipOn]}
                  >
                    <AppText style={styles.chipText}>{num(i + 1)}</AppText>
                  </Pressable>
                ) : null,
              )}
            </View>
          ) : null}

          <View style={styles.recap}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: recap }} onPress={() => setRecap(!recap)} style={styles.recapHead}>
              <AppText style={styles.recapText}>{t('story.recap', { range: num(`${from}–${to}`) })}</AppText>
              <ChevronIcon color={colors.leafGlow} up={recap} />
            </Pressable>
            {recap ? (
              // D140: the reciter is shown and can be changed here (tapping an ayah recites it in that voice).
              <View style={styles.reciterRow}>
                <ReciterChip
                  name={language === 'ar' ? reciter.ar : reciter.en}
                  onPress={() => setPicking(true)}
                  loading={rec.state === 'loading' && loadingAyah ? t('recite.loadingAyah', { n: num(loadingAyah) }) : undefined}
                  playing={rec.state === 'playing' && ayat.some((a) => rec.key === verseKey(content.n, a))}
                  onStop={stopAyah}
                />
                <AppText style={styles.reciterHint}>{t('recite.tapHint')}</AppText>
              </View>
            ) : null}
            {recap ? (
              <AppText style={styles.quran}>
                {ayat.map((a) => (
                  <AppText
                    key={a}
                    onPress={() => toggleAyah(content.n, a)}
                    style={[styles.quran, rec.key === verseKey(content.n, a) && rec.state === 'playing' && styles.reciting, rec.key === verseKey(content.n, a) && rec.state === 'loading' && styles.loadingAyah]}
                  >
                    {`${content.ar[a - 1]} ﴿${localizeDigits(a, 'arab')}﴾ `}
                  </AppText>
                ))}
              </AppText>
            ) : null}
          </View>

          <AppText accessibilityRole="header" style={styles.heading}>
            {t(unit.type === 'story' ? 'story.headingStory' : 'story.headingTafseer')}
          </AppText>
          {language === 'en' ? <AppText style={styles.note}>{t('story.note')}</AppText> : null}

          {asbab.map((a) => (
            <BeatCard
              key={`asbab-${a.from}`}
              chips={inPart(a.from, a.to)}
              source={t('story.sourceWahidi')}
              heading={t('story.asbab')}
              text={a.narration}
              note={a.chain}
              onAyah={setPeek}
            />
          ))}
          {tafsirBeats(tafsir, from, to).map((b) => (
            <BeatCard key={b.from} chips={inPart(b.from, b.to)} source={t('story.sourceMukhtasar')} text={b.text} onAyah={setPeek} />
          ))}

          <View style={styles.closing}>
            <LinearGradient colors={lcs(['rgba(247,200,184,0.1)', 'rgba(247,200,184,0)'] as const)} style={styles.closingGlow} />
            <BlossomArt blooms={total > 1 ? bloomed : 1} bud={total > 1 && bloomed < total} />
            {total > 1 && bloomed === total ? (
              <AppText style={styles.closingTitle}>{t(unit.type === 'story' ? 'story.finishedStory' : 'story.finishedTafseer', { title })}</AppText>
            ) : null}
            <AppText style={total > 1 && bloomed === total ? styles.closingSub : styles.closingTitle}>
              {total > 1 ? t('story.blossomTwig', { title }) : t('story.blossom')}
            </AppText>
            {total > 1 && bloomed < total ? <AppText style={styles.closingSub}>{t('story.blooms', { n: num(bloomed), total: num(total) })}</AppText> : null}
            {next && nextRange ? (
              <View style={styles.next}>
                <AppText style={styles.nextWhen}>
                  {t(same ? 'story.continues' : 'story.nextStory', {
                    when: whenText,
                  })}
                </AppText>
                <AppText style={styles.nextTitle}>
                  {same
                    ? t('journey.partMeta', {
                        n: num(next.part),
                        total: num(total),
                        surah: t('mushaf.surahTitle', { name: surahName }),
                        range: num(`${nextRange[0]}–${nextRange[1]}`),
                      })
                    : quoted(next.unit.teaser?.[language] ?? next.unit.title[language])}
                </AppText>
              </View>
            ) : null}
            <CelebrationCard line={celebration} />
            <StoryHadith unitId={unit.id} />
            <GoldButton label={t('story.backToTree')} onPress={() => router.dismissTo('/')} style={styles.button} />
          </View>

          <AppText style={styles.footer}>{t('story.footer')}</AppText>
        </ScrollView>
      </SafeAreaView>
      <AyahPeek content={content} surahName={surahName} ayah={peek} onClose={() => setPeek(null)} />
      <ReciterSheet visible={picking} onClose={() => setPicking(false)} preview={{ surah: content.n, ayah: from }} onPicked={setReciterState} />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1 },
    content: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 24,
      gap: 14,
    },
    parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    partChip: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.borderMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    partChipOn: {
      borderColor: colors.gold,
      backgroundColor: 'rgba(240,207,133,0.15)',
    },
    recap: {
      borderRadius: 22,
      backgroundColor: 'rgba(18,34,28,0.7)',
      borderWidth: 1,
      borderColor: 'rgba(226,189,107,0.3)',
      paddingHorizontal: 16,
      paddingVertical: 4,
    },
    recapHead: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    recapText: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 23,
      color: colors.leafGlow,
    },
    reciterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
    reciterHint: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    reciting: { color: colors.gold, backgroundColor: 'rgba(240,207,133,0.12)' },
    loadingAyah: { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.gold, backgroundColor: 'rgba(240,207,133,0.06)' },
    quran: {
      fontFamily: fonts.quran,
      // Natural line height: a tighter one cuts off Amiri Quran's low marks.
      fontSize: 24,
      color: '#F6F3EA',
      textAlign: 'justify',
      writingDirection: 'rtl',
      direction: 'rtl',
    },
    heading: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 28,
      color: colors.gold,
    },
    beatRow: { flexDirection: 'row', gap: 8 },
    rail: { width: 20, marginBottom: -14 },
    railSvg: { position: 'absolute', top: 0, left: 0 },
    railLine: {
      position: 'absolute',
      top: 0,
      bottom: -14,
      width: 2,
      backgroundColor: '#7A6546',
    },
    railDot: {
      marginTop: 22,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.gold,
    },
    leaf: { marginTop: 28 },
    leafFlip: { transform: [{ scaleX: -1 }] },
    beat: {
      flex: 1,
      borderRadius: 20,
      backgroundColor: 'rgba(30,48,42,0.72)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.18)',
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 8,
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
    },
    chip: {
      minWidth: 32,
      height: 32,
      borderRadius: 16,
      paddingHorizontal: 6,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.7)',
      backgroundColor: 'rgba(240,207,133,0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipText: { fontSize: 14, lineHeight: 20, color: colors.gold },
    source: {
      marginStart: 'auto',
      fontSize: 12,
      lineHeight: 18,
      color: colors.textSubtle,
    },
    beatHeading: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 23,
      color: colors.leafGlow,
    },
    beatText: { fontSize: 17, lineHeight: 31, color: '#F2EEE3' },
    note: { fontSize: 12, lineHeight: 20, color: colors.textSubtle },
    more: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
    moreText: { fontSize: 14, lineHeight: 22, color: colors.gold },
    closing: {
      borderRadius: 26,
      backgroundColor: '#12201B',
      borderWidth: 1,
      borderColor: 'rgba(226,189,107,0.35)',
      paddingHorizontal: 18,
      paddingBottom: 20,
      alignItems: 'center',
      gap: 8,
      overflow: 'hidden',
    },
    closingGlow: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 220,
    },
    closingTitle: {
      fontFamily: fonts.bold,
      fontSize: 20,
      lineHeight: 32,
      color: colors.textStrong,
      textAlign: 'center',
    },
    closingSub: {
      fontSize: 14,
      lineHeight: 23,
      color: colors.textMuted,
      textAlign: 'center',
    },
    next: {
      alignSelf: 'stretch',
      marginTop: 6,
      borderRadius: 18,
      backgroundColor: 'rgba(240,207,133,0.08)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.4)',
      paddingHorizontal: 14,
      paddingVertical: 12,
      alignItems: 'center',
      gap: 4,
    },
    nextWhen: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.gold,
      textAlign: 'center',
    },
    nextTitle: {
      fontFamily: fonts.bold,
      fontSize: 17,
      lineHeight: 27,
      color: colors.textStrong,
      textAlign: 'center',
    },
    button: { alignSelf: 'stretch', marginTop: 8 },
    footer: {
      fontSize: 12,
      lineHeight: 20,
      color: colors.textFaint,
      textAlign: 'center',
    },
  }),
);
