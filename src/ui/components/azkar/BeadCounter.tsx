/**
 * The small misbaha of one dhikr (design §٣٨ A): a gold thread with up to 11 beads; each count moves a bead to the
 * start side where it glows; the count «n/m» sits at the start. A hundred turns the same 11 beads round.
 */
import { memo } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { beadsOf } from '@/features/azkar/progress';
import { localizeDigits, type DigitStyle } from '@/lib/digits';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

const W = 96;
const H = 18;
const R = 4.4;

export const BeadCounter = memo(function BeadCounter({ n, total, digits }: { n: number; total: number; digits: DigitStyle }) {
  const { beads, done } = beadsOf(n, total);
  const rtl = I18nManager.isRTL;
  const x0 = 6;
  const x1 = W - 6;
  const step = (x1 - x0) / Math.max(1, beads);
  // Counted beads gather at the START side (right in Arabic, left in English); the rest wait with a gap.
  const at = (i: number) => {
    const fromStart = i < done ? i : null;
    const left = fromStart !== null ? x0 + 3 + fromStart * step : x0 + 3 + (beads - 1 - (i - done)) * step * 0.82 + (done ? step * 0.6 : 0);
    return rtl ? W - left : left;
  };
  const count = `${localizeDigits(n, digits)}/${localizeDigits(total, digits)}`;
  return (
    <View style={styles.row} accessible accessibilityLabel={count}>
      <AppText style={styles.count}>{count}</AppText>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <RadialGradient id="bcBead" cx="35%" cy="30%" r="70%">
            <Stop offset="0" stopColor={lc('#FFF3C4')} />
            <Stop offset="0.6" stopColor={lc('#F0CF85')} />
            <Stop offset="1" stopColor={lc('#B98A3A')} />
          </RadialGradient>
        </Defs>
        <Path d={`M${x0} 9 Q${(x0 + x1) / 2} 13 ${x1} 9`} fill="none" stroke={lc('#9B7B4F')} strokeWidth={1.2} />
        {Array.from({ length: beads }, (_, i) => {
          const on = i < done;
          return (
            <Circle
              key={i}
              cx={at(i)}
              cy={9.5}
              r={R}
              fill={on ? 'url(#bcBead)' : lc('#1d3a2e')}
              stroke={on ? lc('#F0CF85') : lc('rgba(240,207,133,0.55)')}
              strokeWidth={0.9}
            />
          );
        })}
      </Svg>
    </View>
  );
});

const styles = makeStyles(() =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.35)',
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    count: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, color: colors.gold, minWidth: 30, textAlign: 'center' },
  }),
);
