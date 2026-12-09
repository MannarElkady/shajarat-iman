import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';

import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, makeStyles } from '@/ui/theme';

const ITEM = 44;
const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

/** One snapping column: three rows visible, the middle one is the value. */
function Column({ items, index, onIndex, label }: { items: string[]; index: number; onIndex: (i: number) => void; label: string }) {
  const ref = useRef<ScrollViewInstance>(null);
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM)));
    if (i !== index) onIndex(i);
  };
  const step = (d: number) => {
    const i = Math.max(0, Math.min(items.length - 1, index + d));
    onIndex(i);
    ref.current?.scrollTo({ y: i * ITEM, animated: true });
  };
  return (
    <View
      style={styles.col}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View style={styles.band} pointerEvents="none" />
      <ScrollView
        ref={ref}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        contentContainerStyle={styles.colContent}
        onLayout={() => ref.current?.scrollTo({ y: index * ITEM, animated: false })}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
      >
        {items.map((it, i) => (
          <View key={it} style={styles.item}>
            <AppText style={i === index ? styles.itemOn : styles.itemOff}>{it}</AppText>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * A number of minutes on the same wheel as the clock (alert settings, D101): one column + «د».
 * `choices` are the allowed values (e.g. 10, 15, … 90).
 */
export function WheelMinutes({ value, choices, onChange, label }: { value: number; choices: readonly number[]; onChange: (m: number) => void; label: string }) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const index = Math.max(0, choices.indexOf(value));
  return (
    <View style={styles.row}>
      <Column items={choices.map((x) => localizeDigits(x, digits))} index={index} onIndex={(i) => onChange(choices[i])} label={label} />
      <AppText style={styles.unit}>{t('alerts.minUnit')}</AppText>
    </View>
  );
}

/** Hour · minute (5-minute steps) · am/pm, as in D-PlanEdit. `value` is 'HH:mm' (24 h). */
export function WheelTime({ value, onChange }: { value: string; onChange: (hhmm: string) => void }) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const [h, m] = value.split(':').map(Number);
  const pm = h >= 12;
  const hour12 = h % 12 || 12;
  const minIdx = Math.min(11, Math.round(m / 5));
  const emit = (h12: number, mIdx: number, isPm: boolean) => {
    const h24 = (h12 % 12) + (isPm ? 12 : 0);
    onChange(`${String(h24).padStart(2, '0')}:${String(MINUTES[mIdx]).padStart(2, '0')}`);
  };
  const hours = HOURS.map((x) => localizeDigits(x, digits));
  const minutes = MINUTES.map((x) => localizeDigits(String(x).padStart(2, '0'), digits));

  const hourCol = <Column key="h" items={hours} index={hour12 - 1} onIndex={(i) => emit(HOURS[i], minIdx, pm)} label={t('planEdit.hour')} />;
  const minCol = <Column key="m" items={minutes} index={minIdx} onIndex={(i) => emit(hour12, i, pm)} label={t('planEdit.minute')} />;
  const colon = (
    <AppText key="c" style={styles.colon}>
      :
    </AppText>
  );
  const ampm = (
    <Pressable key="a" accessibilityRole="button" onPress={() => emit(hour12, minIdx, !pm)} style={styles.ampm}>
      <AppText style={styles.ampmText}>{pm ? t('plan.pm') : t('plan.am')}</AppText>
    </Pressable>
  );
  // The row is mirrored in Arabic, so the minutes go first to read «٨ : ٣٠ م» like the mockup.
  return <View style={styles.row}>{I18nManager.isRTL ? [minCol, colon, hourCol, ampm] : [hourCol, colon, minCol, ampm]}</View>;
}

const styles = makeStyles(() =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
    },
    col: { width: 64, height: ITEM * 3 },
    band: {
      position: 'absolute',
      top: ITEM,
      height: ITEM,
      start: 0,
      end: 0,
      borderRadius: 12,
      backgroundColor: 'rgba(240,207,133,0.1)',
    },
    colContent: { paddingVertical: ITEM },
    item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
    itemOn: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 36,
      color: colors.gold,
    },
    itemOff: { fontSize: 18, lineHeight: 26, color: '#6F7D76' },
    colon: { fontSize: 28, lineHeight: 36, color: colors.gold },
    ampm: {
      minWidth: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ampmText: { fontSize: 18, lineHeight: 26, color: '#DCE3DE' },
    unit: { fontSize: 18, lineHeight: 26, color: '#DCE3DE' },
  }),
);
