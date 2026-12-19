/**
 * The new growth, one piece after another (design §٤٩, D167). Every piece has the same beats, about 3.5 s:
 *   1. spark (0–38 %): a spark leaves the trunk's foot, climbs straight to the doer's limb and runs on the painted wood
 *      (the limb's curve, then the real side branches) to where the new thing is painted, a lit trail fading behind it;
 *   2. wood (38–58 %): wood that is really new draws out (the spark rides it) and stays; the last stretch of wood glows;
 *   3. grow (58–86 %): the thing grows in its painted look — the same shape, size, angle and colour as in the picture;
 *   4. settle (86–100 %): a soft ring and sparkles; a prayer's name on the ring glows.
 * Then the new picture fades in (LivingTree) while this layer fades out (`leaving`): nothing jumps.
 * UI thread only (Reanimated): one shared clock per piece, nothing re-rendered while it plays. JavaScript and
 * react-native-svg only, so it is the same on Android and iOS. Never rendered when motion is reduced.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, FeGaussianBlur, Filter, Path, Polyline, RadialGradient, Stop } from 'react-native-svg';

import type { Prayer } from '@/features/prayer/types';
import type { Route } from '@/features/rewards/route';
import { replayEnd, type Step } from '@/features/rewards/replay';
import { DESIGN_WIDTH, TREE_HEIGHT } from '@/features/rewards/paint';
import { arcPath, ellipsePath, leafPath, petalsPath, veinPath } from '@/features/rewards/shapes';
import { CENTRES } from '@/ui/components/PrayerRing';
import { lamp, lc } from '@/ui/theme';

/** `k`: picture pixels per tree unit (the painted look is in tree units). */
export type RoutedStep = Step & { route: Route; k: number };

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const GOLD = '#F0CF85';
const ROSE = '#F4B6A8';
const SPARKS: [number, number][] = [
  [-14, -12],
  [15, -9],
  [-11, 13],
  [13, 11],
];
const PRAYER_OF = /^leaf:[^:]+:(fajr|dhuhr|asr|maghrib|isha)$/;
/** A dew drop as painted, about its spot. */
const DROP = 'M0 -5 C3.4 -1 3.8 2 0 3.6 C-3.8 2 -3.4 -1 0 -5 Z';

/** Beats of a piece, as fractions of its duration (design §٤٩). */
const RUN = 0.38;
const WOOD = 0.58;
const GROWN = 0.86;

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};
/** 0..1 progress of `t` through [a, b]. */
const seg = (t: number, a: number, b: number) => {
  'worklet';
  return clamp01((t - a) / (b - a));
};
/** Gentle in and out. */
const ease = (q: number) => {
  'worklet';
  return 0.5 - 0.5 * Math.cos(Math.PI * q);
};

type Pt = [number, number];
const lengthOf = (pts: Pt[]) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const pointsOf = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/**
 * How far along the route (0–1, by distance) the spark is at `t`: over old wood during the spark beat; when new wood
 * grows, it reaches the new wood's start then and rides the new wood as it grows.
 */
function travel(t: number, oldShare: number) {
  'worklet';
  if (oldShare >= 0.999) return ease(seg(t, 0, RUN));
  return t <= RUN ? ease(seg(t, 0, RUN)) * oldShare : oldShare + ease(seg(t, RUN, WOOD)) * (1 - oldShare);
}

/** The lit trail: drawn up to the spark, then fading. */
function Trail({ t, pts, oldShare, end, tint }: { t: SharedValue<number>; pts: Pt[]; oldShare: number; end: number; tint: string }) {
  const len = Math.max(1, lengthOf(pts));
  const points = pointsOf(pts);
  const props = useAnimatedProps(() => {
    const d = travel(t.value, oldShare);
    return { strokeDashoffset: len * (1 - d), strokeOpacity: t.value > 0 ? 1 - seg(t.value, end, end + 0.26) : 0 };
  });
  return (
    <>
      <AnimatedPolyline
        points={points}
        fill="none"
        stroke={lamp(tint)}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={[len, len]}
        opacity={0.22}
        animatedProps={props}
      />
      <AnimatedPolyline
        points={points}
        fill="none"
        stroke={lamp(tint)}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={[len, len]}
        opacity={0.9}
        animatedProps={props}
      />
    </>
  );
}

