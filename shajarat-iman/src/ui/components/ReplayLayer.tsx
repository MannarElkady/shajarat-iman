/**
 * The new growth, one piece after another (design §٤١ب). Every deed has the same three beats:
 *   1. a spark leaves the roots, climbs the trunk and runs along the doer's limb (a prayer's toward its name on the
 *      ring, a story's along its rose branch), leaving a lit trail that fades behind it;
 *   2. the new twig draws out from the limb, then the thing itself grows: a leaf unfurls with gold rays, a golden leaf
 *      shimmers, a blossom shows a bud and opens petal by petal, a fruit swells, dew forms and slides, a firefly light
 *      comes down from the sky in an arc;
 *   3. it settles: a burst of small sparkles and a soft ring; for a prayer its pill glows and shows ✓.
 * UI thread only (Reanimated): one shared clock per piece, nothing re-rendered while it plays, and the layer is gone
 * when it ends. Never rendered when motion is reduced (the picture simply shows the new tree).
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Path, Polyline, RadialGradient, Stop } from 'react-native-svg';

import type { Prayer } from '@/features/prayer/types';
import type { Route } from '@/features/rewards/route';
import { TOTAL_MS, type Step } from '@/features/rewards/replay';
import { DESIGN_WIDTH, TREE_HEIGHT } from '@/features/rewards/paint';
import { CENTRES } from '@/ui/components/PrayerRing';
import { colors, lc } from '@/ui/theme';

export type RoutedStep = Step & { route: Route };

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

const GOLD = '#F0CF85';
const ROSE = '#F4B6A8';
const BARK = '#8A6A44';
const SIZE = 40;
const PETALS = [0, 72, 144, 216, 288];
const RAYS = [0, 60, 120, 180, 240, 300];
const SPARKS: [number, number][] = [[-16, -14], [17, -10], [-12, 15], [15, 13]];
const PRAYER_OF = /^leaf:[^:]+:(fajr|dhuhr|asr|maghrib|isha)$/;
/** The LTR picture is the mirror of the RTL one (LivingTree flips the whole box); text inside it flips back. */
const unflip = I18nManager.isRTL ? undefined : { transform: [{ scaleX: -1 }] };

/** Beats of a piece, as fractions of its duration. */
const RUN = 0.42; // the spark reaches the new place
const WOOD = 0.56; // the new twig has drawn out
const GROWN = 0.86; // the thing has grown; it settles until 1

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};
/** 0..1 progress of `t` through [a, b]. */
const seg = (t: number, a: number, b: number) => {
  'worklet';
  return clamp01((t - a) / (b - a));
};

const lengthOf = (pts: [number, number][]) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/**
 * The new twig: a soft curve from the limb (about 44 px back along the route) out to the new thing, bending the way the
 * limb was going — fresh wood never has a corner.
 */
function twigOf(pts: [number, number][]): [number, number][] {
  const end = pts[pts.length - 1];
  let start = end;
  let left = 44;
  for (let i = pts.length - 1; i > 0 && left > 0; i--) {
    const [x1, y1] = pts[i];
    const [x0, y0] = pts[i - 1];
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d <= left) {
      start = [x0, y0];
      left -= d;
    } else {
      const f = left / d;
      start = [x1 + (x0 - x1) * f, y1 + (y0 - y1) * f];
      left = 0;
    }
  }
  // Quadratic curve start → (the bend) → end, sampled.
  // The bend: the last limb point before the new thing, when it lies on this stretch; otherwise a straight-ish twig.
  const bend = pts.length > 2 ? pts[pts.length - 2] : null;
  const c: [number, number] = bend && Math.hypot(bend[0] - end[0], bend[1] - end[1]) < 44 ? bend : [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
  return Array.from({ length: 13 }, (_, i): [number, number] => {
    const u = i / 12;
    return [(1 - u) ** 2 * start[0] + 2 * (1 - u) * u * c[0] + u * u * end[0], (1 - u) ** 2 * start[1] + 2 * (1 - u) * u * c[1] + u * u * end[1]];
  });
}

