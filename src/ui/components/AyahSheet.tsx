import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { SurahContent } from '@/features/quran/content';
import { ayahKey } from '@/features/quran/mushaf';
import { playAyah, stopAyah, toggleAyah, useRecitation, useRecitationEvents, verseKey } from '@/features/quran/recitation';
import { getReciter } from '@/features/quran/reciters';
import { ReciterChip, ReciterSheet } from '@/ui/components/ReciterSheet';
import { markSeen } from '@/features/quran/readingRepo';
import { revealedParts } from '@/features/story/storyRepo';
import { partId, partOfAyah } from '@/features/story/units';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { BookIcon, GlobeIcon, StarIcon } from '@/ui/components/Icons';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Props = {
  content: SurahContent;
  surahName: string;
  ayah: number | null;
  showTranslation: boolean;
  onClose: () => void;
  onMarked?: () => void;
};

/**
 * Tap an ayah (D-MushafRead): the ayah itself in the mushaf font with «استمع», then the translation and the short tafsir,
 * always open (D39). Design §٥٢ (D169): a fixed header, a gold-edged ayah card, two soft cards; up to 80% of the screen.
 */
export function AyahSheet({ content, surahName, ayah, showTranslation, onClose, onMarked }: Props) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const { height } = useWindowDimensions();
  const router = useRouter();
  const [marked, setMarked] = useState<number | null>(null);
  const [reciter, setReciterState] = useState(getReciter);
  const [picking, setPicking] = useState(false);
  const rec = useRecitation();
  useRecitationEvents();
  // Closing the sheet, or moving to another ayah, stops the recitation.
  useEffect(() => () => stopAyah(), [ayah]);

  let body = null;
  if (ayah) {
    const i = ayah - 1;
    const missing = language === 'en' && !content.tafsirEn[i];
    const tafsir = language === 'en' && !missing ? content.tafsirEn[i] : content.tafsirAr[i];
    // Story ayat link to the journey; the story itself stays locked until it is read there (D39).
    const story = partOfAyah(content.n, ayah);
    const open = !!story && revealedParts().has(partId(story.unit.id, story.part));
    const openStory = () => {
      if (!story) return;
      onClose();
      if (open)
        router.push({
          pathname: '/story/[unitId]/[part]',
          params: { unitId: story.unit.id, part: String(story.part) },
        });
      else router.dismissTo('/journey');
    };
    body = (
      <>
        <View style={styles.head}>
          <View style={styles.num}>
            <AppText style={styles.numText} numberOfLines={1} adjustsFontSizeToFit>
              {localizeDigits(ayah, digits)}
            </AppText>
          </View>
          <AppText accessibilityRole="header" style={styles.at}>
            {t('mushaf.position', {
              surah: surahName,
              ayah: localizeDigits(ayah, digits),
            })}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.close}>
            <AppText style={styles.closeText}>×</AppText>
          </Pressable>
        </View>
        <ScrollView nestedScrollEnabled style={{ maxHeight: height * 0.72 }} contentContainerStyle={styles.scroll}>
          <View style={styles.ayahCard}>
            <AppText style={styles.ayah}>
              {content.ar[i]}
              <AppText style={styles.ayahNum}>{` ﴿${localizeDigits(ayah, 'arab')}﴾`}</AppText>
            </AppText>
            {(() => {
              const mine = rec.key === verseKey(content.n, ayah);
              const busy = mine && (rec.state === 'loading' || rec.state === 'playing');
              const err = mine && rec.state === 'error' ? t(`recite.err_${rec.code}`, { defaultValue: t('recite.err_failed') }) : null;
              return (
                <View style={styles.listen}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ busy: mine && rec.state === 'loading' }}
                    onPress={() => toggleAyah(content.n, ayah)}
                    style={[styles.play, busy && styles.playBusy]}
                  >
                    <AppText style={[styles.playText, busy && styles.playTextBusy]}>
                      {rec.state === 'loading' && mine ? t('recite.loading') : busy ? `■  ${t('recite.stop')}` : `▶  ${t('recite.play')}`}
                    </AppText>
                  </Pressable>
                  {/* D140: the chip opens the reciter list (it used to cycle through the three). */}
                  <ReciterChip name={language === 'ar' ? reciter.ar : reciter.en} onPress={() => setPicking(true)} style={styles.reciterChip} />
                  <ReciterSheet
                    visible={picking}
                    onClose={() => setPicking(false)}
                    preview={{ surah: content.n, ayah }}
                    onPicked={(r) => {
                      setReciterState(r);
                      if (busy) playAyah(content.n, ayah);
                    }}
                  />
                  {err ? <AppText style={styles.err}>{err}</AppText> : null}
                </View>
              );
            })()}
          </View>
          {language === 'en' || showTranslation ? (
            <View style={styles.block}>
              <View style={styles.headingRow}>
                <GlobeIcon size={15} color={colors.leafGlow} />
                <AppText style={styles.heading}>{t('mushaf.translationTitle')}</AppText>
              </View>
              <AppText style={styles.text}>{content.en[i]}</AppText>
              {content.enNotes[i] ? <AppText style={styles.source}>{content.enNotes[i]}</AppText> : null}
              <AppText style={styles.source}>{t('mushaf.translationSource')}</AppText>
            </View>
          ) : null}
          <View style={styles.block}>
            <View style={styles.headingRow}>
              <BookIcon size={15} color={colors.leafGlow} />
              <AppText style={styles.heading}>{t('mushaf.tafsir')}</AppText>
            </View>
            {missing ? <AppText style={styles.source}>{t('mushaf.noEnglishTafsir')}</AppText> : null}
            <AppText style={[styles.text, missing && styles.arabic]}>{tafsir}</AppText>
            <AppText style={styles.source}>{t('mushaf.tafsirSource')}</AppText>
          </View>
          {story ? (
            <Pressable accessibilityRole="link" onPress={openStory} style={styles.story}>
              <StarIcon color={colors.gold} />
              <AppText style={styles.storyText}>
                {open ? t('mushaf.readStory') : t(story.unit.type === 'story' ? 'mushaf.inStory' : 'mushaf.inTafseer', { title: story.unit.title[language] })}
              </AppText>
            </Pressable>
          ) : null}
          {/* «علِّم حتى هنا»: a reader who read a surah before the app records it up to this ayah in one tap. */}
          {ayah > 1 ? (
            <Pressable
              accessibilityRole="button"
              disabled={marked === ayah}
              onPress={() => {
                markSeen(
                  Array.from({ length: ayah }, (_, k) => ayahKey(content.n, k + 1)),
                  'mushaf',
                );
                setMarked(ayah);
                onMarked?.();
              }}
              style={styles.mark}
            >
              <AppText style={styles.markText}>{marked === ayah ? t('mushaf.markedUpTo') : t('mushaf.markUpTo')}</AppText>
            </Pressable>
          ) : null}
        </ScrollView>
      </>
    );
  }

  return (
    <Sheet visible={!!ayah} onClose={onClose}>
      {body}
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingBottom: 8,
    },
    /** The ayah number in a small gold-rimmed medallion. */
    num: {
      minWidth: 34,
      height: 34,
      paddingHorizontal: 4,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.55)',
      backgroundColor: 'rgba(29,58,45,0.7)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    numText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 20, color: colors.gold },
    at: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.gold },
    close: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(255,255,255,0.06)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeText: { fontSize: 20, lineHeight: 26, color: colors.textMuted },
    scroll: { gap: 12, paddingBottom: 4 },
    /** The ayah itself (§٥٢): a thin gold edge on a faint warm glow; «استمع» and the reciter under it. */
    ayahCard: {
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.42)',
      backgroundColor: 'rgba(240,207,133,0.06)',
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 12,
      gap: 10,
    },
    // Natural line height (as in the mushaf): a tighter one cuts off Amiri Quran's low marks on Android.
    ayah: { fontFamily: fonts.quran, fontSize: 24, color: '#F2EEE3', textAlign: 'center', writingDirection: 'rtl' },
    ayahNum: { fontFamily: fonts.quran, color: colors.gold },
    listen: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
    // As tall and round as «استمع» (owner: «the two buttons here must have the same height», §٥٦ب).
    reciterChip: { minHeight: 48, borderRadius: 24, paddingHorizontal: 16, alignSelf: 'center' },
    play: {
      minHeight: 48,
      borderRadius: 24,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.gold,
      backgroundColor: colors.gold,
    },
    // Playing: the quiet outlined look, so «■ إيقاف» reads as the other state.
    playBusy: { borderColor: 'rgba(240,207,133,0.55)', backgroundColor: 'rgba(240,207,133,0.1)' },
    playText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, color: colors.onGold },
    playTextBusy: { color: colors.gold },
    reciter: { minHeight: 48, justifyContent: 'center', flexShrink: 1 },
    reciterText: { fontSize: 13, lineHeight: 20, color: colors.textSubtle, textDecorationLine: 'underline' },
    err: { width: '100%', fontSize: 13, lineHeight: 20, color: colors.textMuted },
    block: {
      gap: 6,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.18)',
      backgroundColor: 'rgba(255,255,255,0.035)',
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    headingRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    heading: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 23,
      color: colors.leafGlow,
    },
    text: { fontSize: 17, lineHeight: 31, color: '#F2EEE3' },
    source: { fontSize: 12, lineHeight: 19, color: colors.textSubtle },
    story: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: 'rgba(240,207,133,0.08)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.4)',
    },
    mark: {
      minHeight: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.35)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    markText: { fontSize: 15, lineHeight: 24, color: colors.text },
    storyText: {
      flex: 1,
      fontSize: 15,
      lineHeight: 24,
      color: colors.textStrong,
    },
    /** The Arabic tafsir shown in the English layout. */
    arabic: { textAlign: 'right', writingDirection: 'rtl' },
  }),
);
