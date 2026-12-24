import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { DEFAULT_PAUSE_ASK, PAUSE_ASK_KEY } from '@/features/habit/pauseAsk';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { setExcused } from '@/state/excused';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { BeadsIcon, ClockIcon, CrescentIcon, ExcusedIcon, LeafIcon, LockIcon } from '@/ui/components/Icons';
import { Sheet } from '@/ui/components/Sheet';
import { Toggle } from '@/ui/components/Toggle';
import { WheelTime } from '@/ui/components/WheelTime';
import { colors, fonts, lc, makeStyles, type } from '@/ui/theme';

/** The rose of «أيام العذر» (design §٥١). */
export const EXCUSED_ROSE = '#F4B6A8';

type IconFn = (p: { size?: number; color: string; strokeWidth?: number }) => ReactNode;

const BellOff: IconFn = ({ size = 14, color, strokeWidth = 1.8 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l2 2H8" />
    <Path d="M3 3l18 18" />
  </Svg>
);
const MakeUp: IconFn = ({ size = 14, color, strokeWidth = 1.8 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4" />
  </Svg>
);

/** What happens while it is on: exactly what the app does (F03 pause, D104, D120, M7), nothing new. */
const LINES: { key: string; Icon: IconFn }[] = [
  { key: 'l1', Icon: BellOff },
  { key: 'l2', Icon: MakeUp },
  { key: 'l3', Icon: BeadsIcon },
  { key: 'l4', Icon: LeafIcon },
  { key: 'l5', Icon: CrescentIcon },
  { key: 'l6', Icon: ClockIcon },
  { key: 'l7', Icon: LockIcon },
];

/**
 * «أيام العذر» (D169, design §٥١): opened from the bud icon beside the gear on Today (women only).
 * The name and the switch, «أثناءها:» and seven short lines, and the daily question's time while it is on.
 */
export function ExcusedSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const paused = useHabitStore((s) => s.paused);
  const [askTime, setAskTime] = useState(() => getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK));
  const [askOpen, setAskOpen] = useState(false);
  const rose = lc(EXCUSED_ROSE);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <ScrollView nestedScrollEnabled style={{ maxHeight: height * 0.78 }} contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          <View style={styles.bigIcon}>
            <ExcusedIcon size={28} color={rose} strokeWidth={1.5} />
          </View>
          <View style={styles.headText}>
            <AppText accessibilityRole="header" style={styles.title}>
              {t('excused.title')}
            </AppText>
            <AppText style={styles.sub}>{t(paused ? 'excused.onSub' : 'excused.offSub')}</AppText>
          </View>
          <Toggle value={paused} onChange={setExcused} label={t('excused.title')} />
        </View>

        <AppText style={styles.while}>{t('excused.while')}</AppText>
        <View style={styles.lines}>
          {LINES.map(({ key, Icon }) => (
            <View key={key} style={styles.line}>
              <View style={styles.lineIcon}>
                <Icon size={13} color={rose} strokeWidth={1.8} />
              </View>
              <AppText style={styles.lineText}>{t(key === 'l1' && Platform.OS === 'ios' ? 'excused.l1Ios' : `excused.${key}`)}</AppText>
            </View>
          ))}
        </View>

        {paused ? (
          <View style={styles.ask}>
            <Pressable accessibilityRole="button" onPress={() => setAskOpen(!askOpen)} style={styles.askRow}>
              <AppText style={styles.askLabel}>{t('pauseAsk.time')}</AppText>
              <AppText style={styles.askTime}>{formatHM(askTime, language, digits)}</AppText>
            </Pressable>
            {askOpen ? (
              <WheelTime
                value={askTime}
                onChange={(v) => {
                  setAskTime(v);
                  setSetting(PAUSE_ASK_KEY, v);
                  usePrayerStore.getState().refreshSoon(); // re-plans the daily question
                }}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    scroll: { gap: 10, paddingBottom: 4 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bigIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(244,182,168,0.6)',
      backgroundColor: 'rgba(74,48,45,0.55)',
    },
    headText: { flex: 1 },
    title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 30, color: colors.textStrong },
    sub: { ...type.caption, color: colors.textSubtle },
    while: { ...type.small, marginTop: 6, fontFamily: fonts.bold, color: lc(EXCUSED_ROSE) },
    lines: { gap: 9 },
    line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    lineIcon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(244,182,168,0.3)',
      backgroundColor: 'rgba(244,182,168,0.08)',
    },
    lineText: { ...type.small, flex: 1, paddingTop: 2, color: colors.text },
    ask: { marginTop: 6, gap: 6 },
    askRow: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.35)',
      backgroundColor: 'rgba(240,207,133,0.06)',
    },
    askLabel: { ...type.small, color: colors.textMuted },
    askTime: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.gold },
  }),
);