/** A line that draws itself over [a, b]; `fade` ends it over [fade[0], fade[1]] (none: it stays). */
function Drawn({
  t,
  pts,
  a,
  b,
  color,
  width,
  opacity = 1,
  fade,
}: {
  t: SharedValue<number>;
  pts: Pt[];
  a: number;
  b: number;
  color: string;
  width: number;
  opacity?: number;
  fade?: [number, number];
}) {
  const len = Math.max(1, lengthOf(pts));
  const props = useAnimatedProps(() => {
    const q = ease(seg(t.value, a, b));
    const f = fade ? 1 - seg(t.value, fade[0], fade[1]) : 1;
    return { strokeDashoffset: len * (1 - q), strokeOpacity: q > 0 ? f : 0 };
  });
  return (
    <AnimatedPolyline
      points={pointsOf(pts)}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[len, len]}
      opacity={opacity}
      animatedProps={props}
    />
  );
}

/** The spark and two smaller lights trailing it along the route. */
function Spark({
  t,
  table,
  oldShare,
  end,
  tint,
  lag,
  r,
}: {
  t: SharedValue<number>;
  table: { at: number[]; xs: number[]; ys: number[] };
  oldShare: number;
  end: number;
  tint: string;
  lag: number;
  r: number;
}) {
  const style = useAnimatedStyle(() => {
    const tt = t.value - lag;
    const d = travel(clamp01(tt), oldShare);
    const on = tt > 0 && tt < end + 0.04;
    return {
      opacity: on ? (1 - seg(tt, end - 0.02, end + 0.04)) * (lag ? 0.55 : 1) : 0,
      transform: [{ translateX: interpolate(d, table.at, table.xs) - r }, { translateY: interpolate(d, table.at, table.ys) - r }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, styles.origin, { width: r * 2, height: r * 2 }, style]}>
      <Svg width={r * 2} height={r * 2} viewBox="-10 -10 20 20">
        <Circle r={10} fill={lamp(tint)} opacity={0.35} />
        <Circle r={4} fill={lamp('rgba(255,246,216,0.95)')} />
      </Svg>
    </Animated.View>
  );
}

/**
 * A box centred on the painted spot, drawing in tree units (the painted look) at `k` pixels per unit. `units`: half
 * the box in tree units. Transforms of `style` turn and scale it about that spot.
 */
function At({
  x,
  y,
  k,
  units,
  style,
  children,
}: {
  x: number;
  y: number;
  k: number;
  units: number;
  style: ReturnType<typeof useAnimatedStyle>;
  children: React.ReactNode;
}) {
  const px = units * k;
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { left: x - px, top: y - px, width: px * 2, height: px * 2 }, style]}>
      <Svg width={px * 2} height={px * 2} viewBox={`${-units} ${-units} ${units * 2} ${units * 2}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

type ItemProps = { t: SharedValue<number>; step: RoutedStep; id: string };

/** A leaf unfurls from its base at its painted angle, size and green (today's leaf glows; a made-up one gets its gold vein). */
function Leaf({ t, step, id }: ItemProps) {
  const look = step.look!;
  const [x, y] = step.route.end;
  const veinLen = look.size * 1.6;
  const body = useAnimatedStyle(() => {
    const q = seg(t.value, WOOD - 0.04, GROWN);
    const sc = interpolate(q, [0, 0.65, 0.85, 1], [0.08, 1.1, 0.96, 1]);
    return { opacity: q > 0 ? 1 : 0, transform: [{ rotate: `${-30 * (1 - ease(q))}deg` }, { scale: sc }] };
  });
  const vein = useAnimatedProps(() => ({ strokeDashoffset: veinLen * (1 - seg(t.value, GROWN - 0.1, GROWN + 0.08)) }));
  return (
    <At x={x} y={y} k={step.k} units={look.glow ? look.size + 24 : look.size * 1.3} style={body}>
      {look.glow ? (
        <>
          {/* The painted glow: the leaf itself, blurred (Skia blur 7 in tree units). */}
          <Defs>
            <Filter id={`${id}g`} x="-150%" y="-150%" width="400%" height="400%">
              <FeGaussianBlur stdDeviation={7} />
            </Filter>
          </Defs>
          <Path d={leafPath(0, 0, look.size, look.ang)} fill="rgba(170,255,200,0.9)" filter={`url(#${id}g)`} />
        </>
      ) : null}
      <Path d={leafPath(0, 0, look.size, look.ang)} fill={look.color ?? '#8FD3AE'} />
      {look.line ? (
        <Path d={veinPath(0, 0, look.size, look.ang)} fill="none" stroke={look.line.color} strokeWidth={look.line.width} strokeLinecap="round" />
      ) : null}
      {look.vein ? (
        <AnimatedPath
          d={veinPath(0, 0, look.size, look.ang)}
          fill="none"
          stroke="#E2BD6B"
          strokeWidth={look.glow ? 1.8 : 1.1}
          strokeLinecap="round"
          strokeDasharray={[veinLen, veinLen]}
          animatedProps={vein}
        />
      ) : null}
    </At>
  );
}