/** A polyline that draws itself from start to end over [a, b] and fades over [fadeA, fadeB]. */
function DrawnLine({ t, pts, a, b, fadeA, fadeB, color, width, glow }: { t: SharedValue<number>; pts: [number, number][]; a: number; b: number; fadeA: number; fadeB: number; color: string; width: number; glow?: boolean }) {
  const len = Math.max(1, lengthOf(pts));
  const points = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const props = useAnimatedProps(() => {
    const p = seg(t.value, a, b);
    const fade = fadeB > fadeA ? 1 - seg(t.value, fadeA, fadeB) : 1;
    return { strokeDashoffset: len * (1 - p), strokeOpacity: p > 0 ? fade : 0 };
  });
  return (
    <>
      {glow ? <AnimatedPolyline points={points} fill="none" stroke={color} strokeWidth={width + 6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[len, len]} opacity={0.25} animatedProps={props} /> : null}
      <AnimatedPolyline points={points} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[len, len]} animatedProps={props} />
    </>
  );
}

/** The spark and two smaller lights trailing it along the route. */
function Spark({ t, table, tint, lag, r }: { t: SharedValue<number>; table: { at: number[]; xs: number[]; ys: number[] }; tint: string; lag: number; r: number }) {
  const style = useAnimatedStyle(() => {
    const p = clamp01((t.value - lag) / RUN);
    const on = t.value > lag && t.value < RUN + lag + 0.05;
    const x = interpolate(p, table.at, table.xs);
    const y = interpolate(p, table.at, table.ys);
    return {
      opacity: on ? (1 - seg(t.value, RUN + lag - 0.02, RUN + lag + 0.05)) * (lag ? 0.55 : 1) : 0,
      transform: [{ translateX: x - r }, { translateY: y - r }, { scale: 0.85 + 0.3 * Math.sin(p * Math.PI) }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { width: r * 2, height: r * 2 }, style]}>
      <Svg width={r * 2} height={r * 2} viewBox="-10 -10 20 20">
        <Circle r={10} fill={lc(tint)} opacity={0.35} />
        <Circle r={4} fill="#FFF6D8" />
      </Svg>
    </Animated.View>
  );
}

/** A view centred on the new thing. */
function At({ x, y, size = SIZE, style, children }: { x: number; y: number; size?: number; style: ReturnType<typeof useAnimatedStyle>; children: React.ReactNode }) {
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      {children}
    </Animated.View>
  );
}

function Leaf({ t, x, y, golden }: { t: SharedValue<number>; x: number; y: number; golden: boolean }) {
  // Unfurls: opens from a thin curl, overshoots a little, settles.
  const body = useAnimatedStyle(() => {
    const q = seg(t.value, WOOD - 0.04, GROWN);
    return {
      opacity: q > 0 ? Math.min(1, q * 5) : 0,
      transform: [{ rotate: `${interpolate(q, [0, 1], [-50, 0])}deg` }, { scaleX: interpolate(q, [0, 0.6, 0.85, 1], [0.1, 1.18, 0.96, 1]) }, { scaleY: interpolate(q, [0, 0.5, 1], [0.25, 1.05, 1]) }],
    };
  });
  // A golden leaf: a band of light sweeps across it.
  const shimmer = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.1, 1);
    return { opacity: golden && q > 0 && q < 1 ? 0.8 * Math.sin(q * Math.PI) : 0, transform: [{ translateX: interpolate(q, [0, 1], [-14, 14]) }, { rotate: '20deg' }] };
  });
  return (
    <At x={x} y={y} style={body}>
      <Svg width={SIZE} height={SIZE} viewBox="-20 -20 40 40">
        <Path d="M-11,0 C-4,-10 9,-11 13,0 C9,11 -4,10 -11,0 Z" fill={lc(golden ? '#9BD8B4' : '#A6F0C6')} />
        <Path d="M-9,0 L11,0" stroke={lc(golden ? '#E2BD6B' : '#5FB08A')} strokeWidth={golden ? 1.8 : 1.2} />
      </Svg>
      <Animated.View style={[styles.abs, styles.shimmer, shimmer]} />
    </At>
  );
}

