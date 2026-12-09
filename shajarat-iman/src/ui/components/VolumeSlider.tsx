import { useEffect, useState } from 'react';
import { I18nManager, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/ui/components/AppText';
import { colors, makeStyles } from '@/ui/theme';

const STEP = 5;

/** Mutable gesture state, updated through `sync` so the handlers made once always see the latest props. */
class Live {
  w = 0;
  value = 0;
  onChange: (v: number) => void = () => {};
  onCommit: (v: number) => void = () => {};
  startX = 0;
  last = -1;
  sync(w: number, value: number, onChange: (v: number) => void, onCommit: (v: number) => void) {
    this.w = w;
    this.value = value;
    this.onChange = onChange;
    this.onCommit = onCommit;
  }
}
const THUMB = 18;

/** The speaker glyph; more waves as the level rises (design §33). */
function Speaker({ pct }: { pct: number }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path d="M4 9v6h4l5 4V5L8 9z" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinejoin="round" />
      {pct > 30 ? <Path d="M16 9a4 4 0 0 1 0 6" stroke={colors.gold} strokeWidth={1.6} fill="none" strokeLinecap="round" /> : null}
      {pct > 70 ? <Path d="M18.5 6.5a7.5 7.5 0 0 1 0 11" stroke={colors.gold} strokeWidth={1.6} fill="none" strokeLinecap="round" /> : null}
    </Svg>
  );
}

/**
 * The level of one prayer's athan, 0–100 % in steps of 5 (D144). A slim track with a gold thumb in a 48 dp touch
 * row; it fills from the reading start (right in Arabic). `onChange` fires while dragging (live preview level) and
 * `onCommit` once on release (saved).
 */
export function VolumeSlider({
  value,
  label,
  percentText,
  onChange,
  onCommit,
}: {
  value: number;
  label: string;
  percentText: string;
  onChange: (v: number) => void;
  onCommit: (v: number) => void;
}) {
  const [w, setW] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const rtl = I18nManager.isRTL;
  const shown = drag ?? value;
  // The latest props for the gesture handlers (created once).
  const [live] = useState(() => new Live());
  useEffect(() => {
    live.sync(w, value, onChange, onCommit);
  });

  const [handlers] = useState(() => {
    const fromX = (x: number) => {
      const ratio = Math.min(1, Math.max(0, live.w > 0 ? x / live.w : 0));
      return Math.round(((rtl ? 1 - ratio : ratio) * 100) / STEP) * STEP;
    };
    const set = (v: number) => {
      if (v === live.last) return;
      live.last = v;
      setDrag(v);
      live.onChange(v);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        live.startX = e.nativeEvent.locationX;
        live.last = -1;
        set(fromX(live.startX));
      },
      onPanResponderMove: (_e, g) => set(fromX(live.startX + g.dx)),
      onPanResponderRelease: () => {
        const v = live.last >= 0 ? live.last : live.value;
        setDrag(null);
        live.onCommit(v);
      },
      onPanResponderTerminate: () => setDrag(null),
    }).panHandlers;
  });

  const usable = Math.max(0, w - THUMB);
  const along = (shown / 100) * usable;
  const x = rtl ? usable - along : along;
  return (
    <View style={styles.row}>
      <Speaker pct={shown} />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: shown, text: percentText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const next = Math.min(100, Math.max(0, shown + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP)));
          onChange(next);
          onCommit(next);
        }}
        onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
        style={styles.touch}
        {...handlers}
      >
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, { width: THUMB / 2 + along }, rtl && styles.fillEnd]} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left: x }]} />
      </View>
      <AppText style={styles.pct}>{percentText}</AppText>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, marginTop: -8, paddingBottom: 2 },
    touch: { flex: 1, height: 48, justifyContent: 'center', direction: 'ltr' },
    track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(169,181,174,0.25)', overflow: 'hidden' },
    fill: { height: 4, backgroundColor: colors.gold },
    fillEnd: { alignSelf: 'flex-end' },
    thumb: {
      position: 'absolute',
      top: 15,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: '#F4D892',
      shadowColor: colors.gold,
      shadowOpacity: 0.6,
      shadowRadius: 6,
      elevation: 3,
    },
    pct: { minWidth: 40, fontSize: 12, lineHeight: 18, color: colors.gold, textAlign: 'center' },
  }),
);