/** A bud appears, then the painted blossom opens out of it (its petals, colours and size), and its golden heart. */
function Blossom({ t, step, id }: ItemProps) {
  const s = step.look!.size;
  const [x, y] = step.route.end;
  const bud = useAnimatedStyle(() => {
    const b = seg(t.value, WOOD - 0.04, WOOD + 0.08);
    return { opacity: b > 0 ? 1 - seg(t.value, WOOD + 0.1, WOOD + 0.18) : 0, transform: [{ scale: 0.2 + 0.8 * b }] };
  });
  const open = useAnimatedStyle(() => {
    const o = seg(t.value, WOOD + 0.08, GROWN);
    return { opacity: o > 0 ? 1 : 0, transform: [{ rotate: `${-40 * (1 - ease(o))}deg` }, { scale: interpolate(o, [0, 0.7, 1], [0.1, 1.15, 1]) }] };
  });
  const heart = useAnimatedStyle(() => ({ opacity: seg(t.value, GROWN - 0.1, GROWN) }));
  return (
    <>
      <At x={x} y={y} k={step.k} units={14 * s} style={bud}>
        <Ellipse cx={0} cy={-1} rx={3.2} ry={5.2} fill="#E9A9B8" />
      </At>
      <At x={x} y={y} k={step.k} units={14 * s} style={open}>
        <Defs>
          <RadialGradient id={`${id}h`} cx="0" cy="0" r={12 * s} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFD9C9" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#FFD9C9" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}p`} cx="0" cy="0" r={11 * s} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFE9DF" />
            <Stop offset="1" stopColor="#E9A48F" />
          </RadialGradient>
          <Filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%">
            <FeGaussianBlur stdDeviation={5} />
          </Filter>
        </Defs>
        <Circle r={12 * s} fill={`url(#${id}h)`} />
        {/* As painted: the petals' soft glow, then the petals. */}
        <Path d={petalsPath(0, 0, s)} fill="rgba(247,190,170,0.8)" filter={`url(#${id}b)`} />
        <Path d={petalsPath(0, 0, s)} fill={`url(#${id}p)`} />
      </At>
      <At x={x} y={y} k={step.k} units={14 * s} style={heart}>
        <Circle r={2.4 * s} fill="#F2C66B" />
      </At>
    </>
  );
}

/** The fruit at `tv` (0–1): it swells, sways once and rests; `green`: the young fruit over it, fading as it warms. */
function fruitGrowth(tv: number, green: boolean) {
  'worklet';
  const q = seg(tv, WOOD - 0.04, GROWN);
  const sway = Math.sin(seg(tv, GROWN - 0.05, 1) * Math.PI * 2) * 6 * (1 - seg(tv, GROWN, 1));
  const shown = q > 0 ? (green ? 1 - seg(tv, WOOD + 0.08, GROWN - 0.04) : 1) : 0;
  return { opacity: shown, transform: [{ rotate: `${sway}deg` }, { scale: interpolate(q, [0, 0.7, 0.88, 1], [0.12, 1.14, 0.97, 1]) }] };
}

