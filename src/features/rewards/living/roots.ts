/**
 * The living roots: what the user takes in. Prayers lengthen them, every juz of the Quran lights one of 30 pieces, every
 * story part grows a rootlet, and every day of reading a tuft of fine hair roots. Screen coordinates of the 390 × 790
 * picture, scaled by the renderer about the ground point like the tree. Pure; nothing depends on call order.
 */
import type { TreeInput } from '../history';
import { randomFor } from '../rng';
import { bark } from './art';
import { circlePath, ellipsePath, samples, type Curve, type Shape } from '../shapes';
import { FOOT_WOOD, trunkAt, type Pt } from './space';
import { clamp01, JUZ_WIDTH, lengthOf, ROOT_MAX, ROOT_SHARE, slice } from './motion';

export type RootsModel = {
  still: Shape[];
  /** The upper ends of the roots, over the trunk's foot. Tree space. */
  front: Shape[];
  /** The two main roots as drawn, trunk to tip: right, then left. */
  mains: Pt[][];
  juz: { n: number; pts: Pt[]; lit: boolean }[];
  juzWidth: number;
  story: { id: string; pts: Pt[] }[];
  hairs: { id: string; pts: Pt[][] }[];
  share: number;
};

/** It leaves the trunk level, dives, flattens, then goes down beside the cards. */
const LEFT: Curve[] = [
  [[195, 522], [160, 524], [130, 546]],
  [[130, 546], [98, 570], [48, 586]],
  [[48, 586], [6, 600], [11, 652]],
  [[11, 652], [5, 702], [24, 738]],
  [[24, 738], [50, 756], [104, 750]],
];
const RIGHT: Curve[] = [
  [[195, 522], [234, 523], [256, 541]],
  [[256, 541], [286, 566], [338, 584]],
  [[338, 584], [384, 602], [379, 654]],
  [[379, 654], [385, 702], [366, 738]],
  [[366, 738], [340, 756], [286, 750]],
];
const pathOf = (side: Curve[]): Pt[] => side.flatMap((c, i) => samples(c).slice(i ? 1 : 0)).map((p): Pt => [p.x, p.y]);
const FULL: Pt[][] = [pathOf(RIGHT), pathOf(LEFT)];
const LENGTH = lengthOf(FULL[0]);

const f = (n: number) => n.toFixed(1);
const poly = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join(' ');
/** Where the day's goal is read: the fine things are half as strong there. */
const read = ([x, y]: Pt) => y < 590 && x > 60 && x < 330;

/** A main root's thickness `s` px from the trunk when it is `len` long: `foot` where it leaves the trunk, then a long taper. */
export function rootWidth(s: number, len: number, girth: number, foot = 26 * girth) {
  const far = 15 * girth;
  const body = s < 60 ? foot - (foot - far) * Math.sin(((s / 60) * Math.PI) / 2) : (15 - 11 * Math.pow(clamp01((s - 60) / (LENGTH - 60)), 0.75)) * girth;
  return Math.max(0.8, body * Math.pow(clamp01((len - s) / Math.max(50, len * 0.55)), 0.6));
}

/** `juz_7`, or `juz_7_k2` in a second khatma → 7; anything else → null. */
export function juzOf(id: string): number | null {
  const n = Number(/^juz_(\d+)(_k\d+)?$/.exec(id)?.[1] ?? 0);
  return n >= 1 && n <= 30 ? n : null;
}

/** What the user has read, as the roots need it. */
export function readingOf(input: Pick<TreeInput, 'fruits' | 'petals' | 'blossoms'>) {
  const juz = new Set<number>();
  for (const fr of input.fruits) {
    const n = juzOf(fr.id);
    if (n !== null) juz.add(n);
  }
  return { juz, khatmas: input.fruits.filter((x) => x.id.startsWith('khatma_')).length, parts: input.blossoms.length, days: input.petals.length };
}

