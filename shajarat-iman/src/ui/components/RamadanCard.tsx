import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, Pressable } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { colors, makeStyles } from '@/ui/theme';

type Action = { label: string; onPress: () => void; primary?: boolean };

/** The Ramadan cards in the roots (D-Ramadan): «صمت اليوم؟» and the yearly «هل رُئي الهلال؟». One look. */
export function RamadanCard({ title, sub, actions }: { title: string; sub?: string; actions: Action[] }) {
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <AppText style={styles.title}>{title}</AppText>
        {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
      </View>
      {actions.map((a) =>
        a.primary ? (
          <Pressable key={a.label} accessibilityRole="button" onPress={a.onPress} style={styles.btnWrap}>
            <LinearGradient colors={[colors.goldLight, colors.goldDeep]} style={styles.btn}>
              <AppText style={styles.btnText}>{a.label}</AppText>
            </LinearGradient>
          </Pressable>
        ) : (
          <Pressable key={a.label} accessibilityRole="button" onPress={a.onPress} style={styles.ghost}>
            <AppText style={styles.ghostText}>{a.label}</AppText>
          </Pressable>
        ),
      )}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: {
      minHeight: 64,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 20,
      backgroundColor: 'rgba(34,32,15,0.94)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.55)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    text: { flex: 1 },
    title: { fontSize: 15, lineHeight: 23, color: colors.textStrong },
    sub: { fontSize: 12.5, lineHeight: 19, color: colors.textMuted },
    btnWrap: { borderRadius: 22, overflow: 'hidden' },
    btn: { minHeight: 44, minWidth: 64, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
    btnText: { fontSize: 15, lineHeight: 22, color: colors.onGold },
    ghost: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(169,181,174,0.4)' },
    ghostText: { fontSize: 14, lineHeight: 20, color: colors.text },
  }),
);
