import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, Share, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { HeenRecord } from '@/features/hadith/heen';
import { isSaved, toggleSaved } from '@/features/hadith/saved';
import { label, splitNarrator, splitWord, titleInText } from '@/features/hadith/text';
import { AppText } from '@/ui/components/AppText';
import { CheckIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** One thin gold corner of the manuscript frame; the other three are this one mirrored (design §33). */
function Corner({ at }: { at: 'tl' | 'tr' | 'bl' | 'br' }) {
  const flipX = at === 'tr' || at === 'br';
  const flipY = at === 'bl' || at === 'br';
  return (
    <View
      pointerEvents="none"
      style={[
        styles.corner,
        at[0] === 't' ? { top: 7 } : { bottom: 7 },
        // React Native swaps left/right in right-to-left layouts; the corners are physical, so swap back.
        (at[1] === 'l') !== I18nManager.isRTL ? { left: 7 } : { right: 7 },
        { transform: [{ scaleX: flipX ? -1 : 1 }, { scaleY: flipY ? -1 : 1 }] },
      ]}
    >
      <Svg width={14} height={14} viewBox="0 0 20 20">
        <Path d="M2 18V6a4 4 0 0 1 4-4h12" fill="none" stroke={colors.gold} strokeOpacity={0.7} strokeWidth={1.6} strokeLinecap="round" />
        <Circle cx={6} cy={6} r={1.6} fill={colors.gold} fillOpacity={0.7} />
      </Svg>
    </View>
  );
}

/** A leaf for a benefit's bullet. */
function Bullet() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" style={styles.bullet}>
      <Path d="M4 20C4 9 10 4 20 4c0 10-5 16-16 16z" fill={colors.leafGlow} fillOpacity={0.85} />
    </Svg>
  );
}

function BookmarkIcon({ on }: { on: boolean }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M6 3h12v18l-6-4.5L6 21z" fill={on ? colors.onGold : 'none'} stroke={on ? colors.onGold : colors.gold} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

function ShareIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * One hadith exactly as HadeethEnc.com gives it (M13b), laid out as a manuscript page (D143): the narrator small and
 * gold, the Prophet's words large in a thin gold frame with the title phrase highlighted INSIDE them (the title is an
 * excerpt of the text, so it is never printed twice; when it is not in the text it is a small heading above the card),
 * then the grade chips, the explanation, the benefits and the word meanings, and save / share. Nothing is rewritten.
 */