/** How much of the full root has grown, 0–1. */
export function rootShare(g: number, juz: number, days: number, parts: number) {
  const q = Math.pow(clamp01((juz * ROOT_SHARE.JUZ + days + parts * ROOT_SHARE.PART) / ROOT_SHARE.FULL), ROOT_SHARE.POWER);
  return Math.min(1, ROOT_SHARE.START + ROOT_SHARE.DEEDS * g + ROOT_SHARE.QURAN * q);
}

const normalAt = (pts: Pt[], i: number): Pt => {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
};

/** A root that wanders a little: `len` px from `from`, towards `ang`. */
function wander(r: () => number, from: Pt, ang: number, len: number, steps = 9): Pt[] {
  const pts: Pt[] = [from];
  let a = ang;
  for (let i = 0; i < steps; i++) {
    a += (r() - 0.5) * 0.5;
    const [x, y] = pts[pts.length - 1];
    pts.push([x + (Math.cos(a) * len) / steps, y + (Math.sin(a) * len) / steps]);
  }
  return pts;
}

/**
 * Where the `i`-th rootlet or tuft starts: a fixed place on the full root, inside the `least` that is sure to have grown
 * when it appeared (and clear of the goal's text), so it never moves as the root gets longer.
 */
function seat(i: number, shift: number, least: number): { p: Pt; dir: number } {
  const full = FULL[i % 2];
  const at = slice(full, 0, (0.46 + 0.52 * ((i * 0.618 + shift) % 1)) * least);
  const p = at[at.length - 1] ?? full[0];
  return { p, dir: p[0] < 195 ? 1 : -1 };
}

type Foot = { w: number; sy: number; woody: number };
/** One root with its upper end: a ridge on the trunk that runs down it, bends at the ground and goes on as the root. */
type Tube = { pts: Pt[]; w: number[]; bend: number };

