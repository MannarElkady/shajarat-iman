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
import { StepDots } from '@/ui/components/StepDots';
import { LanguageArch } from '@/ui/illustrations/LanguageArch';
import { colors, fonts, makeStyles, type } from '@/ui/theme';

const OPTIONS: { key: Language; label: string }[] = [
  { key: 'ar', label: 'العربية' },
  { key: 'en', label: 'English' },
];

/**
 * Onboarding 1 — language (D169, design §٥٠; the arch and the gold switch: D173, §٥٩ «ب»): one «العربية | English»
 * switch, then «التالي».
 * Moving the switch shows this screen in that language at once (no reload); the choice is applied on Next,
 * which reloads the app only when the writing direction changes (onboarding then resumes at «من أنت؟»).
 */
export default function LanguageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // The arch fills the top half on a tall phone and shrinks on a short one, so «التالي» always fits.
  const { height } = useWindowDimensions();
  const archScale = Math.min(1, Math.max(0.55, (height - insets.top - insets.bottom - 540) / 330));
  const { language, setLanguage } = useAppStore();
  const [pick, setPick] = useState<Language>(language);
  const t = i18n.getFixedT(pick);
  const digits = defaultDigitsFor(pick);

  const next = async () => {
    setOnbStep('gender');
    if (pick !== language) await setLanguage(pick);
    router.replace('/gender');
  };

  const total = SETUP_STEPS.length;
  const index = stepIndex('language');

  return (
    <GlowBackground glow="120,220,170" glowOpacity={0.18} rx={80} ry={45} cy={34} stars>
      <View style={[styles.body, { paddingBottom: 34 + insets.bottom }]}>
        <View style={[styles.tree, { marginTop: insets.top + 24 * archScale }]}>
          <LanguageArch scale={archScale} />
        </View>
        <AppText style={styles.title}>{t('app.name')}</AppText>
        <AppText style={styles.tagline}>{t('onb.tagline')}</AppText>

        <View style={styles.actions}>
          <AppText style={styles.choose}>{t('onb.chooseLanguage')}</AppText>
          <View accessibilityRole="radiogroup" style={styles.switch}>
            {OPTIONS.map((o) => {
              const on = o.key === pick;
              return (
                <Pressable
                  key={o.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setPick(o.key)}
                  style={[styles.side, on && styles.sideOn]}
                >
                  <AppText style={[styles.sideText, on && styles.sideTextOn]}>{o.label}</AppText>
                  {on ? <AppText style={styles.check}>✓</AppText> : null}
                </Pressable>
              );
            })}
          </View>
          <GoldButton label={t('onb.next')} onPress={() => void next()} style={styles.next} />
          <View style={styles.dots}>
            <StepDots
              count={total}
              index={index}
              label={t('onb.stepOf', {
                n: localizeDigits(index + 1, digits),
                total: localizeDigits(total, digits),
              })}
            />
          </View>
        </View>
      </View>
    </GlowBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    body: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24 },
    tree: { alignItems: 'center' },
    title: {
      marginTop: 18,
      fontFamily: fonts.bold,
      fontSize: 34,
      lineHeight: 50,
      color: colors.textStrong,
      textShadowColor: 'rgba(240,207,133,0.35)', // makeStyles converts it for the light scheme
      textShadowRadius: 22,
    },
    tagline: {
      marginTop: 6,
      fontSize: 16,
      lineHeight: 27,
      color: colors.textMuted,
    },
    actions: { marginTop: 'auto', width: '100%', gap: 12 },
    choose: {
      textAlign: 'center',
      fontSize: 14,
      lineHeight: 22,
      color: colors.textSubtle,
    },
    switch: {
      flexDirection: 'row',
      height: 58,
      padding: 5,
      borderRadius: 29,
      borderWidth: 1,
      borderColor: 'rgba(226,189,107,0.3)',
      backgroundColor: 'rgba(14,28,24,0.6)',
    },
    side: { flex: 1, flexDirection: 'row', gap: 8, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
    sideOn: { backgroundColor: 'rgba(240,207,133,0.10)', borderWidth: 1.5, borderColor: colors.gold },
    sideText: { ...type.bodyStrong, color: colors.textSubtle },
    sideTextOn: { color: colors.gold },
    check: { fontSize: 13, lineHeight: 20, color: colors.gold },
    next: { marginTop: 6 },
    dots: { marginTop: 8 },
  }),
);
