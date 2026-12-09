import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { colors, fonts, gradients, makeStyles } from '@/ui/theme';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
};

/** The gold gradient primary button (58 high, glowing) from the D mockups. */
export function GoldButton({ label, onPress, disabled, busy, style, icon }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.goldWrap, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <LinearGradient colors={gradients.gold} style={styles.gold}>
        {busy ? (
          <ActivityIndicator color={colors.onGold} />
        ) : (
          <View style={styles.row}>
            {icon}
            <AppText style={styles.goldText}>{label}</AppText>
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

/** The quiet green-glass secondary button (54 high). */
export function SecondaryButton({ label, onPress, disabled, style, icon }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <View style={styles.row}>
        {icon}
        <AppText style={styles.secondaryText}>{label}</AppText>
      </View>
    </Pressable>
  );
}

/** Plain text button: «لاحقًا» / «تخطّي». */
export function TextButton({ label, onPress, style }: Omit<Props, 'busy' | 'disabled' | 'icon'>) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.text, pressed && styles.pressed, style]}>
      <AppText style={styles.textLabel}>{label}</AppText>
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    goldWrap: {
      borderRadius: 29,
      shadowColor: colors.gold,
      shadowOpacity: 0.3,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 0 },
      elevation: 6,
    },
    gold: {
      height: 58,
      borderRadius: 29,
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    goldText: {
      flex: 1,
      textAlign: 'center',
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 28,
      color: colors.onGold,
    },
    secondary: {
      height: 54,
      borderRadius: 27,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.35)',
      backgroundColor: 'rgba(46,74,63,0.5)',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    secondaryText: {
      flex: 1,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.textStrong,
    },
    // The row and the label span the whole button: Android measured some Arabic labels a little
    // too narrow, so a content-sized label wrapped and lost its last word («تفعيل التنبيهات»).
    row: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    text: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
    textLabel: { fontSize: 15, lineHeight: 22, color: colors.textSubtle },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.45 },
  }),
);
