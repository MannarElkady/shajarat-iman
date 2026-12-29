/**
 * The D2 prayer ring (D49): the 5 prayers on an ellipse around the tree, the elapsed time as a
 * gold arc with a glowing dot, and the countdown chip sitting on the arc.
 * Geometry is taken 1:1 from the D2-Today mockup (390-wide frame): ellipse centre (195, 300),
 * radii 140 × 170. In LTR the ring is mirrored so time flows left to right.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { I18nManager, Pressable, StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import type { PrayerState } from '@/features/prayer/times';
import { PRAYERS, type DayTimes, type Prayer } from '@/features/prayer/types';
import { AppText } from '@/ui/components/AppText';
import { CheckIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles, lc, fixed } from '@/ui/theme';

export const RING_WIDTH = 390;
export const RING_HEIGHT = 500;

const CX = 195;
const CY = 300;
const RX = 140;
const RY = 170;
/** Ring angles (degrees, canvas orientation) of Fajr → Isha, then the next Fajr. */
const ANGLES = [20, -90, -150, -195, -245, -340];
/** Pill centres in the mockup (RTL); the tree's growth animation pulses the doer's pill (design §٤١ب). */
export const CENTRES: Record<Prayer, [number, number]> = {
  fajr: [327, 358],
  dhuhr: [195, 130],
  asr: [74, 215],
  maghrib: [60, 344],
  isha: [136, 454],
};

/** Where along each segment (Fajr→Dhuhr … Isha→Fajr) the countdown chip sits. */
const CHIP_AT = [0.5, 0.7, 0.5, 0.35, 0.6];

const mirror = !I18nManager.isRTL;
const mx = (x: number) => (mirror ? RING_WIDTH - x : x);

function point(deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [mx(CX + RX * Math.cos(a)), CY + RY * Math.sin(a)];
}

/** An arc path along the ellipse from a0 to a1 (sampled every 2°). */
function arcPath(a0: number, a1: number) {
  const steps = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 2));
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const [x, y] = point(a0 + ((a1 - a0) * i) / steps);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  return d;
}

export type PillState = 'now' | 'next' | 'past' | 'upcoming' | 'prayed' | 'prayedSleeping' | 'wilting' | 'revived';

/** What today's log says about a prayer (F03). */
export type PillRecord = 'prayed' | 'late' | 'qada' | 'revived' | undefined;

/** The Duha / Qiyam tag under the countdown chip, shown only inside the prayer's window (D110, option C). */
export type NaflTag = {
  key: 'sunnah_duha' | 'sunnah_qiyam';
  label: string;
  done: boolean;
};

type Props = {
  nafl?: NaflTag | null;
  onNaflPress?: (k: NaflTag['key']) => void;
  day: DayTimes | undefined;
  state: PrayerState;
  now: number;
  prayerName: (p: Prayer) => string;
  formatTime: (ms: number) => string;
  /** The time shown on a pill when it is not the prayer time (Jumu'ah at the mosque time, D94). */
  timeOf?: (p: Prayer) => number;
  nowLabel: string;
  countdown: string | null;
  untilLabel: string | null;
  countdownA11y: string | null;
  /** Today's answer for a prayer, if any. */
  recordOf: (p: Prayer) => PillRecord;
  /** The awake limbs (focus prayers): their prayed pill is the bright green one (D32). */
  awake: Prayer[];
  qadaLabel: string;
  /** Tap on a pill: the make-up sheet for a wilting one, the info sheet otherwise (D-Qada, D-PillInfo). */
  onPillPress?: (p: Prayer) => void;
  /** The names, the countdown and the tag are drawn this much larger: they keep their size while Today shrinks the ring. */
  nameScale?: number;
};

