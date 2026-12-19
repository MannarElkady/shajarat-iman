import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { playAyah, stopAyah, useRecitation, verseKey } from '@/features/quran/recitation';
import { getReciter, RECITERS, setReciter, type Reciter } from '@/features/quran/reciters';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { CheckIcon } from '@/ui/components/Icons';
import { LoadingRing, SoundBars } from '@/ui/components/ListenIndicator';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** A small speaker (the reciter chip). */
function SpeakerIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 9v6h4l5 4V5L8 9z" />
      <Path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
    </Svg>
  );
}

/**
 * The reciter list (D140): the three reciters already in the app, ▶ to hear the ayah in that voice first, a check on
 * the current one. Choosing saves it for every screen (story, ayah reading, reader, Quran space) and closes.
 */
export function ReciterSheet({
  visible,
  onClose,
  preview,
  onPicked,
}: {
  visible: boolean;
  onClose: () => void;
  /** The ayah ▶ plays (the one in view, else the first of the passage). */
  preview: { surah: number; ayah: number };
  onPicked?: (r: Reciter) => void;
}) {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const rec = useRecitation();
  const [current, setCurrent] = useState<Reciter>(getReciter);
  const [hearing, setHearing] = useState<string | null>(null);
  const close = () => {
    if (hearing) stopAyah();
    setHearing(null);
    onClose();
  };
  const previewing = (r: Reciter) => hearing === r.key && rec.key === verseKey(preview.surah, preview.ayah) && rec.state !== 'idle' && rec.state !== 'ended';
  return (
    <Sheet visible={visible} onClose={close}>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('recite.sheetTitle')}
      </AppText>
      {RECITERS.map((r) => {
        const on = r.key === current.key;
        const playing = previewing(r);
        return (
          <View key={r.key} style={[styles.row, on && styles.rowOn]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${playing ? t('recite.stop') : t('recite.play')} · ${language === 'ar' ? r.ar : r.en}`}
              onPress={() => {
                if (playing) {
                  stopAyah();
                  setHearing(null);
                } else {
                  setHearing(r.key);
                  playAyah(preview.surah, preview.ayah, r.folder);
                }
              }}
              style={styles.play}
              hitSlop={6}
            >
              <AppText style={styles.playText}>{playing ? '■' : '▶'}</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                setCurrent(setReciter(r.key));
                onPicked?.(getReciter());
                close();
              }}
              style={styles.pick}
            >
              <View style={styles.names}>
                <AppText style={styles.name}>{language === 'ar' ? r.ar : r.en}</AppText>
                <AppText style={styles.alt}>{language === 'ar' ? r.en : r.ar}</AppText>
              </View>
              <View style={[styles.radio, on && styles.radioOn]}>{on ? <CheckIcon color={colors.onGold} size={12} /> : null}</View>
            </Pressable>
          </View>
        );
      })}
      <AppText style={styles.note}>{t('recite.previewNote')}</AppText>
    </Sheet>
  );
}

/** «🔊 <reciter> ▾»: the slim gold chip that opens the list (story, ayah reading, ayah sheet). */
export function ReciterChip({
  onPress,
  name,
  loading,
  playing,
  onStop,
  style,
}: {
  onPress: () => void;
  name: string;
  /** Text while an ayah loads («جارٍ تحميل الآية ١…»); the chip shows a ring and cannot open the list. */
  loading?: string;
  /** An ayah is playing: sound bars and «■» (a tap stops it). */
  playing?: boolean;
  onStop?: () => void;
  /** Extra style after the chip's own (the ayah sheet makes it as tall as «استمع», §٥٦ب). */
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  if (loading || playing) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: !!loading }}
        accessibilityLabel={loading ?? t('recite.stop')}
        disabled={!!loading}
        onPress={onStop}
        style={[styles.chip, style]}
        hitSlop={6}
      >
        {loading ? <LoadingRing size={13} /> : <SoundBars height={11} />}
        <AppText numberOfLines={1} style={styles.chipText}>
          {loading ?? `${name} · ■`}
        </AppText>
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('recite.chipA11y', { name })} onPress={onPress} style={[styles.chip, style]} hitSlop={6}>
      <SpeakerIcon color={colors.gold} />
      <AppText numberOfLines={1} style={styles.chipText}>
        {name}
      </AppText>
      <AppText style={styles.caret}>▾</AppText>
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    title: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 28, color: colors.textStrong, marginBottom: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(169,181,174,0.25)', paddingHorizontal: 10, minHeight: 60 },
    rowOn: { borderColor: colors.gold, backgroundColor: 'rgba(240,207,133,0.08)' },
    play: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(95,176,138,0.25)' },
    playText: { fontSize: 13, lineHeight: 18, color: colors.gold },
    pick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
    names: { flex: 1 },
    name: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: colors.text },
    alt: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: 'rgba(240,207,133,0.6)', alignItems: 'center', justifyContent: 'center' },
    radioOn: { backgroundColor: colors.gold, borderColor: colors.gold },
    note: { fontSize: 12, lineHeight: 19, color: colors.textSubtle, marginTop: 4 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
      backgroundColor: 'rgba(240,207,133,0.08)',
      maxWidth: '75%',
    },
    chipText: { flexShrink: 1, fontSize: 13, lineHeight: 19, color: colors.gold },
    caret: { fontSize: 11, lineHeight: 16, color: colors.gold },
  }),
);
