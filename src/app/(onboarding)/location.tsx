import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { locateDevice, regionCapital } from '@/features/location/locate';
import type { Place } from '@/features/location/nominatim';
import { setOnbStep, SETUP_STEPS, stepIndex } from '@/features/onboarding/steps';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, SecondaryButton, TextButton } from '@/ui/components/Buttons';
import { GlowBackground } from '@/ui/components/GlowBackground';
import { StepDots } from '@/ui/components/StepDots';
import { LocationArt } from '@/ui/illustrations/LocationArt';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Onboarding 2 — location with priming before the OS dialog (D-Onb2, F01 screen 2). */
export default function LocationScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, digits } = useAppStore();
  const setPlace = usePrayerStore((s) => s.setPlace);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const next = async (place: Place) => {
    await setPlace(place);
    setOnbStep('plan');
    router.replace('/plan');
  };

  const allow = async () => {
    setBusy(true);
    setMessage(null);
    const r = await locateDevice(language);
    setBusy(false);
    if ('place' in r) return next(r.place);
    // Denied or no fix: choosing a city is required (prayer times need coordinates).
    setMessage(t('onb.locationFailed'));
    router.push({ pathname: '/city', params: { from: 'onboarding' } });
  };

  const later = async () => {
    setBusy(true);
    const capital = await regionCapital(language);
    setBusy(false);
    if (capital) return next(capital);
    router.push({ pathname: '/city', params: { from: 'onboarding' } });
  };

  const total = SETUP_STEPS.length;
  const index = stepIndex('location');

  return (
    <GlowBackground glow="240,207,133" glowOpacity={0.14} rx={70} ry={40} cy={30}>
      <View style={[styles.body, { paddingTop: 20 + insets.top, paddingBottom: 34 + insets.bottom }]}>
        <TextButton label={t('onb.later')} onPress={later} style={styles.later} />
        <View style={styles.art}>
          <LocationArt width={342} />
        </View>
        <AppText accessibilityRole="header" style={styles.title}>
          {t('onb.locationTitle')}
        </AppText>
        <AppText style={styles.text}>{busy ? t('onb.locating') : (message ?? t('onb.locationBody'))}</AppText>

        <View style={styles.actions}>
          <GoldButton label={t('onb.allowLocation')} onPress={allow} busy={busy} />
          <SecondaryButton label={t('onb.chooseCity')} onPress={() => router.push({ pathname: '/city', params: { from: 'onboarding' } })} />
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
    body: { flexGrow: 1, paddingHorizontal: 24 },
    later: { alignSelf: 'flex-end' },
    art: { marginTop: 30, alignItems: 'center' },
    title: {
      marginTop: 26,
      fontFamily: fonts.bold,
      fontSize: 26,
      lineHeight: 39,
      textAlign: 'center',
      color: colors.textStrong,
    },
    text: {
      marginTop: 10,
      fontSize: 16,
      lineHeight: 27,
      textAlign: 'center',
      color: colors.textMuted,
    },
    actions: { marginTop: 'auto', gap: 12 },
    dots: { marginTop: 8 },
  }),
);