export function PrayerRing({
  day,
  state,
  now,
  prayerName,
  formatTime,
  timeOf,
  nowLabel,
  countdown,
  untilLabel,
  countdownA11y,
  recordOf,
  awake,
  qadaLabel,
  onPillPress,
  nafl = null,
  onNaflPress,
  nameScale = 1,
}: Props) {
  const keep = nameScale === 1 ? null : { transform: [{ scale: nameScale }] };
  const k = state.prev ? PRAYERS.indexOf(state.prev.prayer) : -1;
  const a0 = k >= 0 ? ANGLES[k] : null;
  const a1 = k >= 0 ? ANGLES[k + 1] : null;
  const head = a0 !== null && a1 !== null ? a0 + (a1 - a0) * state.progress : null;
  const [hx, hy] = head !== null ? point(head) : [0, 0];

  const pillState = (p: Prayer): PillState => {
    const r = recordOf(p);
    if (r === 'prayed' || r === 'late') return awake.includes(p) ? 'prayed' : 'prayedSleeping';
    if (r === 'revived') return 'revived';
    if (r === 'qada') return 'wilting';
    if (state.current === p) return 'now';
    // The next prayer is gold when nothing is open, or the open one is already answered (D2: Maghrib ✓ → Isha gold).
    const currentAnswered = state.current ? recordOf(state.current) !== undefined : true;
    if (currentAnswered && state.next?.prayer === p) return 'next';
    return day && day[p] <= now ? 'past' : 'upcoming';
  };

  // The chip sits on the arc of the current segment, nudged outward. The point along each
  // segment is chosen so the chip never covers a pill (Maghrib→Isha matches the mockup).
  let chip: ViewStyle | null = null;
  if (countdown && a0 !== null && a1 !== null) {
    const [x, y] = point(a0 + (a1 - a0) * CHIP_AT[k]);
    const ox = mx(CX) + (x - mx(CX)) * 1.06;
    const oy = CY + (y - CY) * 1.06;
    // Anchored on the side nearer the edge so a wider label («to Maghrib») grows inward, never off-screen.
    chip = ox > RING_WIDTH / 2 ? { right: Math.max(RING_WIDTH - (ox + 59), 8), top: oy - 13 } : { left: Math.max(ox - 59, 8), top: oy - 13 };
  }

  // Right under the chip, on the same side, so it never covers a pill or the chip itself.
  const tagStyle: ViewStyle = chip ? { ...chip, top: (chip.top as number) + 31, minWidth: undefined } : { left: RING_WIDTH / 2 - 60, top: 440 };

  return (
    <View style={styles.box} pointerEvents="box-none">
      <Svg width={RING_WIDTH} height={RING_HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="headGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={lc('#FFE7A8')} stopOpacity={0.95} />
            <Stop offset="0.35" stopColor={lc('#F0CF85')} stopOpacity={0.5} />
            <Stop offset="1" stopColor={lc('#F0CF85')} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {k > 0 ? <Path d={arcPath(ANGLES[0], ANGLES[k])} stroke={lc('rgba(240,207,133,0.32)')} strokeWidth={1.5} fill="none" /> : null}
        {a0 !== null && a1 !== null ? <Path d={arcPath(a0, a1)} stroke={lc('rgba(240,207,133,0.45)')} strokeWidth={1.5} strokeDasharray="3 6" fill="none" /> : null}
        {a0 !== null && head !== null ? (
          <>
            <Path d={arcPath(a0, head)} stroke={lc('rgba(255,217,138,0.35)')} strokeWidth={9} strokeLinecap="round" fill="none" />
            <Path d={arcPath(a0, head)} stroke={colors.goldLight} strokeWidth={3.2} strokeLinecap="round" fill="none" />
            <Circle cx={hx} cy={hy} r={13} fill="url(#headGlow)" />
            <Circle cx={hx} cy={hy} r={3.6} fill={lc('#FFF3CF')} />
          </>
        ) : null}
      </Svg>

      {PRAYERS.map((p) => {
        const s = pillState(p);
        const [cx, cy] = CENTRES[p];
        const time = day ? formatTime(timeOf ? timeOf(p) : day[p]) : '—';
        const done = s === 'prayed' || s === 'prayedSleeping' || s === 'revived';
        const label = `${prayerName(p)}${done ? ' ✓' : ''} ${s === 'now' ? nowLabel : time}`;
        // «المغرب ✓»: the check is drawn (the ✓ glyph falls back to a shape like «٧»).
        const nameRow = (
          <View style={styles.nameRow}>
            <AppText style={[styles.name, nameStyles[s]]}>{prayerName(p)}</AppText>
            {done ? <CheckIcon size={s === 'prayedSleeping' ? 12 : 13} color={(nameStyles[s].color as string) ?? colors.text} strokeWidth={2.6} /> : null}
          </View>
        );

        const wide = s === 'now' || s === 'next' || s === 'prayed' || s === 'revived';
        const w = wide ? 100 : 96;
        const green = s === 'prayed' || s === 'revived';
        return (
          <View key={p} style={[styles.pillSlot, { width: w, left: mx(cx) - w / 2, top: cy - 23 }, s === 'prayedSleeping' && styles.sleeping, keep]}>
            {s === 'now' || s === 'next' ? (
              <>
                {/* Soft glow and the 5px gold ring of the mockup (views: Android box-shadow ignores the radius). */}
                <View style={styles.glow} pointerEvents="none" />
                <View style={styles.halo} pointerEvents="none" />
              </>
            ) : null}
            {green ? <View style={styles.greenGlow} pointerEvents="none" /> : null}
            {green ? (
              <LinearGradient
                colors={[fixed('#2F8A64'), fixed('#1D5A43')]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.pill, s === 'revived' && styles.revived]}
              >
                {nameRow}
                <AppText style={[styles.time, timeStyles[s]]}>{time}</AppText>
              </LinearGradient>
            ) : (
              <View style={[styles.pill, pillStyles[s]]}>
                {nameRow}
                <AppText style={[styles.time, timeStyles[s]]}>{s === 'now' ? nowLabel : time}</AppText>
              </View>
            )}
            {/* D145: a missed prayer keeps the normal pill; a small amber ↺ badge on its corner marks the make-up. */}
            {s === 'wilting' ? (
              <View pointerEvents="none" style={styles.qadaBadge}>
                <Svg width={12} height={12} viewBox="0 0 24 24">
                  <Path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" fill="none" stroke={lc('#1A1F18')} strokeWidth={3} strokeLinecap="round" />
                  <Path d="M4 3.5v5.5h5.5" fill="none" stroke={lc('#1A1F18')} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
            ) : null}
            {/* The touch layer sits on top: making the slot itself pressable clipped the halo to a square. */}
            <Pressable accessibilityRole="button" accessibilityLabel={s === 'wilting' ? `${label} · ${qadaLabel}` : label} onPress={() => onPillPress?.(p)} style={styles.touch} />
          </View>
        );
      })}

      {chip ? (
        <View accessible accessibilityRole="timer" accessibilityLabel={countdownA11y ?? undefined} style={[styles.chip, chip, keep]}>
          <AppText style={styles.countdown}>{countdown}</AppText>
          <AppText style={styles.until} numberOfLines={1}>
            {untilLabel}
          </AppText>
        </View>
      ) : null}

      {nafl ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={nafl.label}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          onPress={() => onNaflPress?.(nafl.key)}
          style={[styles.naflTag, tagStyle, nafl.done && styles.naflTagDone, keep]}
        >
          <View style={styles.nameRow}>
            {nafl.done ? <CheckIcon size={11} color={lc('#BFF0D3')} strokeWidth={2.6} /> : null}
            <AppText style={[styles.naflTagText, nafl.done && styles.naflTagTextDone]}>{nafl.label}</AppText>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    naflTag: {
      position: 'absolute',
      height: 26,
      paddingHorizontal: 10,
      borderRadius: 14,
      justifyContent: 'center',
      backgroundColor: '#2a2a14',
      borderWidth: 1,
      borderColor: '#F0CF85',
    },
    naflTagDone: {
      backgroundColor: 'rgba(30,90,67,0.92)',
      borderColor: 'rgba(120,214,160,0.8)',
    },
    naflTagText: {
      fontFamily: fonts.medium,
      fontSize: 12,
      lineHeight: 18,
      color: '#FFE7A8',
    },
    naflTagTextDone: { color: '#CFF5DF' },
    // The ring is drawn in physical coordinates (like the SVG), so lay it out LTR even in Arabic.
    box: {
      position: 'absolute',
      top: 0,
      width: RING_WIDTH,
      height: RING_HEIGHT,
      direction: 'ltr',
    },
    pillSlot: { position: 'absolute', height: 46 },
    touch: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      borderRadius: 23,
    },
    nameRow: {
      flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
      alignItems: 'center',
      gap: 4,
    },
    sleeping: { opacity: 0.85 },
    greenGlow: {
      position: 'absolute',
      top: -8,
      bottom: -8,
      left: -8,
      right: -8,
      borderRadius: 31,
      backgroundColor: 'rgba(120,220,170,0.12)',
    },
    revived: { borderWidth: 1.5, borderColor: colors.qada },
    qadaBadge: {
      position: 'absolute',
      top: -7,
      right: -4,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.gold,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.gold,
      shadowOpacity: 0.7,
      shadowRadius: 6,
      elevation: 4,
    },
    pill: {
      flex: 1,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      direction: I18nManager.isRTL ? 'rtl' : 'ltr',
    },
    halo: {
      position: 'absolute',
      top: -5,
      bottom: -5,
      left: -5,
      right: -5,
      borderRadius: 28,
      backgroundColor: 'rgba(240,207,133,0.12)',
    },
    glow: {
      position: 'absolute',
      top: -14,
      bottom: -14,
      left: -14,
      right: -14,
      borderRadius: 37,
      backgroundColor: 'rgba(240,207,133,0.07)',
    },
    name: { fontSize: 14, lineHeight: 17.5, fontFamily: fonts.semibold },
    time: { fontSize: 12, lineHeight: 15, color: colors.textSubtle },
    chip: {
      position: 'absolute',
      minWidth: 118,
      height: 26,
      paddingHorizontal: 8,
      borderRadius: 18,
      backgroundColor: 'rgba(12,24,20,0.9)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.55)',
      // The box is LTR for geometry; the chip's own content follows the language.
      direction: I18nManager.isRTL ? 'rtl' : 'ltr',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    countdown: {
      fontFamily: fonts.bold,
      fontSize: 17,
      lineHeight: 22,
      color: colors.goldLight,
      fontVariant: ['tabular-nums'],
      textShadowColor: 'rgba(240,207,133,0.5)',
      textShadowRadius: 10,
    },
    until: { fontSize: 11, lineHeight: 16, color: colors.textMuted },
  }),
);

