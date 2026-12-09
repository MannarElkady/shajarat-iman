import { StyleSheet, View } from 'react-native';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { pickCelebration, type Celebration, type Trigger } from '@/features/rewards/celebrations';
import { localDayKey } from '@/lib/dates';
import { useAppStore } from '@/state/appStore';
import { useMotionStore } from '@/state/motionStore';
import { AppText } from '@/ui/components/AppText';
import { colors, makeStyles } from '@/ui/theme';

/** The line to show now, or null (switch off, or every line was shown within 7 days). Marks it as shown. */
export function takeCelebration(trigger: Trigger, now = new Date()): Celebration | null {
  if (!useMotionStore.getState().celebrations) return null;
  const today = localDayKey(now);
  const shown = getSetting<Record<string, string>>('celebShown', {});
  const line = pickCelebration(trigger, shown, today);
  if (line) setSetting('celebShown', { ...shown, [line.id]: today });
  return line;
}

/** One short line with its source and, optionally, a pointer to what comes next. Never blocks, never stacks. */
export function CelebrationCard({ line, pointer }: { line: Celebration | null; pointer?: string }) {
  const language = useAppStore((s) => s.language);
  if (!line) return null;
  return (
    <View style={styles.card} accessibilityRole="text">
      <AppText style={[styles.text, language === 'ar' && styles.quran]}>{line[language]}</AppText>
      <AppText style={styles.source}>{line.source[language]}</AppText>
      {pointer ? <AppText style={styles.pointer}>{pointer}</AppText> : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: {
      alignSelf: 'stretch',
      alignItems: 'center',
      gap: 2,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: 'rgba(143,211,174,0.08)',
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.24)',
    },
    text: {
      fontSize: 15,
      lineHeight: 26,
      color: '#C9D8CF',
      textAlign: 'center',
    },
    quran: { fontSize: 16 },
    source: { fontSize: 12, lineHeight: 18, color: '#8FA19A' },
    pointer: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.gold,
      paddingTop: 2,
    },
  }),
);