function Rays({ t, x, y, tint }: { t: SharedValue<number>; x: number; y: number; tint: string }) {
  const style = useAnimatedStyle(() => {
    const q = seg(t.value, WOOD + 0.06, GROWN + 0.04);
    return { opacity: q > 0 && q < 1 ? 0.9 * (1 - q) : 0, transform: [{ scale: 0.5 + 0.9 * q }] };
  });
  return (
    <At x={x} y={y} size={64} style={style}>
      <Svg width={64} height={64} viewBox="-32 -32 64 64">
        {RAYS.map((a) => (
          <Path key={a} d="M0 -14 L0 -26" stroke={lc(tint)} strokeWidth={2} strokeLinecap="round" transform={`rotate(${a})`} />
        ))}
      </Svg>
    </At>
  );
}

function Petal({ t, angle, i }: { t: SharedValue<number>; angle: number; i: number }) {
  // One after another: each petal opens out from the centre.
  const style = useAnimatedStyle(() => {
    const a = WOOD + 0.1 + i * 0.045;
    const q = seg(t.value, a, a + 0.12);
    return { opacity: q > 0 ? 1 : 0, transform: [{ rotate: `${angle}deg` }, { translateY: -6 * q }, { scale: interpolate(q, [0, 0.7, 1], [0.1, 1.15, 1]) }] };
  });
  return (
    <Animated.View style={[styles.abs, styles.petal, style]}>
      <Svg width={12} height={16} viewBox="-6 -8 12 16">
        <Ellipse rx={5} ry={7.5} fill={colors.blossom} />
      </Svg>
    </Animated.View>
  );
}

function Blossom({ t, x, y }: { t: SharedValue<number>; x: number; y: number }) {
  const bud = useAnimatedStyle(() => {
    const q = seg(t.value, WOOD - 0.04, WOOD + 0.1);
    const open = seg(t.value, WOOD + 0.1, WOOD + 0.2);
    return { opacity: q > 0 ? 1 - open : 0, transform: [{ scale: interpolate(q, [0, 1], [0.2, 1]) }] };
  });
  const heart = useAnimatedStyle(() => ({ opacity: seg(t.value, WOOD + 0.12, WOOD + 0.2), transform: [{ scale: interpolate(seg(t.value, WOOD + 0.12, GROWN), [0, 1], [0.4, 1]) }] }));
  const glow = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.04, 1);
    return { opacity: q > 0 ? 0.75 * Math.sin(q * Math.PI) : 0, transform: [{ scale: 0.7 + 0.6 * q }] };
  });
  const still = useAnimatedStyle(() => ({ opacity: seg(t.value, WOOD + 0.08, WOOD + 0.1) }));
  return (
    <>
      <At x={x} y={y} size={56} style={glow}>
        <Svg width={56} height={56} viewBox="-28 -28 56 56">
          <Defs>
            <RadialGradient id="rpBloom" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={lc('#FFD9C9')} stopOpacity={0.8} />
              <Stop offset="1" stopColor={lc('#FFD9C9')} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle r={28} fill="url(#rpBloom)" />
        </Svg>
      </At>
      <At x={x} y={y} style={bud}>
        <Svg width={SIZE} height={SIZE} viewBox="-20 -20 40 40">
          <Path d="M0 9 V2" stroke={lc(BARK)} strokeWidth={1.6} />
          <Ellipse cx={0} cy={-2} rx={4} ry={6.5} fill={lc('#E9A9B8')} />
          <Path d="M-4 1 c1.5 -4 6.5 -4 8 0" fill={lc('#3E8A66')} />
        </Svg>
      </At>
      <At x={x} y={y} style={still}>
        {PETALS.map((a, i) => (
          <Petal key={a} t={t} angle={a} i={i} />
        ))}
        <Animated.View style={[styles.abs, styles.heart, heart]}>
          <Svg width={8} height={8} viewBox="-4 -4 8 8">
            <Circle r={3.2} fill={colors.gold} />
          </Svg>
        </Animated.View>
      </At>
    </>
  );
}