const pillStyles = makeStyles(() => ({
  now: {
    borderWidth: 1.5,
    borderColor: colors.gold,
    backgroundColor: 'rgba(20,36,30,0.92)',
  },
  next: {
    borderWidth: 1.5,
    borderColor: colors.gold,
    backgroundColor: 'rgba(20,36,30,0.92)',
  },
  // More opaque than the mockup's 0.5/0.6: the mockup blurs what is behind (backdrop-filter),
  // which hides the ring line under the pill; here the fill does that.
  past: {
    borderWidth: 1,
    borderColor: 'rgba(169,181,174,0.4)',
    backgroundColor: 'rgba(10,22,19,0.88)',
  },
  upcoming: {
    borderWidth: 1,
    borderColor: 'rgba(169,181,174,0.45)',
    backgroundColor: 'rgba(10,22,19,0.9)',
  },
  prayed: {},
  prayedSleeping: {
    borderWidth: 1,
    borderColor: 'rgba(169,181,174,0.4)',
    backgroundColor: 'rgba(10,22,19,0.88)',
  },
  wilting: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.qada,
    backgroundColor: 'rgba(26,30,22,0.92)',
  },
  revived: {},
} as Record<PillState, ViewStyle>));
const nameStyles = makeStyles(() => ({
  now: { fontFamily: fonts.bold, color: colors.text },
  next: { fontFamily: fonts.bold, fontSize: 15, color: colors.textStrong },
  past: { color: '#DCE3DE' },
  upcoming: { color: colors.text },
  prayed: { fontFamily: fonts.bold, fontSize: 15, color: fixed('#F6F3EA') },
  prayedSleeping: { color: '#DCE3DE' },
  wilting: { color: colors.qadaText },
  revived: { fontFamily: fonts.bold, fontSize: 15, color: fixed('#F6F3EA') },
} as Record<PillState, TextStyle>));
const timeStyles = makeStyles(() => ({
  now: { color: colors.gold },
  next: { color: colors.gold },
  past: {},
  upcoming: {},
  prayed: { color: fixed('#D6EEE2') },
  prayedSleeping: {},
  wilting: { color: '#E2B45C' },
  revived: { color: fixed('#D6EEE2') },
} as Record<PillState, TextStyle>));
