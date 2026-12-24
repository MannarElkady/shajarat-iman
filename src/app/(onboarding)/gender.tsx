import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setOnbStep, SETUP_STEPS, stepIndex } from '@/features/onboarding/steps';
import type { Gender } from '@/features/profile/gender';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { GlowBackground } from '@/ui/components/GlowBackground';
import { CheckIcon, LockIcon, ManIcon, WomanIcon } from '@/ui/components/Icons';
import { StepDots } from '@/ui/components/StepDots';
import { colors, fonts, makeStyles, type } from '@/ui/theme';

/**
 * Onboarding 2 — «من أنت؟» (D169, design §٥٠): man or woman, so only women see «أيام العذر».
 * Next stays off until a card is chosen; Skip leaves it unset (= not a woman; Settings › «أنا» changes it).
 */
export default function GenderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const digits = useAppStore((s) => s.digits);
  const setGender = useAppStore((s) => s.setGender);
  const [pick, setPick] = useState<Gender | null>(null);

  const done = (g: Gender | null) => {
    setGender(g);
    setOnbStep('intro');
    router.replace('/intro');
  };

  const total = SETUP_STEPS.length;
  const index = stepIndex('gender');

  const card = (g: Gender) => {
    const on = pick === g;
    const Icon = g === 'female' ? WomanIcon : ManIcon;
    return (
      <Pressable
        key={g}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        onPress={() => setPick(g)}
        style={[styles.card, on && styles.cardOn]}
      >
        {on ? (
          <View style={styles.tick}>
            <CheckIcon size={13} color={colors.onGold} />
          </View>
        ) : null}
        <View style={[styles.icon, on && styles.iconOn]}>
          <Icon size={34} color={on ? colors.gold : colors.leafGlow} strokeWidth={1.5} />
        </View>
        <AppText style={styles.cardText}>{t(g === 'female' ? 'onb.genderWoman' : 'onb.genderMan')}</AppText>
      </Pressable>
    );
  };

  return (
    <GlowBackground glow="120,220,170" glowOpacity={0.16} rx={80} ry={40} cy={30}>
      <View style={[styles.body, { paddingTop: 18 + insets.top, paddingBottom: 34 + insets.bottom }]}>
        <TextButton label={t('onb.skip')} onPress={() => done(null)} style={styles.skip} />

        <AppText accessibilityRole="header" style={styles.title}>
          {t('onb.genderTitle')}
        </AppText>
        <AppText style={styles.sub}>{t('onb.genderSub')}</AppText>

        <View accessibilityRole="radiogroup" style={styles.cards}>
          {card('male')}
          {card('female')}
        </View>

        <View style={styles.note}>
          <LockIcon size={14} color={colors.textSubtle} />
          <AppText style={styles.noteText}>{t('onb.genderNote')}</AppText>
        </View>

        <View style={styles.actions}>
          <GoldButton label={t('onb.next')} disabled={!pick} onPress={() => done(pick)} />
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
    </GlowBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    body: { flexGrow: 1, paddingHorizontal: 24 },
    skip: { alignSelf: 'flex-end' },
    title: {
      marginTop: 96,
      fontFamily: fonts.bold,
      fontSize: 30,
      lineHeight: 45,
      textAlign: 'center',
      color: colors.textStrong,
    },
    sub: { ...type.small, marginTop: 4, textAlign: 'center', color: colors.textMuted },
    cards: { marginTop: 40, flexDirection: 'row', gap: 14 },
    card: {
      flex: 1,
      height: 196,
      borderRadius: 26,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.22)',
      backgroundColor: 'rgba(255,255,255,0.04)',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
    },
    cardOn: {
      borderWidth: 1.5,
      borderColor: colors.gold,
      backgroundColor: 'rgba(240,207,133,0.07)',
    },
    icon: {
      width: 78,
      height: 78,
      borderRadius: 39,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.35)',
      backgroundColor: 'rgba(29,58,45,0.6)',
    },
    iconOn: { borderColor: 'rgba(240,207,133,0.6)' },
    cardText: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 28, color: colors.textStrong },
    tick: {
      position: 'absolute',
      top: 10,
      end: 10,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.gold,
      alignItems: 'center',
      justifyContent: 'center',
    },
    note: { marginTop: 22, flexDirection: 'row', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
    noteText: { ...type.caption, flexShrink: 1, textAlign: 'center', color: colors.textSubtle },
    actions: { marginTop: 'auto', gap: 14 },
  }),
);
