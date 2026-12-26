import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RamadanDay } from '@/features/ramadan/owed';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { colors, lc, makeStyles } from '@/ui/theme';

/** One Ramadan: fasted, not fasted, not answered. A day can be tapped to correct it. */
export function FastMonth({ days, onDay }: { days: RamadanDay[]; onDay: (d: RamadanDay) => void }) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const kind = (d: RamadanDay) => (d.status === 'fasted' ? 'fasted' : d.status ? 'not' : 'open');
  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {days.map((d) => {
          const k = kind(d);
          return (
            <Pressable
              key={d.date}
              accessibilityRole="button"
              accessibilityLabel={`${localizeDigits(d.day, digits)} · ${t(`fasting.key_${k}`)}`}
              onPress={() => onDay(d)}
              style={[styles.day, k === 'fasted' && styles.fasted, k === 'not' && styles.not, k === 'open' && styles.open]}
            >
              <AppText style={[styles.num, k === 'fasted' && styles.onFasted]}>{localizeDigits(d.day, digits)}</AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.keys}>
        {(['fasted', 'not', 'open'] as const).map((k) => (
          <View key={k} style={styles.key}>
            <View style={[styles.dot, k === 'fasted' && styles.fasted, k === 'not' && styles.not, k === 'open' && styles.open]} />
            <AppText style={styles.keyText}>{t(`fasting.key_${k}`)}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: 10, padding: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    day: { flexBasis: '8.6%', flexGrow: 1, maxWidth: 44, minHeight: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: 'transparent' },
    fasted: { backgroundColor: '#E9C373' },
    not: { backgroundColor: 'rgba(244,182,168,0.25)' },
    open: { borderColor: 'rgba(240,207,133,0.6)', borderStyle: 'dashed' },
    num: { fontSize: 12, lineHeight: 18, color: colors.text },
    onFasted: { color: '#14201B' },
    keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
    key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dot: { width: 13, height: 13, borderRadius: 4, borderWidth: 1, borderColor: 'transparent' },
    keyText: { fontSize: 12, lineHeight: 18, color: lc('#C3CEC8') },
  }),
);
