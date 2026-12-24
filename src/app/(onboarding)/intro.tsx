import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setOnbStep } from '@/features/onboarding/steps';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { CheckText } from '@/ui/components/CheckText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { GlowBackground } from '@/ui/components/GlowBackground';
import { StepDots } from '@/ui/components/StepDots';
import { OnbCardArt, OnbGrowArt, OnbNightArt } from '@/ui/illustrations/OnboardingArt';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

type Slide = {
  key: 'intro1' | 'intro2' | 'intro3';
  /** The slide's illustration (M7 store look). */
  art: (t: (k: string) => string) => ReactNode;
  glow: string;
  artTop: number;
  labelsTop: number;
  titleTop: number;
  labelColors: [string, string, string];
  /** Intro 1 spreads three equal centred columns; the others align start / centre / end. */
  equalColumns: boolean;
  /** The direction the mockup art was drawn for; it is mirrored in the other direction. */
  drawnFor: 'ltr' | 'rtl';
};

const SLIDES: Slide[] = [
  {
    key: 'intro1',
    art: () => <OnbGrowArt width={342} />,
    glow: '120,220,170',
    artTop: 24,
    labelsTop: 6,
    titleTop: 26,
    labelColors: ['#9BE3B8', '#8FD3AE', '#F0CF85'],
    equalColumns: true,
    drawnFor: 'ltr',
  },
  {
    key: 'intro2',
    art: (t) => <OnbCardArt width={342} title={t('onb.cardArtTitle')} prayed={t('card.prayed')} />,
    glow: '240,207,133',
    artTop: 24,
    labelsTop: 6,
    titleTop: 26,
    labelColors: ['#9BE3B8', '#F0CF85', '#8FD3AE'],
    equalColumns: true,
    drawnFor: 'ltr',
  },
  {
    key: 'intro3',
    art: () => <OnbNightArt width={342} />,
    glow: '247,200,184',
    artTop: 24,
    labelsTop: 6,
    titleTop: 26,
    labelColors: ['#F0CF85', '#F7C8B8', '#8FD3AE'],
    equalColumns: true,
    drawnFor: 'ltr',
  },
];

/** "How it works" — 3 slides after the language (D50; D-Intro1/2/3). */
export default function IntroScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const digits = useAppStore((s) => s.digits);
  const [i, setI] = useState(0);
  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const labels = t(`onb.${slide.key}Labels`, {
    returnObjects: true,
  }) as string[];

  const done = () => {
    setOnbStep('location');
    router.replace('/location');
  };

  // Mirror the art when it was drawn for the other direction, so it lines up with the labels.
  // (The D-Intro1 mockup art runs left-to-right while its labels run right-to-left.)
  // Slide 2 holds text (the card), so it is never mirrored.
  const mirror = slide.key !== 'intro2' && (slide.drawnFor === 'rtl') !== I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined;
  const align = (k: number): TextStyle =>
    slide.equalColumns ? { flex: 1, textAlign: 'center' } : { textAlign: k === 0 ? 'left' : k === 1 ? 'center' : 'right' };

  return (
    <GlowBackground glow={slide.glow} glowOpacity={i === 0 ? 0.16 : 0.14} rx={80} ry={40} cy={30}>
      <View style={[styles.body, { paddingTop: 18 + insets.top, paddingBottom: 34 + insets.bottom }]}>
        <TextButton label={t('onb.skip')} onPress={done} style={styles.skip} />

        <View style={[{ marginTop: slide.artTop }, mirror]}>{slide.art(t)}</View>
        <View style={[styles.labels, { marginTop: slide.labelsTop, gap: slide.equalColumns ? 6 : 0 }]}>
          {labels.map((l, k) =>
            l.includes('✓') ? (
              <View key={k} style={slide.equalColumns ? styles.checkCol : undefined}>
                <CheckText style={styles.label} color={lc(slide.labelColors[k])} size={13}>
                  {l}
                </CheckText>
              </View>
            ) : (
              <AppText key={k} style={[styles.label, { color: lc(slide.labelColors[k]) }, align(k)]}>
                {l}
              </AppText>
            ),
          )}
        </View>

        <AppText accessibilityRole="header" style={[styles.title, { marginTop: slide.titleTop }]}>
          {t(`onb.${slide.key}Title`)}
        </AppText>
        <AppText style={styles.text}>{t(`onb.${slide.key}Body`)}</AppText>

        <View style={styles.actions}>
          <StepDots count={SLIDES.length} index={i} label={`${localizeDigits(i + 1, digits)} / ${localizeDigits(SLIDES.length, digits)}`} />
          <GoldButton label={last ? t('onb.start') : t('onb.next')} onPress={() => (last ? done() : setI(i + 1))} />
        </View>
      </View>
    </GlowBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    body: { flexGrow: 1, paddingHorizontal: 24 },
    skip: { alignSelf: 'flex-end' },
    labels: { flexDirection: 'row', justifyContent: 'space-between' },
    label: { fontSize: 13, lineHeight: 19.5 },
    checkCol: { flex: 1, alignItems: 'center' },
    title: {
      fontFamily: fonts.bold,
      fontSize: 26,
      lineHeight: 39,
      textAlign: 'center',
      color: colors.textStrong,
    },
    text: {
      marginTop: 10,
      fontSize: 16,
      lineHeight: 28.8,
      textAlign: 'center',
      color: colors.textMuted,
    },
    actions: { marginTop: 'auto', gap: 14 },
  }),
);
