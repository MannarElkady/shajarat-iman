import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { JUZ_STARTS, SURAHS } from '@/features/quran/content';
import { juzSeen, juzSizes } from '@/features/quran/mushaf';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, gradients, makeStyles } from '@/ui/theme';

const SIZES = juzSizes(
  SURAHS.map((s) => s.ayahs),
  JUZ_STARTS,
);

/** The khatma path (F11 §5, D-Mushaf): 30 juz cells that fill with any reading. No percentages. */
/** `ramadanDay`: in Ramadan the card adds the day's portion (one juz a day finishes the khatma in 30 days). */
export function KhatmaCard({ n, seen, juz, ramadanDay }: { n: number; seen: Set<string>; juz: number; ramadanDay?: number }) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const read = juzSeen(seen, JUZ_STARTS);
  const title = n <= 3 ? t(`mushaf.khatma${n}`) : t('mushaf.khatmaN', { n: localizeDigits(n, digits) });

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <AppText accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        <AppText style={styles.juz}>{t('mushaf.juzOf', { n: localizeDigits(juz, digits) })}</AppText>
      </View>
      <View style={styles.grid} accessible={false}>
        {[0, 10, 20].map((row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: 10 }, (_, i) => {
              const j = row + i;
              const part = Math.min(1, read[j] / SIZES[j]);
              return (
                <View key={j} style={styles.cell}>
                  {part > 0 ? <LinearGradient colors={gradients.gold} style={[styles.fill, { width: `${Math.max(12, part * 100)}%` }]} /> : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {ramadanDay ? <AppText style={styles.hint}>{t('ramadan.khatmaToday', { n: localizeDigits(Math.min(30, ramadanDay), digits) })}</AppText> : null}
      <AppText style={styles.hint}>{t('mushaf.khatmaHint')}</AppText>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: {
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 10,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 17,
      lineHeight: 26,
      color: colors.textStrong,
    },
    juz: { fontSize: 14, lineHeight: 22, color: colors.gold },
    grid: { gap: 5 },
    row: { flexDirection: 'row', gap: 5 },
    cell: {
      flex: 1,
      height: 14,
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: 'rgba(255,255,255,0.1)',
    },
    fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
    hint: { fontSize: 13, lineHeight: 22, color: colors.textMuted },
  }),
);