export function HeenView({ rec, lang }: { rec: HeenRecord; lang: 'ar' | 'en' }) {
  const id = rec.i;
  const en = lang === 'en' ? rec.en : undefined;
  const view = en
    ? { title: en.t, text: en.x, expl: en.e, hints: en.b, grade: en.g, tag: en.k }
    : { title: rec.t, text: rec.x, expl: rec.e, hints: rec.b, grade: rec.g, tag: rec.k };
  const { t } = useTranslation();
  const [saved, setSaved] = useState(() => isSaved(id));
  const rtl = !en;
  const tag = label(view.tag);
  const grade = label(view.grade);
  const share = () => void Share.share({ message: `${view.text}\n\n${t('hadith.shareFrom')}` });
  // Arabic: narrator + words, with the title phrase marked inside the words. English: the translation as it is, with the
  // title once as a small heading (the Arabic phrase is not in the English text).
  const parts = rtl ? splitNarrator(view.text) : { narrator: '', matn: view.text };
  const found = rtl ? titleInText(view.title, parts.matn) : null;
  const heading = found === null ? view.title : '';
  const words = rtl ? rec.w.map(splitWord).filter((w): w is { word: string; meaning: string } => w !== null) : [];
  const align = rtl ? styles.rtl : styles.ltr;
  return (
    <View style={styles.wrap}>
      {heading ? <AppText style={[styles.heading, align]}>{heading}</AppText> : null}
      <View style={styles.card}>
        <Corner at="tl" />
        <Corner at="tr" />
        <Corner at="bl" />
        <Corner at="br" />
        {parts.narrator ? <AppText style={styles.narrator}>{parts.narrator}</AppText> : null}
        <AppText style={styles.matn}>
          {found && found.kind === 'part' ? (
            <>
              {found.before}
              <AppText style={styles.mark}>{found.match}</AppText>
              {found.after}
            </>
          ) : (
            parts.matn
          )}
        </AppText>
        <View style={styles.chips}>
          {tag ? (
            <View style={[styles.chip, styles.chipLeaf]}>
              <CheckIcon size={12} color={colors.leafGlow} strokeWidth={2.4} />
              <AppText style={styles.chipLeafText}>{tag}</AppText>
            </View>
          ) : null}
          {grade ? (
            <View style={[styles.chip, styles.chipGold]}>
              <AppText style={styles.chipGoldText}>{grade}</AppText>
            </View>
          ) : null}
        </View>
      </View>
      {view.expl ? (
        <View style={styles.explain}>
          <AppText style={[styles.blockTitle, align]}>{t('hadith.explanation')}</AppText>
          <AppText style={[styles.body, align]}>{view.expl}</AppText>
        </View>
      ) : null}
      {view.hints.length ? (
        <View style={styles.section}>
          <AppText style={[styles.blockTitle, align]}>{t('hadith.hints')}</AppText>
          {view.hints.map((h, i) => (
            <View key={i} style={styles.hintRow}>
              <Bullet />
              <AppText style={[styles.hintText, align]}>{h}</AppText>
            </View>
          ))}
        </View>
      ) : null}
      {words.length ? (
        <View style={styles.section}>
          <AppText style={[styles.blockTitle, align]}>{t('hadith.words')}</AppText>
          {words.map((w, i) => (
            <View key={i} style={[styles.wordRow, i > 0 && styles.wordDivider]}>
              {w.word ? <AppText style={styles.wordTerm}>{w.word}</AppText> : null}
              <AppText style={[styles.wordMeaning, !w.word && styles.wordAlone]}>{w.meaning}</AppText>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? t('hadith.saved') : t('hadith.save')}
          accessibilityState={{ selected: saved }}
          onPress={() => setSaved(toggleSaved(id))}
          style={[styles.round, saved && styles.roundOn]}
        >
          <BookmarkIcon on={saved} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('hadith.share')} onPress={share} style={styles.round}>
          <ShareIcon />
        </Pressable>
      </View>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: 14 },
    rtl: { textAlign: 'right', writingDirection: 'rtl' },
    ltr: { textAlign: 'left', writingDirection: 'ltr' },
    heading: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 22, color: colors.gold },
    card: {
      borderRadius: 24,
      borderWidth: 1.2,
      borderColor: 'rgba(240,207,133,0.5)',
      backgroundColor: colors.glass,
      paddingTop: 26,
      paddingBottom: 18,
      paddingHorizontal: 22,
      gap: 14,
      alignItems: 'center',
    },
    corner: { position: 'absolute', width: 14, height: 14 },
    narrator: { fontSize: 13, lineHeight: 21, color: colors.gold, textAlign: 'center', opacity: 0.9 },
    matn: { fontFamily: fonts.quran, fontSize: 23, lineHeight: 44, color: colors.textStrong, textAlign: 'center' },
    mark: { color: colors.goldLight },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
    chip: { paddingHorizontal: 12, minHeight: 28, borderRadius: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
    chipLeaf: { borderColor: 'rgba(143,211,174,0.6)' },
    chipLeafText: { fontSize: 12.5, lineHeight: 19, color: colors.leafGlow },
    chipGold: { borderColor: 'rgba(240,207,133,0.6)' },
    chipGoldText: { fontSize: 12.5, lineHeight: 19, color: colors.gold },
    explain: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.3)',
      backgroundColor: 'rgba(143,211,174,0.07)',
      padding: 16,
      gap: 8,
    },
    section: { gap: 10, paddingHorizontal: 4 },
    blockTitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.gold },
    body: { fontSize: 16, lineHeight: 28, color: colors.textStrong },
    hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    bullet: { marginTop: 8 },
    hintText: { flex: 1, fontSize: 16, lineHeight: 27, color: colors.textStrong },
    wordRow: { flexDirection: 'row', gap: 12, paddingVertical: 8, alignItems: 'flex-start' },
    wordDivider: { borderTopWidth: 1, borderTopColor: colors.hairline },
    wordTerm: { width: '36%', fontFamily: fonts.semibold, fontSize: 15, lineHeight: 24, color: colors.goldLight },
    wordMeaning: { flex: 1, fontSize: 15, lineHeight: 25, color: colors.textMuted },
    wordAlone: { width: '100%' },
    actions: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 4 },
    round: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    roundOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  }),
);