function Fruit({ t, x, y }: { t: SharedValue<number>; x: number; y: number }) {
  const body = useAnimatedStyle(() => {
    const q = seg(t.value, WOOD - 0.02, GROWN);
    return { opacity: q > 0 ? 1 : 0, transform: [{ translateY: 4 * q }, { scale: interpolate(q, [0, 0.7, 0.88, 1], [0.1, 1.14, 0.97, 1]) }] };
  });
  const glint = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.06, 1);
    return { opacity: q > 0 && q < 1 ? Math.sin(q * Math.PI) : 0, transform: [{ translateX: interpolate(q, [0, 1], [-6, 5]) }, { translateY: 4 }] };
  });
  return (
    <At x={x} y={y} style={body}>
      <Svg width={SIZE} height={SIZE} viewBox="-20 -20 40 40">
        <Defs>
          <RadialGradient id="rpFruit" cx="35%" cy="32%" r="70%">
            <Stop offset="0" stopColor={lc('#FFF0C2')} />
            <Stop offset="0.45" stopColor={lc('#F2B65A')} />
            <Stop offset="1" stopColor={lc('#B9702C')} />
          </RadialGradient>
          <RadialGradient id="rpFruitGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={lc('#F2B65A')} stopOpacity={0.6} />
            <Stop offset="1" stopColor={lc('#F2B65A')} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d="M0 -14 V-8" stroke={lc(BARK)} strokeWidth={1.6} />
        <Circle r={17} fill="url(#rpFruitGlow)" />
        <Circle r={8.5} fill="url(#rpFruit)" />
      </Svg>
      <Animated.View style={[styles.abs, styles.glint, glint]} />
    </At>
  );
}

function Dew({ t, x, y }: { t: SharedValue<number>; x: number; y: number }) {
  // Forms on the twig tip, slides a little, settles and glints.
  const body = useAnimatedStyle(() => {
    const form = seg(t.value, WOOD - 0.04, WOOD + 0.14);
    const slide = seg(t.value, WOOD + 0.14, GROWN);
    return { opacity: form > 0 ? 1 : 0, transform: [{ translateY: 7 * Easing.out(Easing.quad)(slide) }, { scale: interpolate(form, [0, 1], [0.15, 1]) }] };
  });
  const glint = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.04, 1);
    return { opacity: q > 0 && q < 1 ? Math.sin(q * Math.PI) : 0, transform: [{ translateY: 7 }, { scale: 0.6 + 0.8 * q }] };
  });
  return (
    <>
      <At x={x} y={y} style={body}>
        <Svg width={SIZE} height={SIZE} viewBox="-20 -20 40 40">
          <Circle r={11} fill="rgba(191,239,255,0.28)" />
          <Path d="M0 -9 C5 -3 7 0 7 3 A7 7 0 0 1 -7 3 C-7 0 -5 -3 0 -9 Z" fill="#CFF3FF" />
          <Circle cx={-2} cy={2} r={1.6} fill="#FFFFFF" />
        </Svg>
      </At>
      <At x={x - 3} y={y - 3} size={20} style={glint}>
        <Svg width={20} height={20} viewBox="-10 -10 20 20">
          <Path d="M0 -8 L1.4 -1.4 L8 0 L1.4 1.4 L0 8 L-1.4 1.4 L-8 0 L-1.4 -1.4 Z" fill="#FFFFFF" />
        </Svg>
      </At>
    </>
  );
}

function Firefly({ t, x, y }: { t: SharedValue<number>; x: number; y: number }) {
  // Comes down from the sky in an arc and rests on the twig tip, then breathes once.
  const style = useAnimatedStyle(() => {
    const q = seg(t.value, 0.05, GROWN - 0.06);
    const e = Easing.inOut(Easing.sin)(q);
    const dx = (1 - e) * 54 + Math.sin(e * Math.PI) * -18;
    const dy = -(1 - e) * 90;
    const settle = seg(t.value, GROWN - 0.06, 1);
    return { opacity: q > 0 ? 1 : 0, transform: [{ translateX: dx }, { translateY: dy }, { scale: 1 + 0.35 * Math.sin(settle * Math.PI) }] };
  });
  return (
    <At x={x} y={y} style={style}>
      <Svg width={SIZE} height={SIZE} viewBox="-20 -20 40 40">
        <Circle r={16} fill="rgba(255,231,168,0.25)" />
        <Circle r={8} fill="rgba(255,231,168,0.55)" />
        <Circle r={3.4} fill="#FFF3C4" />
      </Svg>
    </At>
  );
}