/** A small green fruit swells and warms to its painted amber, on its painted stem, sways once and rests. */
function Fruit({ t, step, id }: ItemProps) {
  const look = step.look!;
  const z = look.size;
  const [x, y] = step.route.end;
  const hang = look.hang ? [look.hang[0] - look.x, look.hang[1] - look.y] : null;
  const units = Math.max(z + 16, hang ? Math.hypot(hang[0], hang[1]) + 4 : 0);
  // The ripe fruit, and over it the young green one fading as it warms (one style each: two animated styles on one
  // view would fight over its opacity).
  // `t.value` is read in each style itself: a style updates only with the shared values it reads directly.
  const body = useAnimatedStyle(() => fruitGrowth(t.value, false));
  const young = useAnimatedStyle(() => fruitGrowth(t.value, true));
  const stem = useAnimatedStyle(() => ({ opacity: seg(t.value, WOOD - 0.04, WOOD + 0.06) }));
  return (
    <>
      <At x={x} y={y} k={step.k} units={units} style={stem}>
        {hang ? (
          <Path
            d={`M${hang[0]} ${hang[1]} Q${hang[0] + 3} ${(hang[1] - z) / 2} 0 ${-z}`}
            stroke="#7A5C38"
            strokeWidth={1.4}
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <Path d={`M0 ${-z} Q2 ${-z - 5} 6 ${-z - 6}`} stroke="#6FBF8E" strokeWidth={1.6} strokeLinecap="round" fill="none" />
        )}
      </At>
      <At x={x} y={y} k={step.k} units={units} style={body}>
        <Defs>
          <RadialGradient id={`${id}f`} cx={-z * 0.3} cy={-z * 0.3} r={z * 1.2} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFF0C2" />
            <Stop offset="0.5" stopColor="#F2B65A" />
            <Stop offset="1" stopColor="#B9702C" />
          </RadialGradient>
          <Filter id={`${id}b`} x="-150%" y="-150%" width="400%" height="400%">
            <FeGaussianBlur stdDeviation={5} />
          </Filter>
        </Defs>
        {/* As painted: a soft glow, the ripe body, its highlight and a faint rim. */}
        <Circle r={z} fill="rgba(255,190,90,0.55)" filter={`url(#${id}b)`} />
        <Circle r={z} fill={`url(#${id}f)`} />
        <Path d={ellipsePath(-z * 0.35, -z * 0.4, z * 0.28, z * 0.18, -0.6)} fill="rgba(255,252,235,0.75)" />
        <Path d={arcPath(0, 0, z * 0.92, 0.3)} fill="none" stroke="rgba(255,240,200,0.35)" strokeWidth={0.8} strokeLinecap="round" />
      </At>
      <At x={x} y={y} k={step.k} units={units} style={young}>
        <Circle r={z} fill="#7CC48F" />
      </At>
    </>
  );
}

/** A drop forms on the twig tip and comes down into its painted place, then glints. */
function Dew({ t, step, id }: ItemProps) {
  const [x, y] = step.route.end;
  const k = step.k;
  const body = useAnimatedStyle(() => {
    const f = seg(t.value, WOOD - 0.04, WOOD + 0.16);
    const down = ease(seg(t.value, WOOD + 0.16, GROWN));
    return { opacity: f > 0 ? 1 : 0, transform: [{ translateY: -6 * k * (1 - down) }, { scale: 0.15 + 0.85 * f }] };
  });
  const glint = useAnimatedStyle(() => ({ opacity: Math.sin(seg(t.value, GROWN - 0.04, 1) * Math.PI) }));
  return (
    <>
      <At x={x} y={y} k={k} units={14} style={body}>
        <Defs>
          <RadialGradient id={`${id}d`} cx={-1} cy={-1} r={5} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.5" stopColor="#BFEFFF" />
            <Stop offset="1" stopColor="#6FC3D6" stopOpacity={0.75} />
          </RadialGradient>
          <Filter id={`${id}b`} x="-150%" y="-150%" width="400%" height="400%">
            <FeGaussianBlur stdDeviation={3} />
          </Filter>
        </Defs>
        {/* As painted: the drop's soft glow, the drop, its light. */}
        <Path d={DROP} fill="rgba(191,239,255,0.8)" filter={`url(#${id}b)`} />
        <Path d={DROP} fill={`url(#${id}d)`} />
        <Circle cx={-1} cy={0} r={0.9} fill="#FFFFFF" />
      </At>
      <At x={x} y={y} k={k} units={8} style={glint}>
        <Path d="M0 -4 L0.7 -0.7 L4 0 L0.7 0.7 L0 4 L-0.7 0.7 L-4 0 L-0.7 -0.7 Z" fill="#FFFFFF" />
      </At>
    </>
  );
}

