import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { GlassIconButton } from '@/ui/components/GlassIconButton';
import { BackIcon, ForwardIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles, lc } from '@/ui/theme';

/** Back button + 22 bold title (D-Settings / D-More header). */
export function ScreenHeader({ title, backLabel }: { title: string; backLabel: string }) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <GlassIconButton label={backLabel} onPress={() => router.back()}>
        <BackIcon color={lc('#DCE3DE')} />
      </GlassIconButton>
      <AppText accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={1.4} style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

/** Small gold section label above a card («مواقيت الصلاة»). */
export function SectionLabel({ children }: { children: string }) {
  return <AppText style={styles.section}>{children}</AppText>;
}

/** The glass card that holds rows. */
export function SettingsCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

type RowProps = {
  label: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
  chevron?: boolean;
  right?: ReactNode;
  minHeight?: number;
  /** A small gold drawing in a round medallion before the label (design §٤٦). */
  icon?: ReactNode;
};

/** One row: label at the start, value (and a chevron) at the end. */
export function SettingsRow({ label, value, onPress, last, chevron, right, minHeight = 58, icon }: RowProps) {
  const content = (
    <>
      {icon ? <View style={styles.medallion}>{icon}</View> : null}
      <AppText style={styles.label}>{label}</AppText>
      {right}
      {value ? (
        <AppText style={styles.value} numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {chevron ? <ForwardIcon color={colors.textSubtle} /> : null}
    </>
  );
  const style = [styles.row, { minHeight }, !last && styles.divider];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    title: {
      flexShrink: 1,
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 34,
      color: colors.textStrong,
    },
    section: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: colors.gold,
      marginTop: 4,
      marginHorizontal: 4,
    },
    card: {
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.18)',
      overflow: 'hidden',
    },
    row: {
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    medallion: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(240,207,133,0.35)', backgroundColor: 'rgba(143,211,174,0.08)' },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
    label: { fontSize: 16, lineHeight: 26, flex: 1 },
    value: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.textMuted,
      maxWidth: '55%',
    },
    pressed: { backgroundColor: 'rgba(255,255,255,0.04)' },
  }),
);