function Settle({ t, x, y, tint }: { t: SharedValue<number>; x: number; y: number; tint: string }) {
  const ring = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.02, 1);
    return { opacity: q > 0 && q < 1 ? 0.7 * (1 - q) : 0, transform: [{ scale: 0.5 + 1.1 * q }] };
  });
  const sparks = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.04, 1);
    return { opacity: q > 0 && q < 1 ? 1 - q : 0, transform: [{ scale: 0.4 + 0.9 * q }] };
  });
  return (
    <>
      <At x={x} y={y} style={ring}>
        <Svg width={SIZE} height={SIZE} viewBox="-20 -20 40 40">
          <Circle r={16} fill="none" stroke={lc(tint)} strokeWidth={2} />
        </Svg>
      </At>
      <At x={x} y={y} size={56} style={sparks}>
        <Svg width={56} height={56} viewBox="-28 -28 56 56">
          {SPARKS.map(([sx, sy]) => (
            <Path key={`${sx}:${sy}`} d={`M${sx} ${sy - 3.5} L${sx + 0.9} ${sy - 0.9} L${sx + 3.5} ${sy} L${sx + 0.9} ${sy + 0.9} L${sx} ${sy + 3.5} L${sx - 0.9} ${sy + 0.9} L${sx - 3.5} ${sy} L${sx - 0.9} ${sy - 0.9} Z`} fill="#FFF3C4" />
          ))}
        </Svg>
      </At>
    </>
  );
}

/** The doer's pill on the ring glows once and shows ✓ as the leaf settles. */
function PillPulse({ t, prayer }: { t: SharedValue<number>; prayer: Prayer }) {
  const [x, y] = CENTRES[prayer];
  const halo = useAnimatedStyle(() => {
    const q = seg(t.value, RUN - 0.02, 1);
    return { opacity: q > 0 && q < 1 ? 0.7 * Math.sin(q * Math.PI) : 0, transform: [{ scale: 0.9 + 0.25 * q }] };
  });
  const check = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.04, 1);
    return { opacity: q > 0 ? Math.min(1, q * 4) * (q > 0.85 ? (1 - q) / 0.15 : 1) : 0, transform: [{ scale: interpolate(q, [0, 0.4, 1], [0.4, 1.2, 1]) }] };
  });
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.abs, styles.halo, { left: x - 62, top: y - 34 }, halo]} />
      <Animated.View pointerEvents="none" style={[styles.abs, styles.check, { left: x + 34, top: y - 40 }, check]}>
        <View style={unflip}>
          <Svg width={22} height={22} viewBox="-11 -11 22 22">
            <Circle r={10} fill={lc(GOLD)} />
            <Path d="M-5 0 L-1.5 3.5 L5 -3.5" stroke={lc('#14201B')} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
      </Animated.View>
    </>
  );
}

