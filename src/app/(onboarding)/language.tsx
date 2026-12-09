import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setOnbStep, SETUP_STEPS, stepIndex } from '@/features/onboarding/steps';
import { deviceLanguage } from '@/i18n';
import type { Language } from '@/lib/direction';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, SecondaryButton } from '@/ui/components/Buttons';
import { GlowBackground } from '@/ui/components/GlowBackground';
import { StepDots } from '@/ui/components/StepDots';
import { AppMark } from '@/ui/illustrations/AppMark';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Onboarding 1 — language (D-Onb1). The device language is the highlighted (gold) choice. */
export default function LanguageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, digits, setLanguage } = useAppStore();
  const preferred = deviceLanguage();

  const choose = async (lang: Language) => {
    setOnbStep('intro');
    // Switching direction reloads the app; onboarding then resumes at the intro.
    if (lang !== language) await setLanguage(lang);
    router.replace('/intro');
  };

  const button = (lang: Language) => {
    const label = lang === 'ar' ? 'العربية' : 'English';
    return lang === preferred ? (
      <GoldButton key={lang} label={label} onPress={() => choose(lang)} />
    ) : (
      <SecondaryButton key={lang} label={label} onPress={() => choose(lang)} style={styles.secondary} />
    );
  };

  const total = SETUP_STEPS.length;
  const index = stepIndex('language');

  return (
    <GlowBackground glow="120,220,170" glowOpacity={0.18} rx={80} ry={45} cy={34} stars>
      <View style={[styles.body, { paddingBottom: 34 + insets.bottom }]}>
        <View style={styles.tree}>
          <AppMark size={150} />
        </View>
        <AppText style={styles.title}>{t('app.name')}</AppText>
        <AppText style={styles.tagline}>{t('onb.tagline')}</AppText>

        <View style={styles.actions}>
          <AppText style={styles.choose}>{t('onb.chooseLanguage')}</AppText>
          {button('ar')}
          {button('en')}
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
    body: { flex: 1, alignItems: 'center', paddingHorizontal: 24 },
    tree: { marginTop: 110 },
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
    secondary: { height: 58, borderRadius: 29 },
    dots: { marginTop: 8 },
  }),
);
