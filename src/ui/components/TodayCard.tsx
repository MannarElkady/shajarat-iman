/**
 * The one card of Today: a picture, a title, one line. At its end an arrow (it opens something), a ✕ or one gold button;
 * two answers get their own row. Story, make-up, travel, Ramadan, weekly, invitation, season and backup all use it.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/ui/components/AppText';
import { ForwardIcon } from '@/ui/components/Icons';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

/** The design page's line pictures. */
export const PICTURES = {
  book: 'M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1zM12 6v14',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  makeUp: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5',
  plane: 'M2 16l20-8-6 13-3-6zM13 15l9-7',
  lantern: 'M12 2v3M8 5h8l-1.5 2.5h-5zM7.5 7.5h9v9.5L12 21l-4.5-4zM12 10v6',
  save: 'M12 3v11M7.5 10 12 14.5 16.5 10M4 16v4h16v-4',
  leaf: 'M5 19C5 10 11 5 20 4c-1 9-6 15-15 15zM5 19l8-8',
  sprout: 'M12 21v-9M12 12C7 12 5 9 5 5c5 0 7 3 7 7zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z',
  season: 'M12 21v-8M12 13c-3-1-4-4-3-7 1 1 2 1 3-2 1 3 2 3 3 2 1 3 0 6-3 7zM5 21h14',
};

/** `opens`: it leads to another page or sheet, so «ما ينتظرك» closes first. */
export type TodayAction = { label: string; onPress: () => void; a11y?: string; opens?: boolean };

export type TodayCardProps = {
  picture: keyof typeof PICTURES;
  title: string;
  sub?: string;
  /** Gold rim: something for now. */
  hot?: boolean;
  /** The whole card opens something (an arrow shows it). */
  onPress?: () => void;
  /** ✕ puts the card away. */
  onClose?: () => void;
  closeLabel?: string;
  /** One gold button at the end of the row. */
  one?: TodayAction;
  /** Answers on their own row, the gold one first. */
  acts?: TodayAction[];
  /** A small line under the answers. */
  foot?: string;
};

function Gold({ action, style }: { action: TodayAction; style?: object }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={action.a11y} onPress={action.onPress} style={style}>
      <LinearGradient colors={[colors.goldLight, colors.goldDeep]} style={styles.gold}>
        <AppText style={styles.goldText}>{action.label}</AppText>
      </LinearGradient>
    </Pressable>
  );
}

export function TodayCard({ picture, title, sub, hot, onPress, onClose, closeLabel, one, acts, foot }: TodayCardProps) {
  const { t } = useTranslation();
  const inside = (
    <>
      <View style={styles.row}>
        <View style={styles.picture}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={lc('#F0CF85')} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
            <Path d={PICTURES[picture]} />
          </Svg>
        </View>
        <View style={styles.words}>
          <AppText style={styles.title}>{title}</AppText>
          {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
        </View>
        {onClose ? (
          <Pressable accessibilityRole="button" accessibilityLabel={closeLabel ?? t('common.close')} onPress={onClose} style={styles.close}>
            <AppText style={styles.x}>✕</AppText>
          </Pressable>
        ) : one ? (
          <Gold action={one} style={styles.one} />
        ) : onPress ? (
          <ForwardIcon color={lc('#F0CF85')} />
        ) : null}
      </View>
      {acts?.length ? (
        <View style={styles.acts}>
          <Gold action={acts[0]} style={styles.act} />
          {acts[1] ? (
            <Pressable accessibilityRole="button" onPress={acts[1].onPress} style={[styles.act, styles.glass]}>
              <AppText style={styles.glassText}>{acts[1].label}</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {foot ? <AppText style={styles.foot}>{foot}</AppText> : null}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.card, hot && styles.hot]}>
      {inside}
    </Pressable>
  ) : (
    <View style={[styles.card, hot && styles.hot]}>{inside}</View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: {
      minHeight: 64,
      paddingVertical: 10,
      paddingHorizontal: 14,
      gap: 10,
      justifyContent: 'center',
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      backgroundColor: 'rgba(18,34,28,0.95)',
    },
    hot: { borderColor: 'rgba(240,207,133,0.6)', backgroundColor: 'rgba(40,49,31,0.96)' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    picture: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(226,189,107,0.16)' },
    words: { flex: 1 },
    title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24, color: colors.text },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    close: { width: 44, height: 44, margin: -6, alignItems: 'center', justifyContent: 'center' },
    x: { fontSize: 16, color: colors.textMuted },
    one: { minWidth: 84 },
    acts: { flexDirection: 'row', gap: 8 },
    act: { flex: 1 },
    foot: { fontSize: 12, lineHeight: 18, color: colors.textFaint, textAlign: 'center' },
    gold: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    goldText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.onGold, textAlign: 'center' },
    glass: {
      minHeight: 44,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.4)',
      backgroundColor: 'rgba(255,255,255,0.05)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    glassText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: colors.textStrong, textAlign: 'center' },
  }),
);