/** Corners become curves. */
function smooth(pts: Pt[], times = 3): Pt[] {
  let out = pts;
  for (let k = 0; k < times; k++) {
    const next: Pt[] = [out[0]];
    for (let i = 1; i < out.length; i++) {
      const [a, b] = [out[i - 1], out[i]];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

/** `v`: where on the trunk it starts, −1 left edge … 1 right edge. `path`: its way in the ground. `width(s)`: s px along that way. */
function tube(v: number, path: Pt[], width: (s: number) => number, { w, sy }: Foot): Tube {
  const on = (q: number, y: number): Pt => [195 + (1 + trunkAt(q, y) * w) * 1.25, 519 - (376 - y) * 1.25 * (y < 376 ? sy : 1)];
  const ridge: Pt[] = [on(v * 0.86, 336), on(v * 0.9, 348), on(v * 0.95, 359), on(v, 368)];
  // Room for the bend: it turns in a curve, not at a corner.
  const room = Math.max(9, width(0) * 0.85);
  const next = path.findIndex((p) => Math.hypot(p[0] - path[0][0], p[1] - path[0][1]) > room);
  const pts = smooth([...ridge.slice(0, 3), ridge[3], path[0], ...path.slice(next < 0 ? 1 : next)], 4);
  // Thin where it rises out of the trunk, full where it bends.
  const upper = lengthOf(ridge) + Math.hypot(path[0][0] - ridge[3][0], path[0][1] - ridge[3][1]);
  let s = 0;
  const ws = pts.map((p, i) => {
    if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    return s < upper ? width(0) * (0.12 + 0.88 * Math.pow(s / upper, 1.2)) : width(s - upper);
  });
  return { pts, w: ws, bend: upper };
}

/** Paints a root. `upTo`: only its first part, px. `tree`: in tree space, to lie over the trunk. */
function tubeArt(q: Tube, tree = false, upTo = Infinity): Shape[] {
  let s = 0;
  const n = q.pts.findIndex((p, i) => {
    if (i) s += Math.hypot(p[0] - q.pts[i - 1][0], p[1] - q.pts[i - 1][1]);
    return s > upTo;
  });
  const end = n < 0 ? q.pts.length : Math.max(3, n);
  const map = ([x, y]: Pt): Pt => (tree ? [195 + (x - 195) / 1.25, 376 + (y - 519) / 1.25] : [x, y]);
  const k = tree ? 0.8 : 1;
  const side = (v: number) => q.pts.slice(0, end).map((p, i): Pt => {
    const [nx, ny] = normalAt(q.pts, i);
    return map([p[0] + (nx * q.w[i] * v) / 2, p[1] + (ny * q.w[i] * v) / 2]);
  });
  const deep = (colors: string[]) => ({ from: map([195, 486]), to: map([195, 612]), colors });
  // Which side looks at the sky once it lies in the ground.
  const last = normalAt(q.pts, q.pts.length - 1 - Math.floor(q.pts.length / 3));
  const up = last[1] > 0 ? -1 : 1;
  /** A line of the grain from `a` to `b` of the whole root, thin at both ends; the painted part of it. */
  const strip = (v: number, a: number, b: number, wide: number) => {
    const all = q.pts.length;
    const from = Math.floor(all * a);
    const m = Math.max(3, Math.floor(all * b) - from);
    const line = side(v).slice(from, from + m + 1);
    if (line.length < 3) return '';
    const off = (sign: number) => line.map((p, i): Pt => {
      const [nx, ny] = normalAt(line, i);
      const h = wide * k * Math.sin((Math.PI * i) / m) * sign;
      return [p[0] + nx * h, p[1] + ny * h];
    });
    return `${poly([...off(1), ...off(-1).reverse()])} Z`;
  };
  const thick = Math.max(0.35, Math.max(...q.w) * 0.045);
  return [
    { d: `${poly([...side(1), ...side(-1).reverse()])} Z`, fill: deep([`rgba(${FOOT_WOOD},0)`, `rgba(${FOOT_WOOD},1)`, '#463728', '#3C2E21', '#33281D']) },
    { d: poly(side(-0.9 * up)), stroke: deep(['rgba(12,8,5,0)', 'rgba(12,8,5,0.6)', 'rgba(12,8,5,0.5)']), width: Math.max(0.8, thick * 2.2) * k },
    { d: `${strip(-0.34 * up, 0.03, 0.62, thick)} ${strip(-0.08 * up, 0.3, 0.92, thick * 0.8)}`, fill: 'rgba(14,9,5,0.38)' },
    { d: `${strip(0.4 * up, 0.04, 0.56, thick)} ${strip(0.18 * up, 0.24, 0.88, thick * 0.7)}`, fill: 'rgba(196,160,112,0.26)' },
    { d: poly(side(0.86 * up)), stroke: deep(['rgba(206,170,120,0)', 'rgba(206,170,120,0.55)', 'rgba(190,156,110,0.4)']), width: Math.max(0.7, thick) * k },
  ].map((q_) => bark(q_ as Shape));
}

/**
 * `hide`: ids not to paint yet (`petal:…`, blossom ids, `fruit:juz_…`), because the motion is about to grow them.
 */
export function buildLivingRoots(input: TreeInput, g: number, girth: number, hide: Set<string> = new Set(), foot: Foot = { w: girth, sy: 1, woody: 1 }): RootsModel {
  const { juz, khatmas, days, parts } = readingOf(input);
  const share = rootShare(g, juz.size, days, parts);
  const mains = FULL.map((p) => slice(p, 0, share));
  const len = LENGTH * share;
  const still: Shape[] = [];

  // Soil: three soft layers.
  const wave = (y: number, k: number) => poly(Array.from({ length: 40 }, (_, i): Pt => [-20 + i * 11, y + Math.sin(i * 0.5 + k) * 5 + Math.sin(i * 0.21 + k * 2) * 6]));
  still.push({ d: [wave(560, 0), wave(640, 2), wave(715, 4)].join(' '), stroke: 'rgba(226,189,107,0.06)', width: 1 });

  // The trunk's shade on the soil.
  still.push({ d: ellipsePath(196, 541, 125 * (0.5 + 0.5 * foot.w), 15), glow: { color: 'rgba(6,8,5,0.5)', blur: 11 } });

  // Fine wood: tapering shapes, merged by whether they lie where the goal is read.
  const fine = new Map<string, string>();
  const strand = (pts: Pt[], w0: number, w1: number, tag = 'wood') => {
    const way = smooth(pts, 2);
    const edge = (k: number) => way.map((p, i): Pt => {
      const [nx, ny] = normalAt(way, i);
      const h = (Math.max(0.5, w0 + (w1 - w0) * (i / (way.length - 1))) / 2) * k;
      return [p[0] + nx * h, p[1] + ny * h];
    });
    const key = `${tag}|${read(pts[pts.length - 1]) ? 1 : 0}`;
    fine.set(key, `${fine.get(key) ?? ''} ${poly([...edge(1), ...edge(-1).reverse()])} Z`);
  };
  const tips: Pt[] = [];

  // The small roots straight under the trunk.
  const under = 34 + 74 * share;
  /** The trunk's half thickness at the ground, px. */
  const T = 23 * foot.w * 1.25;
  const tubes: Tube[] = [];
  [0.86, 0.14, 0.68, 0.32, 0.5].forEach((a, i) => {
    const r = randomFor(`under:${i}`);
    // Uneven, as roots are: the left ones a little longer, the middle one straight down.
    const v = [-0.6, 0.55, -0.32, 0.24, -0.04][i];
    const long = under * [1.15, 0.95, 1.05, 0.85, 1.1][i];
    const thick = T * [0.62, 0.6, 0.72, 0.66, 0.74][i];
    const pts = wander(r, [196 + v * T * 1.05, 524 + 4 * (1 - Math.abs(v))], Math.PI * a, long);
    tubes.push(tube(v, pts, (s) => 0.7 + thick * Math.pow(clamp01(1 - s / long), 1.15), foot));
    tips.push(pts[pts.length - 1]);
    for (const k of [3, 5, 6]) strand(wander(r, pts[k], Math.PI * a + (k % 2 ? -0.75 : 0.75), under * (0.5 - k * 0.04), 6), 2.4 * girth, 0.5);
  });
  // Side roots of the two main ones, at fixed places along the full root; each grows as the root passes it.
  FULL.forEach((full, side) => {
    for (let i = 0; i < 13; i++) {
      const s = 0.1 + i * 0.068;
      const grown = clamp01((share - s) / 0.16);
      if (grown <= 0) continue;
      const r = randomFor(`side:${side}:${i}`);
      const at = slice(full, 0, s);
      const p = at[at.length - 1];
      const inward = p[0] < 195 ? 1 : -1;
      const ang = Math.PI / 2 - inward * (i % 3 === 2 ? -0.7 : 0.5) + (r() - 0.5) * 0.5;
      const pts = wander(r, p, ang, (22 + r() * 26) * grown);
      strand(pts, 3.2 * girth, 0.5);
      tips.push(pts[pts.length - 1]);
      strand(wander(r, pts[4], ang + (r() < 0.5 ? -0.8 : 0.8), 16 * grown, 6), 1.5 * girth, 0.5);
    }
  });
  const flush = (tag: string, fill: string) => {
    for (const [key, d] of fine) {
      const [t, dim] = key.split('|');
      if (t === tag) still.push({ d, fill, opacity: dim === '1' ? 0.5 : undefined });
    }
  };
  flush('wood', '#46372A');
  // The two main roots, then the smaller ones in front of them. Each is one piece of wood from the trunk to its point.
  const main = mains.map((pts, side) => {
    const v = side === 0 ? 0.8 : -0.8;
    const from = Math.min(len * 0.3, T + 8);
    const way = slice(pts, from / len, 1);
    return tube(v, way, (s) => rootWidth(s + from * 0.5, len, girth, T * 0.95), foot);
  });
  const all = [...main, ...tubes];
  for (const q of all) still.push(...tubeArt(q));
  // Each reaches a little further than the one behind it, so none lies over its neighbour in the ground.
  const front = all.flatMap((q, i) => tubeArt(q, true, q.bend + 7 + T * (0.25 + 0.2 * i)));

  // Tiny lights at the ends of the fine wood.
  let halo = '';
  let core = '';
  for (const p of tips) {
    if (read(p)) continue;
    halo += ` ${circlePath(p[0], p[1], 4)}`;
    core += ` ${circlePath(p[0], p[1], 1.2)}`;
  }
  if (halo) still.push({ d: halo, fill: 'rgba(120,240,200,0.14)' }, { d: core, fill: 'rgba(170,255,225,0.6)' });

  // The 30 juz: 15 equal pieces of each main root, 1–15 on the right, 16–30 on the left, from the trunk out.
  // One read again in a later khatma stays lit while it plays.
  const shown = readingOf({ ...input, fruits: input.fruits.filter((q) => !hide.has(`fruit:${q.id}`)) }).juz;
  const width = Math.min(JUZ_WIDTH.MAX, JUZ_WIDTH.LIT + JUZ_WIDTH.PER_KHATMA * khatmas);
  const bare = Math.min(0.4, (T * 1.4 + 14) / len);
  const pieces = Array.from({ length: 30 }, (_, i) => {
    const k = i % 15;
    // A hair's gap between two pieces, so they can be counted.
    // They start where the root has left the trunk.
    const at = (q: number) => bare + ((1 - bare) * q) / 15;
    return { n: i + 1, pts: slice(mains[i < 15 ? 0 : 1], at(k + 0.06), at(k + 0.94)), lit: shown.has(i + 1) };
  });
  const gold = pieces.filter((p) => p.lit).map((p) => poly(p.pts)).join(' ');
  const rest = pieces.filter((p) => !p.lit).map((p) => poly(p.pts)).join(' ');
  if (rest) still.push({ d: rest, stroke: { from: [195, 520], to: [195, 750], colors: ['rgba(255,214,130,0.25)', 'rgba(120,240,200,0.14)'] }, width: 1.1 });
  if (gold) still.push({ d: gold, stroke: '#F0CF85', width, glow: { color: 'rgba(255,214,130,0.85)', blur: 4 } });

  // One rootlet for every story part.
  const story: RootsModel['story'] = [];
  let rose = '';
  let roseDim = '';
  input.blossoms.slice(0, ROOT_MAX.STORY).forEach((b, i) => {
    const r = randomFor(`root:${b.id}`);
    const { p, dir } = seat(i, 0, rootShare(0, 0, 0, i + 1));
    const ang = Math.PI / 2 - dir * (0.2 + r() * 0.9);
    const pts = wander(r, p, ang, 26 + 14 * r());
    const fork = wander(r, pts[5], ang + (r() < 0.5 ? -0.7 : 0.7), 12, 5);
    story.push({ id: b.id, pts });
    if (hide.has(b.id)) return;
    strand(pts, 2.2, 0.5, 'story');
    strand(fork, 1.2, 0.5, 'story');
    const end = pts[pts.length - 1];
    if (read(end)) roseDim += ` ${circlePath(end[0], end[1], 1.8)}`;
    else rose += ` ${circlePath(end[0], end[1], 2.2)}`;
  });
  flush('story', '#7E5F4A');
  if (rose) still.push({ d: rose, fill: 'rgba(244,182,168,0.7)', glow: { color: 'rgba(244,182,168,0.7)', blur: 3 } });
  if (roseDim) still.push({ d: roseDim, fill: 'rgba(244,182,168,0.35)' });

  // Three hair roots for every day of reading.
  const hairs: RootsModel['hairs'] = [];
  input.petals.slice(0, ROOT_MAX.HAIR).forEach((day, i) => {
    const id = `petal:${day}`;
    const r = randomFor(`hair:${id}`);
    const { p, dir } = seat(i, 0.3, rootShare(0, 0, i + 1, 0));
    const pts = [-0.5, 0, 0.5].map((k) => wander(r, p, Math.PI / 2 - dir * 0.4 + k + (r() - 0.5) * 0.3, 10 + 6 * r(), 5));
    hairs.push({ id, pts });
    if (!hide.has(id)) pts.forEach((h) => strand(h, 0.5, 0.5, 'hair'));
  });
  flush('hair', 'rgba(196,176,140,0.7)');

  return { still, front, mains, juz: pieces, juzWidth: width, story, hairs, share };
}
