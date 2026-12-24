/**
 * Every number of the living tree's growth and motion, in one place, and the pure timing functions that use them.
 * The design page and the app both read these, so what was approved is what moves. Worklet-safe: no imports.
 */

/** Young tree: a sapling is short and slim, and reaches its full height at `FULL_AT` deeds. */
export const YOUNG = { FULL_AT: 40, POWER: 0.7, MIN: 0.5, GIRTH: 0.5, REACH: 1, LEAF: 0.62, STORY: 0.7, ISHA: 0.3 };
/** `REACH`: how much of the way to straight up a newborn branch turns; a grown one points at its
 * prayer's name. `LEAF`: how big today's leaf is on it.
 * `STORY`: how long a story branch is on a newborn tree, so it never outgrows the tree. `ISHA`: while the
 * tree is small its zoomed Isha limb would end behind the Isha name, so it is held higher until the tree is full. */
/** The trunk's base in tree space: nothing below it moves with the sapling's height. */
export const BASE_Y = 376;

export const ROOT_SHARE = { START: 0.17, DEEDS: 0.5, QURAN: 0.33, FULL: 240, JUZ: 6, PART: 2, POWER: 0.6 };
export const ROOT_MAX = { STORY: 60, HAIR: 120 };
export const JUZ_WIDTH = { LIT: 2.2, PER_KHATMA: 0.4, MAX: 3.4 };

export const WIND = { AWAKE: 1.1, ASLEEP: 0.5, STORY: 1.3, TREE: 0.25, PERIOD: 6, PERIOD2: 3.7 };
export const FLUTTER = { MAX: 300, DEG: 5, FROM: 2.3, TO: 3.5 };
export const SAP = { DOTS: 6, SECONDS: 7, RADIUS: 8 };
export const GLOW = { LOW: 0.1, HIGH: 0.4, SECONDS: 5 };
export const AIR = { MOTES: 10, PETALS: 4 };
export const BREATHE = { LOW: 0.6, HIGH: 1, SECONDS: 2.4 };

export const ACT = { MS: 3000, GAP: 200, MAX: 3, TAP_FADE: 250, OPEN_FADE: 900, AZKAR_CAPTION: 1500 };
/** The beats of an act, as shares of its length. */
export const BEAT = { INTRO: 0.12, TRAVEL: 0.5, GROW: 0.85 };

const TAU = Math.PI * 2;

export function clamp01(x: number) {
  'worklet';
  return Math.max(0, Math.min(1, x));
}
export function ease(p: number) {
  'worklet';
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, p)));
}
/** How far `p` is between `a` and `b`, eased, 0–1. */
export function seg(p: number, a: number, b: number) {
  'worklet';
  return ease((p - a) / (b - a));
}
/** Rises over `a`–`b`, then falls over `c`–`d`. */
export function bump(p: number, a: number, b: number, c: number, d: number) {
  'worklet';
  return seg(p, a, b) * (1 - seg(p, c, d));
}
/** Grows past its size a little, then rests at exactly 1. */
export function spring(p: number) {
  'worklet';
  const x = Math.max(0, Math.min(1, p));
  return x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 7);
}

/** How grown-up the trunk is, 0–1. */
export function maturity(total: number) {
  'worklet';
  return Math.pow(clamp01(total / YOUNG.FULL_AT), YOUNG.POWER);
}

/** A branch's lean, in degrees, at `t` seconds: a slow wave that crosses the crown. */
export function windAngle(t: number, tipX: number, amount: number) {
  'worklet';
  const ph = tipX * 0.02;
  return amount * (0.6 * Math.sin((TAU * t) / WIND.PERIOD + ph) + 0.4 * Math.sin((TAU * t) / WIND.PERIOD2 + 1.7 * ph));
}
/** The whole tree's shear about the ground point, in degrees. */
export function treeShear(t: number) {
  'worklet';
  return WIND.TREE * Math.sin((TAU * t) / WIND.PERIOD);
}
/** One front leaf's flutter, in degrees. `seed` is 0–1. */
export function flutter(t: number, seed: number) {
  'worklet';
  const period = FLUTTER.FROM + (FLUTTER.TO - FLUTTER.FROM) * seed;
  return FLUTTER.DEG * Math.sin((TAU * t) / period + seed * 40);
}
export function crownGlow(t: number) {
  'worklet';
  return GLOW.LOW + (GLOW.HIGH - GLOW.LOW) * (0.5 - 0.5 * Math.cos((Math.PI * t) / GLOW.SECONDS));
}
export function breathe(t: number) {
  'worklet';
  return BREATHE.LOW + (BREATHE.HIGH - BREATHE.LOW) * (0.5 - 0.5 * Math.cos((TAU * t) / BREATHE.SECONDS));
}

/** Total length of a polyline. */
export function lengthOf(pts: [number, number][]) {
  'worklet';
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return n;
}
/** The piece of a polyline between two shares (0–1) of its length. */
export function slice(pts: [number, number][], from: number, to: number): [number, number][] {
  'worklet';
  const total = lengthOf(pts);
  const a = clamp01(from) * total;
  const b = clamp01(to) * total;
  if (b <= a || pts.length < 2) return [];
  const out: [number, number][] = [];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const d = Math.hypot(x1 - x0, y1 - y0);
    const e = s + d;
    if (d > 0 && e >= a && s <= b) {
      const k0 = Math.max(0, (a - s) / d);
      const k1 = Math.min(1, (b - s) / d);
      if (!out.length) out.push([x0 + (x1 - x0) * k0, y0 + (y1 - y0) * k0]);
      out.push([x0 + (x1 - x0) * k1, y0 + (y1 - y0) * k1]);
    }
    s = e;
  }
  return out;
}
/** The point at a share (0–1) of a polyline. */
export function along(pts: [number, number][], p: number): [number, number] {
  'worklet';
  let left = clamp01(p) * lengthOf(pts);
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (left <= d && d > 0) return [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * left) / d, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * left) / d];
    left -= d;
  }
  return pts[pts.length - 1];
}
/** Sap dot `i` at `t` seconds: how far along its way it is (0–1), and how bright. */
export function sapPoint(t: number, i: number) {
  'worklet';
  const p = (t / SAP.SECONDS + i / SAP.DOTS) % 1;
  return { p, alpha: Math.min(1, p * 8, (1 - p) * 8) };
}
/** An act's progress, 0–1, `ms` after it began. */
export function actProgress(ms: number) {
  'worklet';
  return clamp01(ms / ACT.MS);
}
