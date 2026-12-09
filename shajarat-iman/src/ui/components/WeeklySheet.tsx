import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { HELPED, type Helped, type StepChip, type WeekNumbers } from '@/features/habit/weekly';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { Sheet } from '@/ui/components/Sheet';
import { StepDots } from '@/ui/components/StepDots';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Props = {
  visible: boolean;
  numbers: WeekNumbers;
  lighter: boolean;
  /** The season line («موسم جديد…») when this Friday is also a landmark. */
  season: boolean;
  chips: StepChip[];
  onClose: () => void;
  /** «تم»: what helped and the chosen step. */
  onDone: (helped: Helped[], step: StepChip) => void;
};

/** D-Weekly: three steps — the week in tree language, what helped, one small step. Static (no animation). */
export function WeeklySheet({ visible, numbers, lighter, season, chips, onClose, onDone }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} contentStyle={styles.center}>
      {visible ? <Steps numbers={numbers} lighter={lighter} season={season} chips={chips} onDone={onDone} /> : null}
    </Sheet>
  );
}

const chipKey = (c: StepChip) => (c.kind === 'adjust' || c.kind === 'awaken' ? `${c.kind}:${c.prayer}` : c.kind);

export function weeklyLine(t: TFunction, n: WeekNumbers, lighter: boolean, language: 'ar' | 'en', digits: Parameters<typeof localizeDigits>[1]) {
  if (lighter || n.leaves === 0) return t('weekly.lighter');
  const leaves = t(`weekly.leaf_${pluralForm(n.leaves, language)}`, {
    n: localizeDigits(n.leaves, digits),
  });
  if (n.blossoms === 0) return t('weekly.grew', { leaves });
  const blossoms = t(`weekly.blossom_${pluralForm(n.blossoms, language)}`, {
    n: localizeDigits(n.blossoms, digits),
  });
  return t('weekly.grewBloom', { leaves, blossoms });
}

function Steps({ numbers, lighter, season, chips, onDone }: Omit<Props, 'visible' | 'onClose'>) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const [step, setStep] = useState(0);
  const [helped, setHelped] = useState<Helped[]>([]);
  const [pick, setPick] = useState<StepChip>(chips[chips.length - 1]);
  const num = (n: number) => localizeDigits(n, digits);
  const toggle = (h: Helped) => setHelped((cur) => (cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]));
  const label = (c: StepChip) => {
    if (c.kind === 'adjust' || c.kind === 'awaken') return t(`weekly.${c.kind}`, { prayer: t(`prayers.${c.prayer}`) });
    return t(`weekly.${c.kind}`);
  };
  const line = weeklyLine(t, numbers, lighter, language, digits);

  return (
    <>
      <StepDots count={3} index={step} label={t('weekly.steps', { n: num(step + 1) })} />
      {season ? <AppText style={styles.season}>{t('season.card')}</AppText> : null}

      {step === 0 ? (
        <>
          <AppText accessibilityRole="header" style={styles.title}>
            {line}
          </AppText>
          {lighter || numbers.leaves === 0 ? (
            <>
              {numbers.leaves > 0 ? (
                <AppText style={styles.sub}>
                  {t('weekly.lighterSub', {
                    leaves: t(`weekly.leaf_${pluralForm(numbers.leaves, language)}`, { n: num(numbers.leaves) }),
                  })}
                </AppText>
              ) : null}
              <AppText style={styles.sub}>{t('weekly.lighterNote')}</AppText>
            </>
          ) : (
            <>
              <View style={styles.nums}>
                <Stat value={num(numbers.leaves)} label={t('weekly.statLeaves')} />
                <Stat value={num(numbers.blossoms)} label={t('weekly.statBlossoms')} />
                <Stat value={num(numbers.fruits)} label={t('weekly.statFruit')} />
                <Stat value={num(numbers.fullDays)} label={t('weekly.statFull')} />
              </View>
              <AppText style={styles.sub}>{t('weekly.range')}</AppText>
            </>
          )}
          <GoldButton style={styles.full} label={t('weekly.next')} onPress={() => setStep(1)} />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('weekly.helpedTitle')}
          </AppText>
          <AppText style={styles.sub}>{t('weekly.helpedHint')}</AppText>
          <View style={styles.chips}>
            {HELPED.map((h) => (
              <Chip key={h} label={t(`weekly.helped.${h}`)} on={helped.includes(h)} onPress={() => toggle(h)} />
            ))}
          </View>
          <GoldButton style={styles.full} label={t('weekly.next')} onPress={() => setStep(2)} />
          <TextButton
            label={t('weekly.skip')}
            onPress={() => {
              setHelped([]);
              setStep(2);
            }}
          />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('weekly.stepTitle')}
          </AppText>
          <View style={styles.list}>
            {chips.map((c) => (
              <Chip key={chipKey(c)} label={label(c)} on={chipKey(c) === chipKey(pick)} wide onPress={() => setPick(c)} />
            ))}
          </View>
          <GoldButton style={styles.full} label={t('weekly.done')} onPress={() => onDone(helped, pick)} />
        </>
      ) : null}
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statValue}>{value}</AppText>
      <AppText style={styles.statLabel}>{label}</AppText>
    </View>
  );
}

function Chip({ label, on, onPress, wide }: { label: string; on: boolean; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, wide && styles.wide, on && styles.chipOn]}
    >
      <AppText style={[styles.chipText, on && styles.chipTextOn]}>{label}</AppText>
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    center: { alignItems: 'center', gap: 12 },
    full: { alignSelf: 'stretch' },
    season: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.gold,
      textAlign: 'center',
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 20,
      lineHeight: 32,
      color: colors.textStrong,
      textAlign: 'center',
    },
    sub: {
      fontSize: 14,
      lineHeight: 23,
      color: colors.textMuted,
      textAlign: 'center',
    },
    nums: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
    stat: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.22)',
      backgroundColor: 'rgba(255,255,255,0.03)',
    },
    statValue: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 30,
      color: '#8FD3AE',
    },
    statLabel: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
      textAlign: 'center',
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'center',
      alignSelf: 'stretch',
    },
    list: { gap: 8, alignSelf: 'stretch' },
    chip: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      backgroundColor: 'rgba(255,255,255,0.03)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    wide: { alignSelf: 'stretch' },
    chipOn: {
      borderColor: colors.gold,
      backgroundColor: 'rgba(240,207,133,0.12)',
    },
    chipText: { fontSize: 15, lineHeight: 22, color: colors.text },
    chipTextOn: { color: colors.gold },
  }),
);
