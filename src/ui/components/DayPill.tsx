/**
 * The date at the top of Today (design §٥٨ «ب», D173): a glass pill as tall as the two buttons beside it, holding
 * tonight's moon, «١٠ رجب» in gold and «السبت ١٩ ديسمبر» under it. Tapping it opens the calendar.
 * The moon is drawn from the Hijri day (the lunar month), so it needs no astronomy and no network.
 */
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import type { HijriDate } from '@/features/prayer/types';
import { localizeDigits, type DigitStyle } from '@/lib/digits';
import { formatGregorianDay, formatHijri } from '@/lib/format';
import { moonPath } from '@/lib/moon';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, getScheme, makeStyles, touch } from '@/ui/theme';

import type { TFunction } from 'i18next';

const MOON = 26;

const Moon = memo(function Moon({ day }: { day: number }) {
  // Only the colours differ by theme: a pale gold moon at night, amber on the dawn paper.
  const light = getScheme() === 'light';
  const lit = light ? '#D69A2A' : '#F4D892';
  const disc = light ? 'rgba(105,69,15,0.10)' : 'rgba(240,207,133,0.13)';
  const rim = light ? 'rgba(105,69,15,0.40)' : 'rgba(240,207,133,0.45)';
  const glow = light ? 0.3 : 0.45;
  // The glow needs room beyond the 26-dp moon: the drawing is 16 dp larger and pulled back by margins.
  const box = MOON + 16;
  const c = box / 2;
  const r = MOON / 2 - 1;
  return (
    <Svg width={box} height={box} style={styles.moon}>
      <Defs>
        <RadialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0.45" stopColor={lit} stopOpacity={glow} />
          <Stop offset="1" stopColor={lit} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#moonGlow)" />
      <Circle cx={c} cy={c} r={r} fill={disc} stroke={rim} strokeWidth={0.8} />
      <Path d={moonPath(day, c, r)} fill={lit} />
    </Svg>
  );
});

export const DayPill = memo(function DayPill({
  date,
  hijri,
  t,
  digits,
  onPress,
}: {
  date: Date;
  hijri: HijriDate | undefined;
  t: TFunction;
  digits: DigitStyle;
  onPress: () => void;
}) {
  const greg = formatGregorianDay(date, t, digits);
  const hij = hijri ? formatHijri(hijri, t, digits) : null;
  const label = hij && hijri ? `${greg}، ${hij} ${localizeDigits(hijri.year, digits)}` : greg;
  return (
    <View style={styles.slot}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
        {hijri ? <Moon day={hijri.day} /> : null}
        <View style={styles.lines}>
          {hij ? (
            <AppText style={styles.hijri} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3}>
              {hij}
            </AppText>
          ) : null}
          <AppText style={hij ? styles.greg : styles.hijri} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3}>
            {greg}
          </AppText>
        </View>
      </Pressable>
    </View>
  );
});

const styles = makeStyles(() =>
  StyleSheet.create({
    // Takes the free width of the header row; the pill sits at its start and shrinks before it can touch the buttons.
    slot: { flex: 1, marginEnd: 12, alignItems: 'flex-start' },
    pill: {
      flexShrink: 1,
      minHeight: touch,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingStart: 12,
      paddingEnd: 18,
      paddingVertical: 4,
      borderRadius: touch / 2,
      borderWidth: 1,
      borderColor: colors.borderGold,
      backgroundColor: 'rgba(14,28,24,0.6)',
    },
    pressed: { opacity: 0.75 },
    moon: { margin: -8 },
    lines: { flexShrink: 1 },
    hijri: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.gold },
    greg: { fontSize: 11.5, lineHeight: 16, color: colors.textSubtle },
  }),
);