/** A light comes down from the sky in a gentle arc, rests on its painted twig tip and breathes once. */
function Firefly({ t, step, id }: ItemProps) {
  const [x, y] = step.route.end;
  const k = step.k;
  const style = useAnimatedStyle(() => {
    const q = ease(seg(t.value, 0.05, GROWN - 0.06));
    const settle = seg(t.value, GROWN - 0.06, 1);
    return {
      opacity: t.value > 0.05 ? 1 : 0,
      transform: [
        { translateX: ((1 - q) * 54 - Math.sin(q * Math.PI) * 18) * k },
        { translateY: -(1 - q) * 95 * k },
        { scale: 1 + 0.35 * Math.sin(settle * Math.PI) },
      ],
    };
  });
  return (
    <At x={x} y={y} k={k} units={20} style={style}>
      <Defs>
        <RadialGradient id={`${id}y`} cx="0" cy="0" r={10} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={lamp('rgba(255,231,168,0.99)')} stopOpacity={0.8} />
          <Stop offset="0.5" stopColor={lamp('rgba(255,231,168,0.99)')} stopOpacity={0.25} />
          <Stop offset="1" stopColor={lamp('rgba(255,231,168,0.99)')} stopOpacity={0} />
        </RadialGradient>
        <Filter id={`${id}b`} x="-300%" y="-300%" width="700%" height="700%">
          <FeGaussianBlur stdDeviation={5} />
        </Filter>
      </Defs>
      <Circle r={10} fill={`url(#${id}y)`} />
      {/* As painted: the light's core with its soft glow. */}
      <Circle r={2.6} fill={lamp('rgba(255,231,168,0.99)')} filter={`url(#${id}b)`} />
      <Circle r={2.6} fill={lamp('rgba(255,248,220,0.99)')} />
    </At>
  );
}

/** It settles: a soft ring widens and four small sparkles fade. */
function Settle({ t, x, y, tint }: { t: SharedValue<number>; x: number; y: number; tint: string }) {
  const ring = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.02, 1);
    return { opacity: q > 0 && q < 1 ? 0.7 * (1 - q) : 0, transform: [{ scale: 0.4 + 1.1 * q }] };
  });
  const sparks = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.04, 1);
    return { opacity: q > 0 && q < 1 ? 1 - q : 0 };
  });
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.abs, { left: x - 20, top: y - 20, width: 40, height: 40 }, ring]}>
        <Svg width={40} height={40} viewBox="-20 -20 40 40">
          <Circle r={16} fill="none" stroke={tint} strokeWidth={1.6} />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.abs, { left: x - 26, top: y - 26, width: 52, height: 52 }, sparks]}>
        <Svg width={52} height={52} viewBox="-26 -26 52 52">
          {SPARKS.map(([sx, sy]) => (
            <Path
              key={`${sx}:${sy}`}
              d={`M${sx} ${sy - 3.2} L${sx + 0.8} ${sy - 0.8} L${sx + 3.2} ${sy} L${sx + 0.8} ${sy + 0.8} L${sx} ${sy + 3.2} L${sx - 0.8} ${sy + 0.8} L${sx - 3.2} ${sy} L${sx - 0.8} ${sy - 0.8} Z`}
              fill="#FFF3C4"
            />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
}

/** The doer's name on the ring glows once as its leaf settles. */
function PillPulse({ t, prayer }: { t: SharedValue<number>; prayer: Prayer }) {
  const [x, y] = CENTRES[prayer];
  const halo = useAnimatedStyle(() => {
    const q = seg(t.value, GROWN - 0.06, 1);
    return { opacity: q > 0 ? Math.sin(q * Math.PI) : 0 };
  });
  return <Animated.View pointerEvents="none" style={[styles.abs, styles.halo, { left: x - 62, top: y - 34, borderColor: lc(GOLD) }, halo]} />;
}

function Piece({ step, index, ticks }: { step: RoutedStep; index: number; ticks: 'both' | 'settle' | 'none' }) {
  const t = useSharedValue(0);
  const { points: pts, split, fresh, end, story } = step.route;
  const prayer = (PRAYER_OF.exec(step.id)?.[1] ?? null) as Prayer | null;
  const tint = lc(story ? ROSE : GOLD);
  const id = `rp${index}`;
  const fromSky = step.kind === 'firefly';
  const { table, oldShare } = useMemo(() => {
    // By distance travelled, so the spark keeps an even pace up the trunk and along the wood.
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = at[at.length - 1] || 1;
    return { table: { at: at.map((d) => d / total), xs: pts.map((p) => p[0]), ys: pts.map((p) => p[1]) }, oldShare: fresh.length ? at[split] / total : 1 };
  }, [pts, split, fresh.length]);
  // The spark's journey ends when it reaches the place: after the spark beat, or after riding new wood.
  const arrive = oldShare < 0.999 ? WOOD : RUN;
  const lastWood = pts.slice(Math.max(0, pts.length - 4));

  useEffect(() => {
    t.value = withDelay(step.startMs, withTiming(1, { duration: step.durMs, easing: Easing.linear }));
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (ticks === 'both' && !fromSky) timers.push(setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), step.startMs));
    if (ticks !== 'none') timers.push(setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), step.startMs + step.durMs * GROWN));
    return () => timers.forEach(clearTimeout);
  }, [t, step, ticks, fromSky]);

  const item = step.look ? { t, step, id } : null;
  return (
    <>
      {fromSky ? null : (
        <Svg pointerEvents="none" width={DESIGN_WIDTH} height={TREE_HEIGHT} style={styles.fill}>
          {/* New wood draws out as the spark reaches it, and stays (the new picture has it too). */}
          {fresh.map((w, i) => (
            <Drawn
              key={i}
              t={t}
              pts={w}
              a={RUN}
              b={i === 0 && w.length > 2 ? WOOD : WOOD + 0.06}
              color="#7A5E3E"
              width={i === 0 && w.length > 2 ? Math.max(3, 2.4 * step.k) : Math.max(1.4, 1.1 * step.k)}
            />
          ))}
          <Trail t={t} pts={pts} oldShare={oldShare} end={arrive} tint={tint} />
          {/* The last stretch of real wood glows as the spark arrives (no made-up twig). */}
          <Drawn t={t} pts={lastWood} a={arrive - 0.06} b={arrive + 0.1} color={tint} width={5} opacity={0.45} fade={[WOOD, GROWN]} />
        </Svg>
      )}
      {fromSky ? null : (
        <>
          <Spark t={t} table={table} oldShare={oldShare} end={arrive} tint={tint} lag={0.05} r={6} />
          <Spark t={t} table={table} oldShare={oldShare} end={arrive} tint={tint} lag={0.025} r={8} />
          <Spark t={t} table={table} oldShare={oldShare} end={arrive} tint={tint} lag={0} r={11} />
        </>
      )}
      {item && (step.kind === 'leaf' || step.kind === 'golden') ? <Leaf {...item} /> : null}
      {item && step.kind === 'blossom' ? <Blossom {...item} /> : null}
      {item && step.kind === 'fruit' ? <Fruit {...item} /> : null}
      {item && step.kind === 'dew' ? <Dew {...item} /> : null}
      {item && step.kind === 'firefly' ? <Firefly {...item} /> : null}
      <Settle t={t} x={end[0]} y={end[1]} tint={tint} />
      {prayer ? <PillPulse t={t} prayer={prayer} /> : null}
    </>
  );
}

