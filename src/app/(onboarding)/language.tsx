import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setOnbStep, SETUP_STEPS, stepIndex } from '@/features/onboarding/steps';
import i18n from '@/i18n';
import type { Language } from '@/lib/direction';
import { defaultDigitsFor, localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { GlowBackground } from '@/ui/components/GlowBackground';
import { CheckIcon } from '@/ui/components/Icons';
import { StepDots } from '@/ui/components/StepDots';
import { AppMark } from '@/ui/illustrations/AppMark';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Both languages are always on the screen, so these words are not in the dictionaries. */
const OPTIONS: { key: Language; label: string; hello: string; ask: string }[] = [
  { key: 'ar', label: 'العربية', hello: 'السلام عليكم', ask: 'اختر لغتك' },
  { key: 'en', label: 'English', hello: 'Peace be upon you', ask: 'Choose your language' },
];

/**
 * Onboarding 1 — language (D169; «ج · قائمة هادئة», chosen 2026-12-26): the app's mark, its name and the question in both
 * languages at once, then one wide row for each language, written from its own side.
 * The choice is applied on «التالي», which reloads the app only when the writing direction changes (onboarding then
 * resumes at «من أنت؟»). A phone on its side shows the two halves next to each other.
 */
export default function LanguageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width > height;
  const { language, setLanguage } = useAppStore();
  const [pick, setPick] = useState<Language>(language);
  const t = i18n.getFixedT(pick);
  const digits = defaultDigitsFor(pick);
  // The mark gives way first on a short phone or with large text, so «التالي» always fits.
  const room = height - insets.top - insets.bottom - 470 * Math.max(1, Math.min(fontScale, 1.4));
  const mark = wide ? 96 : Math.max(72, Math.min(168, room * 0.62));

  const next = async () => {
    setOnbStep('gender');
    if (pick !== language) await setLanguage(pick);
    router.replace('/gender');
  };

  const total = SETUP_STEPS.length;
  const index = stepIndex('language');

  const names = (
    <View style={styles.names}>
      <AppMark size={mark} ground={false} />
      <AppText accessibilityRole="header" style={styles.title}>
        {i18n.getFixedT('ar')('app.name')}
      </AppText>
      <AppText style={styles.latin}>{i18n.getFixedT('en')('app.name')}</AppText>
      <View style={styles.ask}>
        <AppText style={styles.askText}>{OPTIONS[0].ask}</AppText>
        <View style={styles.dot} />
        <AppText style={styles.askText}>{OPTIONS[1].ask}</AppText>
      </View>
    </View>
  );
  const rows = (
    <View accessibilityRole="radiogroup" style={[styles.rows, wide && styles.rowsWide]}>
      {OPTIONS.map((o) => {
        const on = o.key === pick;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityLabel={`${o.label}، ${o.hello}`}
            accessibilityState={{ checked: on }}
            onPress={() => setPick(o.key)}
            style={[styles.row, { direction: o.key === 'ar' ? 'rtl' : 'ltr' }, on && styles.rowOn]}
          >
            <View style={styles.words}>
              <AppText style={styles.label}>{o.label}</AppText>
              <AppText style={styles.hello}>{o.hello}</AppText>
            </View>
            <View style={[styles.tick, on && styles.tickOn]}>{on ? <CheckIcon size={16} color={colors.onGold} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
  const actions = (
    <View style={[styles.actions, !wide && styles.bottom]}>
      <GoldButton label={t('onb.next')} onPress={() => void next()} />
      <StepDots count={total} index={index} label={t('onb.stepOf', { n: localizeDigits(index + 1, digits), total: localizeDigits(total, digits) })} />
    </View>
  );

  return (
    <GlowBackground glow="120,220,170" glowOpacity={0.18} rx={80} ry={45} cy={34} stars maxWidth={wide ? 900 : undefined}>
      {wide ? (
        <View style={[styles.side, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.half}>
            {names}
            {actions}
          </View>
          <View style={styles.half}>{rows}</View>
        </View>
      ) : (
        <View style={[styles.body, { paddingTop: insets.top + Math.max(12, room * 0.2), paddingBottom: 34 + insets.bottom }]}>
          {names}
          {rows}
          {actions}
        </View>
      )}
    </GlowBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    body: { flexGrow: 1, paddingHorizontal: 24 },
    side: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 32, paddingHorizontal: 24 },
    half: { flex: 1, gap: 14 },
    names: { alignItems: 'center' },
    title: {
      marginTop: 10,
      textAlign: 'center',
      fontFamily: fonts.bold,
      fontSize: 30,
      lineHeight: 44,
      color: colors.textStrong,
      textShadowColor: 'rgba(240,207,133,0.35)', // makeStyles converts it for the light scheme
      textShadowRadius: 22,
    },
    latin: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 18, lineHeight: 27, color: colors.textMuted },
    // One order in both directions, so the page never jumps.
    ask: { direction: 'rtl', marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 12 },
    askText: { fontSize: 16, lineHeight: 26, color: colors.gold },
    dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(240,207,133,0.4)' },
    rows: { marginTop: 22, gap: 12 },
    rowsWide: { marginTop: 0 },
    row: {
      minHeight: 78,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 24,
      borderWidth: 1.5,
      borderColor: 'rgba(169,181,174,0.22)',
      backgroundColor: 'rgba(255,255,255,0.04)',
    },
    rowOn: { borderColor: colors.gold, backgroundColor: 'rgba(240,207,133,0.10)' },
    words: { flex: 1, alignItems: 'flex-start' },
    label: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 30, color: colors.textStrong },
    hello: { fontSize: 14, lineHeight: 22, color: colors.textMuted },
    tick: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(169,181,174,0.4)' },
    tickOn: { borderColor: colors.gold, backgroundColor: colors.gold },
    actions: { gap: 14 },
    bottom: { marginTop: 'auto', paddingTop: 20 },
  }),
);
