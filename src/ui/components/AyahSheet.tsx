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
import { StarIcon } from '@/ui/components/Icons';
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

/** Tap an ayah (D-MushafRead): the translation and the short tafsir, always open (D39). */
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
                style={[styles.play, busy && styles.playOn]}
              >
                <AppText style={[styles.playText, busy && styles.playTextOn]}>
                  {rec.state === 'loading' && mine ? t('recite.loading') : busy ? `■  ${t('recite.stop')}` : `▶  ${t('recite.play')}`}
                </AppText>
              </Pressable>
              {/* D140: the chip opens the reciter list (it used to cycle through the three). */}
              <ReciterChip name={language === 'ar' ? reciter.ar : reciter.en} onPress={() => setPicking(true)} />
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
        <ScrollView style={{ maxHeight: height * 0.45 }} contentContainerStyle={styles.scroll}>
          {language === 'en' || showTranslation ? (
            <View style={styles.block}>
              <AppText style={styles.heading}>{t('mushaf.translationTitle')}</AppText>
              <AppText style={styles.text}>{content.en[i]}</AppText>
              {content.enNotes[i] ? <AppText style={styles.source}>{content.enNotes[i]}</AppText> : null}
              <AppText style={styles.source}>{t('mushaf.translationSource')}</AppText>
            </View>
          ) : null}
          <View style={styles.block}>
            <AppText style={styles.heading}>{t('mushaf.tafsir')}</AppText>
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
      justifyContent: 'space-between',
    },
    at: { fontSize: 14, lineHeight: 22, color: colors.gold },
    close: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(255,255,255,0.06)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeText: { fontSize: 20, lineHeight: 26, color: colors.textMuted },
    scroll: { gap: 14 },
    listen: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingVertical: 6 },
    play: {
      minHeight: 48,
      borderRadius: 24,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.55)',
      backgroundColor: 'rgba(240,207,133,0.1)',
    },
    playOn: { backgroundColor: colors.gold },
    playText: { fontSize: 15, lineHeight: 24, color: colors.gold },
    playTextOn: { color: '#1A1408' },
    reciter: { minHeight: 48, justifyContent: 'center', flexShrink: 1 },
    reciterText: { fontSize: 13, lineHeight: 20, color: colors.textSubtle, textDecorationLine: 'underline' },
    err: { width: '100%', fontSize: 13, lineHeight: 20, color: colors.textMuted },
    block: { gap: 6 },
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