/** The motion starts to fade this long after the new picture has taken the old one's place under it (a frame or two). */
export const LEAVE_DELAY_MS = 60;

/**
 * The replay of new growth. `onDone` is held in a ref and the timer is set once per plan: a parent that re-renders
 * (the tree is rebuilt whenever the records refresh) can no longer postpone the end. `leaving`: the new picture is now
 * underneath (it paints what the motion shows, in the same place and look), so the motion fades out over that many ms.
 */
export function ReplayLayer({ steps, haptics, leaving, onDone }: { steps: RoutedStep[]; haptics: boolean; leaving: number; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), replayEnd(steps) + 60);
    return () => clearTimeout(timer);
  }, [steps]);
  const fade = useSharedValue(1);
  useEffect(() => {
    if (leaving > 0) fade.value = withDelay(LEAVE_DELAY_MS, withTiming(0, { duration: leaving, easing: Easing.inOut(Easing.quad) }));
  }, [leaving, fade]);
  const style = useAnimatedStyle(() => ({ opacity: fade.value }));
  return (
    <Animated.View pointerEvents="none" style={[styles.layer, style]}>
      {steps.map((s, i) => (
        <Piece key={s.id} step={s} index={i} ticks={!haptics ? 'none' : i === 0 ? 'both' : 'settle'} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  /** Moved only by its transform: without an inset an absolute view sits at its static place, below the picture. */
  origin: { left: 0, top: 0 },
  fill: { position: 'absolute', left: 0, top: 0 },
  layer: { position: 'absolute', left: 0, top: 0, width: DESIGN_WIDTH, height: TREE_HEIGHT },
  halo: { width: 124, height: 68, borderRadius: 34, borderWidth: 2, backgroundColor: 'rgba(240,207,133,0.12)' },
});