function Piece({ step, ticks }: { step: RoutedStep; ticks: 'both' | 'settle' | 'none' }) {
  const t = useSharedValue(0);
  const pts = step.route.points;
  const end = pts[pts.length - 1];
  const prayer = (PRAYER_OF.exec(step.id)?.[1] ?? null) as Prayer | null;
  const tint = step.route.story ? ROSE : GOLD;
  const table = useMemo(() => {
    // Interpolation by distance travelled, so the spark keeps an even pace up the trunk and along the limb.
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = at[at.length - 1] || 1;
    return { at: at.map((d) => d / total), xs: pts.map((p) => p[0]), ys: pts.map((p) => p[1]) };
  }, [pts]);
  const twig = useMemo(() => twigOf(pts), [pts]);
  const fromSky = step.kind === 'firefly';

  useEffect(() => {
    t.value = withDelay(step.startMs, withTiming(1, { duration: step.durMs, easing: Easing.linear }));
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (ticks === 'both' && !fromSky) timers.push(setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), step.startMs));
    if (ticks !== 'none') timers.push(setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), step.startMs + step.durMs * GROWN));
    return () => timers.forEach(clearTimeout);
  }, [t, step, ticks, fromSky]);

  return (
    <>
      {fromSky ? null : (
        <Svg pointerEvents="none" width={DESIGN_WIDTH} height={TREE_HEIGHT} style={styles.fill}>
          {/* The lit trail: draws behind the spark and fades once it has passed. */}
          <DrawnLine t={t} pts={pts} a={0} b={RUN} fadeA={RUN} fadeB={RUN + 0.3} color={tint} width={2.2} glow />
          {/* The new twig draws out of the limb (bark, with the story's rose vein). */}
          <DrawnLine t={t} pts={twig} a={RUN - 0.04} b={WOOD} fadeA={0.92} fadeB={1} color={BARK} width={2.6} />
          {step.route.story ? <DrawnLine t={t} pts={twig} a={RUN - 0.02} b={WOOD + 0.02} fadeA={0.92} fadeB={1} color={ROSE} width={0.9} /> : null}
        </Svg>
      )}
      {fromSky ? null : (
        <>
          <Spark t={t} table={table} tint={tint} lag={0.06} r={6} />
          <Spark t={t} table={table} tint={tint} lag={0.03} r={8} />
          <Spark t={t} table={table} tint={tint} lag={0} r={12} />
        </>
      )}
      {step.kind === 'leaf' || step.kind === 'golden' ? (
        <>
          <Rays t={t} x={end[0]} y={end[1]} tint={GOLD} />
          <Leaf t={t} x={end[0]} y={end[1]} golden={step.kind === 'golden'} />
        </>
      ) : null}
      {step.kind === 'blossom' ? <Blossom t={t} x={end[0]} y={end[1]} /> : null}
      {step.kind === 'fruit' ? <Fruit t={t} x={end[0]} y={end[1]} /> : null}
      {step.kind === 'dew' ? <Dew t={t} x={end[0]} y={end[1]} /> : null}
      {step.kind === 'firefly' ? <Firefly t={t} x={end[0]} y={end[1]} /> : null}
      <Settle t={t} x={end[0]} y={end[1]} tint={tint} />
      {prayer ? <PillPulse t={t} prayer={prayer} /> : null}
    </>
  );
}

/**
 * The replay of new growth. `onDone` is held in a ref and the timer is set once per plan: a parent that re-renders
 * (the tree is rebuilt whenever the records refresh) can no longer postpone the end forever.
 */
export function ReplayLayer({ steps, haptics, onDone }: { steps: RoutedStep[]; haptics: boolean; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const end = Math.min(TOTAL_MS, Math.max(0, ...steps.map((s) => s.startMs + s.durMs))) + 250;
    const timer = setTimeout(() => done.current(), end);
    return () => clearTimeout(timer);
  }, [steps]);
  return (
    <>
      {steps.map((s, i) => (
        <Piece key={s.id} step={s} ticks={!haptics || i >= 3 ? 'none' : i === 0 ? 'both' : 'settle'} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0 },
  petal: { width: 12, height: 16, left: SIZE / 2 - 6, top: SIZE / 2 - 8 },
  heart: { width: 8, height: 8, left: SIZE / 2 - 4, top: SIZE / 2 - 4 },
  shimmer: { width: 6, height: 26, left: SIZE / 2 - 3, top: SIZE / 2 - 13, borderRadius: 3, backgroundColor: 'rgba(255,248,220,0.9)' },
  glint: { width: 4, height: 4, left: SIZE / 2 - 5, top: SIZE / 2 - 6, borderRadius: 2, backgroundColor: '#FFFFFF' },
  halo: { width: 124, height: 68, borderRadius: 34, borderWidth: 2, borderColor: 'rgba(240,207,133,0.9)', backgroundColor: 'rgba(240,207,133,0.12)' },
  check: { width: 22, height: 22 },
});
