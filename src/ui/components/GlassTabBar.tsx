import { LinearGradient } from 'expo-linear-gradient';
import { usePathname } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isNow } from '@/features/habit/center';
import { AppText } from '@/ui/components/AppText';
import { Crown, RISE } from '@/ui/components/center/Crown';
import { useCenterStore } from '@/ui/components/center/store';
import { useTodaySides } from '@/ui/components/todayLayout';
import { colors, fonts, gradients, makeStyles } from '@/ui/theme';

/**
 * The bottom bar (T1, D104): one short floating glass capsule in the middle, so the tree and its
 * roots keep the screen. The active tab is gold; all tabs always show their name.
 */
export function GlassTabBar({ children, style, ...props }: ComponentProps<typeof View>) {
  const insets = useSafeAreaInsets();
  // Sideways on Today the bar sits under the column of cards, not under the tree.
  const { side, column, edge } = useTodaySides();
  const { width } = useWindowDimensions();
  const onToday = usePathname() === '/';
  const inColumn = side && onToday ? { paddingStart: width - column - edge, paddingEnd: edge, paddingBottom: 8 + insets.bottom } : null;
  // While Today holds the drawer «ما ينتظرك», the bar grows its arch: one outline, drawn behind the tabs.
  const crowned = useCenterStore((s) => !!s.content);
  const hot = useCenterStore((s) => !!s.content?.cards.some((c) => isNow(c.kind)));
  const [size, setSize] = useState({ width: 0, height: 0 });
  // expo-router's TabList merges its own row/space-between style; ours must come last.
  return (
    <View {...props} pointerEvents="box-none" style={[style, styles.bar, { paddingBottom: 14 + insets.bottom }, inColumn]}>
      <View style={[styles.capsule, crowned && size.width > 0 && styles.crowned]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
        {crowned && size.width > 0 ? (
          <View style={styles.crown} pointerEvents="none">
            <Crown width={size.width} height={size.height} hot={hot} />
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

type TabButtonProps = ComponentProps<typeof Pressable> & {
  label: string;
  icon: (color: string) => ReactNode;
  isFocused?: boolean;
};

export function TabButton({ label, icon, isFocused, style, ...props }: TabButtonProps) {
  const color = isFocused ? colors.onGold : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      {...props}
      // TabTrigger merges `justifyContent: 'space-between'`; our centring must come last.
      style={[typeof style === 'function' ? undefined : style, styles.tab]}
    >
      {isFocused ? <LinearGradient colors={gradients.gold} style={styles.activeFill} pointerEvents="none" /> : null}
      {icon(color)}
      <AppText style={[styles.label, { color, fontFamily: isFocused ? fonts.bold : fonts.medium }]}>{label}</AppText>
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      start: 0,
      end: 0,
      bottom: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'flex-end',
    },
    capsule: {
      flexDirection: 'row',
      gap: 4,
      padding: 4,
      borderRadius: 32,
      backgroundColor: 'rgba(18,34,28,0.82)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.35)',
      elevation: 6,
      shadowColor: '#000',
      shadowOpacity: 0.4,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
    },
    // The crown draws the bar's ground and line itself; only the shadow stays.
    crowned: { backgroundColor: 'transparent', borderColor: 'transparent', elevation: 0, shadowOpacity: 0, boxShadow: '0px 6px 12px rgba(0,0,0,0.4)' },
    // Inside the border, so one step out on every side.
    crown: { position: 'absolute', top: -RISE - 1, left: -1 },
    tab: {
      minWidth: 96,
      height: 48,
      borderRadius: 24,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      overflow: 'hidden',
    },
    activeFill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      borderRadius: 24,
    },
    label: { fontSize: 15, lineHeight: 22 },
  }),
);
