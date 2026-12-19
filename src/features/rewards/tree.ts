/**
 * The living tree (F05, D2 mockup art). Tree coordinates are the mockup's; the renderer scales
 * them by TREE around the trunk. Deterministic: placement comes from each element's id. Pure.
 */
import { getScheme, toLamp } from '@/ui/theme';
import { PRAYERS, type Prayer } from '@/features/prayer/types';

import { growthOf, limbShare, LIMBS, limbWidth, STORY_LIMBS, type Branch } from './growth';
import { underPill } from './crown';
import { growLimb, growStory, storyAnchor, type Grown } from './skeleton';
import type { Blossom, Leaf, TreeInput } from './history';
import { randomFor } from './rng';
import { buildGround, buildRoots } from './roots';
import {
  arcPath,
  at,
  budPath,
  circlePath,
  ellipsePath,
  leafPath,
  line,
  mix,
  petalsPath,
  sparklePath,
  taper,
  veinPath,
  type Curve,
  type Paint,
  type Shape,
} from './shapes';

/** Mockup: translate(195, groundY) · scale · translate(-195, -376); the scale grows with the tree. */
export const TREE = { cx: 195, groundY: 519, base: 376, unit: 1.25 };

const DRIED_SHOWN = 20;
/** Leaves drawn on the branches of a limb: the first DIRECT one by one, older ones as denser clusters. */
const DIRECT = 200;
const CLUSTER = 25;
const CLUSTER_LEAVES = 22;
/** A limb carries at most this many drawn leaves: a full tree stays full, it does not grow without end. */
const MAX_LEAVES = 450;

const AWAKE_GREENS = ['#3E8A66', '#4FA37A', '#5FB08A', '#6FC095'];
const SLEEP_GREENS = ['#4F6A60', '#5B776C'];
const WILT = { fresh: '#6FA585', drooping: '#A9A06A', wilted: '#9C8A63' };
const DROOP = { fresh: 0, drooping: 0.45, wilted: 0.85 };

/**
 * Where and how the picture paints a new thing (design §٤٩), for the growth motion: its painted spot, size, angle and
 * colour, and the skeleton node it grows from (`limbU`: it sits on the limb curve itself, at that share). `hang`: the
 * twig a fruit hangs from under its blossom.
 */
/**
 * How and where a new thing is painted, for the growth motion (design §٤٩): its spot, size, angle and colour, the skeleton
 * node it grows on, `vein` (a made-up leaf's gold vein), `line` (a crown leaf's faint vein), `glow` (today's leaf),
 * `limbU` (a leaf resting on the limb itself, how far along) and `hang` (where a fruit's stem starts).
 */
export type Look = {
  x: number;
  y: number;
  size: number;
  ang: number;
  node: number;
  color?: string;
  vein?: boolean;
  line?: { color: string; width: number };
  glow?: boolean;
  limbU?: number;
  hang?: [number, number];
};
export type TreeElement = {
  id: string;
  kind: 'leaf' | 'golden' | 'dried' | 'wilting' | 'leaflet' | 'blossom' | 'fruit' | 'sunBlossom' | 'starLeaf' | 'lantern' | 'dew' | 'firefly';
  x: number;
  y: number;
  size: number;
  look?: Look;
};
export type TreeModel = {
  /** The tree, in tree space (scaled by `scale` about the ground point). */
  shapes: Shape[];
  /** The lights in the air around the crown (Qiyam star leaves, sparkles, motes), in tree space, drawn just over the tree: they stay still while it sways. */
  air: Shape[];
  /** Sky glow and soil, fixed, in screen coordinates. */
  ground: Shape[];
  /** The roots, in screen coordinates, scaled by `scale` about the ground point. */
  roots: Shape[];
  scale: number;
  /** How strongly the ground and roots show (they fade in as the tree grows). */
  groundAlpha: number;
  elements: TreeElement[];
  /** How many skeleton nodes each limb and story branch shows (owner → count), so the motion knows which wood is new. */
  reveal: Record<string, number>;
};

/** Merges many same-colour paths into one shape, so hundreds of leaves stay fast. */
function batch() {
  const map = new Map<string, Shape>();
  return {
    add(key: string, d: string, style: Omit<Shape, 'd'>) {
      const s = map.get(key);
      if (s) s.d += ` ${d}`;
      else map.set(key, { d, ...style });
    },
    shapes: () => [...map.values()],
    /** The order its shape is drawn in (later ones lie on top). */
    rank: (key: string) => [...map.keys()].indexOf(key),
  };
}

const ROOT_T: Curve = [
  [184.6, 376.8],
  [133.4, 392.8],
  [74.2, 431.2],
];
const mirror390 = (c: Curve): Curve => c.map(([x, y]) => [390 - x, y]) as Curve;
const f1 = (n: number) => n.toFixed(1);

/** Trunk and roots as one wood: roots in tree space, smooth fillets, a soft contact shadow. */
function trunkAndJoint(woody: number, wide: number): { back: Shape[]; trunk: Shape[]; front: Shape[] } {
  const X = (v: number) => 196 + (v - 196) * wide;
  const d =
    `M${f1(X(172))} 372 C${f1(X(178))} 330 ${f1(X(178))} 296 ${f1(X(186))} 262 C${f1(X(190))} 244 ${f1(X(191))} 232 ${f1(X(193.5))} 224 ` +
    `Q${f1(X(196))} 214 ${f1(X(198.5))} 224 C${f1(X(201))} 232 ${f1(X(204))} 246 ${f1(X(207))} 264 C${f1(X(214))} 300 ${f1(X(214))} 340 ${f1(X(220))} 372 ` +
    `C${f1(X(222))} 392 ${f1(X(206))} 402 196 410 C${f1(X(186))} 402 ${f1(X(170))} 392 ${f1(X(172))} 372 Z`;
  const bark = [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const v = 184 + i * 4;
      return `M${f1(X(v))} 376 C${f1(X(v - 3))} 330 ${f1(X(v + 3))} 290 ${f1(X(v - 1 + i * 0.5))} 250`;
    })
    .join(' ');
  // Young wood is green; it turns to bark with age.
  const wood = [mix('#3E8A66', '#2B2219', woody), mix('#6FC095', '#735E42', woody), mix('#2F6B4F', '#382C20', woody)];
  const trunk: Shape[] = [
    { d, fill: { from: [X(166), 0], to: [X(226), 0], colors: wood } },
    // the trunk melts into the root wood at its base (no light point, no hard edge)
    { d, fill: { from: [0, 340], to: [0, 406], colors: ['rgba(56,44,32,0)', 'rgba(56,44,32,0.7)', 'rgba(56,44,32,1)'] } },
    { d: bark, stroke: 'rgba(18,12,8,0.4)', width: 0.8 },
  ];
  const roots = [ROOT_T, mirror390(ROOT_T)];
  const q = at(ROOT_T, 0.2);
  const hw = (26 + (8.4 - 26) * 0.2) / 2;
  const ux = q.x + Math.sin(q.ang) * hw;
  const uy = q.y - Math.cos(q.ang) * hw;
  const lx = q.x - Math.sin(q.ang) * hw;
  const ly = q.y + Math.cos(q.ang) * hw;
  const fillet = (m: boolean) => {
    const R = (v: number) => (m ? 390 - v : v);
    const T = (v: number) => (m ? 392 - v : v);
    return `M${f1(T(X(176)))} 330 Q${f1(T(X(174)))} ${f1(uy - 3)} ${f1(R(ux))} ${f1(uy)} L${f1(R(lx))} ${f1(ly)} L${f1(T(196))} 412 L${f1(T(196))} 330 Z`;
  };
  const back: Shape[] = [
    { d: ellipsePath(196, 394, 100, 14), glow: { color: 'rgba(6,8,5,0.6)', blur: 9 } },
    ...roots.map((c): Shape => ({ d: taper(c, 26, 8.4, 30), fill: { from: c[0], to: c[2], colors: ['#3C2F22', '#2F251B'] } })),
    {
      d: taper(
        [
          [195, 384],
          [195, 410],
          [195, 436],
        ],
        12,
        4,
        18,
      ),
      fill: '#33281D',
    },
    { d: fillet(false), fill: '#382C20' },
    { d: fillet(true), fill: '#382C20' },
  ];
  const front: Shape[] = [
    ...roots.map((c): Shape => ({
      d: line(Array.from({ length: 31 }, (_, i) => at(c, i / 30))),
      stroke: { from: c[0], to: c[2], colors: ['rgba(255,224,150,0.75)', 'rgba(120,240,200,0.35)'] },
      width: 1.1,
      glow: { color: 'rgba(255,214,130,0.7)', blur: 2 },
    })),
    { d: circlePath(196, 386, 30), fill: { center: [196, 386], radius: 30, colors: ['rgba(255,214,130,0.26)', 'rgba(255,214,130,0)'] } },
  ];
  return { back, trunk, front };
}

/** A prayer limb is special by character, not by thickness: warm wood, a lit edge, a glowing gold vein. */
function prayerLimb(limb: Branch, awake: boolean, woody: number): Shape[] {
  const c0 = limb.c[0];
  const c2 = limb.c[2];
  const wood = awake ? [mix('#5C8A66', '#8A7048', woody), mix('#7ACFA2', '#B0915F', woody)] : ['#4D5A53', '#3E4A44'];
  const out: Shape[] = [
    {
      d: taper(limb.c, limb.w0, limb.w1),
      fill: { from: c0, to: c2, colors: wood },
      glow: awake ? { color: 'rgba(240,207,133,0.55)', blur: 5 } : undefined,
    },
  ];
  const edge = Array.from({ length: 25 }, (_, i) => {
    const p = at(limb.c, i / 24);
    const half = ((limb.w0 + (limb.w1 - limb.w0) * (i / 24)) / 2) * 0.7;
    return { x: p.x + Math.sin(p.ang) * half, y: p.y - Math.cos(p.ang) * half };
  });
  out.push({ d: line(edge), stroke: awake ? 'rgba(255,236,185,0.55)' : 'rgba(200,215,205,0.12)', width: 0.9 });
  if (awake) {
    out.push({
      d: line(Array.from({ length: 25 }, (_, i) => at(limb.c, i / 24))),
      stroke: { from: c0, to: c2, colors: ['rgba(255,214,130,0.15)', 'rgba(255,224,150,0.95)', 'rgba(255,240,200,0.9)'] },
      width: 1.1,
      glow: { color: 'rgba(255,214,130,0.95)', blur: 3 },
    });
    [0.35, 0.58, 0.8].forEach((t) => {
      const p = at(limb.c, t);
      out.push({ d: circlePath(p.x, p.y, 5), fill: { center: [p.x, p.y], radius: 5, colors: ['rgba(255,230,160,0.85)', 'rgba(255,230,160,0)'] } });
    });
  }
  return out;
}

/** A leaf's resting place: fixed by its id; never beyond the grown part of the limb. */
function restingPlace(leaf: { id: string; prayer: Prayer }, slot: number, count: number) {
  const r = randomFor(leaf.id);
  const u = (0.3 + 0.7 * r()) * limbShare(Math.min(slot, count));
  const p = at(LIMBS[leaf.prayer], u);
  const side = r() < 0.5 ? -1 : 1;
  const off = r() * 4 * side;
  return {
    x: p.x - Math.sin(p.ang) * off,
    y: p.y + Math.cos(p.ang) * off,
    ang: p.ang + side * (0.7 + r() * 0.6),
    pick: r(),
    size: 11 + r() * 5,
    u,
  };
}

/** Fruit (D30): a milestone ripens next to its blossom, else it hangs in the crown. A khatma fruit is larger. */
function fruitShapes(input: TreeInput, elements: TreeElement[], branches: Record<Prayer, Branch[]>): Shape[] {
  const out: Shape[] = [];
  // Fruit hangs on real branches (never in the air above a small tree).
  const wood = PRAYERS.flatMap((p) => branches[p]);
  const free = wood.filter((b) => !underPill(b.c[2][0], b.c[2][1] + 8));
  const endKey = (b: Branch) => `${b.c[2][0]},${b.c[2][1]}`;
  // Fruit spreads evenly over the crown (a fixed sunflower spiral), each on the nearest real wood.
  const wantOf = (k: number) => {
    const rad = 0.32 + 0.62 * Math.sqrt((k + 0.5) / 40);
    return { x: 196 + Math.cos(k * 2.39996) * 112 * rad, y: 150 + Math.sin(k * 2.39996) * 92 * rad };
  };
  const nearest = (want: { x: number; y: number }, skip: Set<string>) => {
    let best: Branch | null = null;
    let bd = Infinity;
    for (const b of free) {
      const d = Math.hypot(b.c[2][0] - want.x, b.c[2][1] - want.y);
      if (d < bd && !skip.has(endKey(b))) {
        bd = d;
        best = b;
      }
    }
    return best;
  };
  // A fruit never hides behind another (D167): in the order they were earned, each one takes the nearest branch end no
  // earlier fruit holds. A fruit's place depends only on the fruit before it, so a new fruit never moves an old one.
  const first = new Map<number, Branch | null>();
  const claimed = new Set<string>();
  input.fruits.forEach((f, k) => {
    if (f.attachedTo && elements.some((e) => e.id === f.attachedTo)) return;
    const b = nearest(wantOf(k), claimed);
    first.set(k, b);
    if (b) claimed.add(endKey(b));
  });
  // Two fruits of one blossom (a one-part story's first session and its end) hang side by side, like cherries.
  const onBlossom = new Map<string, number>();
  for (const f of input.fruits) {
    const blossom = f.attachedTo ? elements.find((e) => e.id === f.attachedTo) : undefined;
    const r = randomFor(`fruit:${f.id}`);
    const branch = wood[Math.floor(r() * wood.length)];
    const k = input.fruits.indexOf(f);
    let spot = at(branch.c, 0.5 + 0.5 * r());
    let node = branch.node ?? -1;
    const end = first.get(k);
    if (end) {
      spot = { x: end.c[2][0], y: end.c[2][1], ang: 0 };
      node = end.node ?? node;
    }
    const size = f.large ? 10.5 : f.id.startsWith('juz_') ? 5.8 : 6.6;
    const hang = blossom ? HANG.get(blossom.id) : undefined;
    const n = blossom ? (onBlossom.get(blossom.id) ?? 0) : 0;
    if (blossom) onBlossom.set(blossom.id, n + 1);
    const dx = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (size * 1.7);
    const x = (hang ? hang.x : blossom ? blossom.x + 11 : spot.x) + dx;
    const y = hang ? hang.y + 6 + size : blossom ? blossom.y + 13 : spot.y + 5;
    out.push({
      d: circlePath(x, y, size),
      fill: { center: [x - size * 0.3, y - size * 0.3], radius: size * 1.2, colors: ['#FFF0C2', '#F2B65A', '#B9702C'] },
      glow: { color: 'rgba(255,190,90,0.55)', blur: 5 },
    });
    if (hang)
      out.unshift({
        d: `M${f1(hang.x)} ${f1(hang.y)} Q${f1(hang.x + 3)} ${f1((hang.y + y - size) / 2)} ${f1(x)} ${f1(y - size)}`,
        stroke: '#7A5C38',
        width: 1.4,
      });
    else out.push({ d: `M${f1(x)} ${f1(y - size)} Q${f1(x + 2)} ${f1(y - size - 5)} ${f1(x + 6)} ${f1(y - size - 6)}`, stroke: '#6FBF8E', width: 1.6 });
    out.push({ d: ellipsePath(x - size * 0.35, y - size * 0.4, size * 0.28, size * 0.18, -0.6), fill: 'rgba(255,252,235,0.75)' });
    out.push({ d: arcPath(x, y, size * 0.92, 0.3), stroke: 'rgba(255,240,200,0.35)', width: 0.8 });
    const hangNode = blossom ? HANG_NODE.get(blossom.id) : undefined;
    elements.push({
      id: `fruit:${f.id}`,
      kind: 'fruit',
      x,
      y,
      size,
      look: { x, y, size, ang: 0, node: hangNode ?? node, hang: hang ? [hang.x, hang.y] : undefined },
    });
  }
  return out;
}

/** Petals (F11 §5): a day of free reading settles five soft petals around the crown. Not elements. */
function petalShapes(days: string[], spots: { x: number; y: number }[]): Shape[] {
  // Petals rest on the leaves of the lower crown (they come from the tree, not the air).
  let d = '';
  const placed = spots.filter((s) => s.y > 150 && !underPill(s.x, s.y));
  const low = placed.length
    ? placed
    : [
        { x: 196, y: 228 },
        { x: 214, y: 232 },
        { x: 180, y: 232 },
      ];
  for (const day of days.slice(-8)) {
    for (let i = 0; i < 3; i++) {
      const r = randomFor(`petal:${day}:${i}`);
      const s = low[Math.floor(r() * low.length)];
      d += ` ${ellipsePath(s.x + (r() - 0.5) * 8, s.y + 2 + r() * 4, 3, 1.7, r() * 3.1416)}`;
    }
  }
  return d ? [{ d, fill: 'rgba(247,200,184,0.75)' }] : [];
}

/** Where a story's blossom hangs from its branch: its fruit hangs from the same twig. */
const HANG = new Map<string, { x: number; y: number }>();
/** The skeleton node each blossom hangs from (for the growth motion). */
const HANG_NODE = new Map<string, number>();
/** Where the ring pills and the countdown sit, in tree space of a grown tree: nothing grows under them. */
/** Light from above: 0 deep inside / low, 1 high on the outside of the crown. */
const lightAt = (x: number, y: number) => 0.15 + 0.7 * Math.max(0, Math.min(1, 0.45 + (165 - y) / 230 + (Math.hypot(x - 205, (y - 165) * 1.15) - 80) / 420));
const LIT_GREENS = ['#245A44', '#2F6E52', '#3E8A66', '#4C9C73', '#5FB08A', '#78C69A'];

function blossoms(
  list: Blossom[],
  elements: TreeElement[],
  woody: number,
  front: ReturnType<typeof batch>,
  back: ReturnType<typeof batch>,
): { wood: Shape[]; flowers: Shape[]; reveal: Record<string, number> } {
  HANG.clear();
  HANG_NODE.clear();
  const reveal: Record<string, number> = {};
  const wood: Shape[] = [];
  const flowers: Shape[] = [];
  // Stories in reading order; story k grows branch k % 6 (a gap between the prayer limbs).
  const units: string[] = [];
  for (const b of list) if (!units.includes(b.unitId)) units.push(b.unitId);
  const slots = STORY_LIMBS.map((_, k) => units.filter((_, i) => i % STORY_LIMBS.length === k));
  const bySlot = slots.map((us) => list.filter((b) => us.includes(b.unitId)));
  bySlot.forEach((mine, k) => {
    if (!mine.length) return;
    // Each blossom sits at a fixed point of the finished branch; the branch grows at least as far as its blossoms.
    const unitsHere = [...new Set(mine.map((b) => b.unitId))];
    const partOf = new Map<string, number>();
    const anchors = mine.map((b) => {
      const p = partOf.get(b.unitId) ?? 0;
      partOf.set(b.unitId, p + 1);
      return storyAnchor(k, unitsHere.indexOf(b.unitId), p);
    });
    const share = Math.min(1, Math.max(0.35 + 0.16 * mine.length, ...anchors.map((an) => an?.share ?? 0)));
    const w0 = 3 + 3.5 * share;
    const g = growStory(k, share, w0);
    if (!g) return;
    reveal[`s${k}`] = g.count;
    // Same wood as the prayer limbs; a soft rose vein instead of the gold one.
    const c = g.limb.c;
    wood.push({
      d: taper(c, g.limb.w0, g.limb.w1),
      fill: { from: c[0], to: c[2], colors: [mix('#5C8A66', '#7A5E3E', woody), mix('#7ACFA2', '#A08058', woody)] },
    });
    wood.push({
      d: line(Array.from({ length: 21 }, (_, i) => at(c, i / 20))),
      stroke: { from: c[0], to: c[2], colors: ['rgba(255,200,190,0.1)', 'rgba(255,205,195,0.75)'] },
      width: 0.9,
      glow: { color: 'rgba(255,190,180,0.6)', blur: 2.5 },
    });
    const byWidth = new Map<number, string>();
    for (const b of g.segs) {
      const w = Math.round(b.w0 * 2) / 2;
      byWidth.set(w, `${byWidth.get(w) ?? ''} M${f1(b.c[0][0])} ${f1(b.c[0][1])} L${f1(b.c[2][0])} ${f1(b.c[2][1])}`);
    }
    for (const [w, d] of byWidth) wood.push({ d, stroke: w < 1.3 ? '#6E5A3C' : '#4E3E2D', width: w });
    // Its leaves, lit like the rest of the crown.
    const r = randomFor(`storyleaves:${k}`);
    const pool = [...g.tips, ...g.tips.filter((t) => t.tip)];
    const n = Math.round(30 + 60 * share);
    for (let i = 0; i < n && pool.length; i++) {
      const sp = pool[Math.floor(r() * pool.length)];
      const oa = r() * 6.283;
      const od = r() * 6;
      const x = sp.x + Math.cos(oa) * od;
      const y = sp.y + Math.sin(oa) * od * 0.8;
      const ang = sp.ang + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.7);
      const size = 11 + r() * 5;
      const behind = i % 9 < 4;
      const light = lightAt(x, y) * (behind ? 0.55 : 1);
      const color = LIT_GREENS[Math.max(0, Math.min(LIT_GREENS.length - 1, Math.floor(light * LIT_GREENS.length + (r() - 0.5) * 1.6)))];
      (behind ? back : front).add(`l${color}`, leafPath(x, y, size, ang), { fill: color });
    }
    // Blossoms hang at their fixed anchors, never under a pill.
    mine.forEach((b, j) => {
      const an = anchors[j] ?? { x: c[2][0], y: c[2][1], ang: -1.57, share: 1, node: g.limb.node ?? -1 };
      const s = b.large ? 1.3 : 1;
      const x = an.x;
      const y = an.y + 2;
      flowers.push({ d: circlePath(x, y, 12 * s), fill: { center: [x, y], radius: 12 * s, colors: ['rgba(255,217,201,0.5)', 'rgba(255,217,201,0)'] } });
      flowers.push({
        d: petalsPath(x, y, s),
        fill: { center: [x, y], radius: 11 * s, colors: ['#FFE9DF', '#E9A48F'] },
        glow: { color: 'rgba(247,190,170,0.8)', blur: 5 },
      });
      flowers.push({ d: circlePath(x, y, 2.4 * s), fill: '#F2C66B' });
      elements.push({ id: b.id, kind: 'blossom', x, y, size: s, look: { x, y, size: s, ang: an.ang, node: an.node } });
      HANG.set(b.id, { x: an.x - Math.cos(an.ang) * 7, y: an.y - Math.sin(an.ang) * 7 });
      HANG_NODE.set(b.id, an.node);
    });
  });
  return { wood, flowers, reveal };
}

/** A warm light inside the crown, growing with the tree. */
function innerLight(g: number, total: number): Shape[] {
  if (total < 40) return [];
  const R = 50 + 70 * g;
  return [
    {
      d: circlePath(205, 180, R),
      fill: { center: [205, 180], radius: R, colors: [`rgba(255,226,160,${(0.08 + 0.22 * g).toFixed(3)})`, 'rgba(255,226,160,0.05)', 'rgba(255,226,160,0)'] },
    },
  ];
}

/** Soft motes of light around the crown, in the air (the still air layer; the ambient layer makes a few drift). */
function motes(g: number, total: number): Shape[] {
  const out: Shape[] = [];
  const r = randomFor('motes');
  const n = Math.min(34, Math.floor(total / 45));
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283;
    const d = Math.sqrt(r());
    const x = 205 + Math.cos(a) * (70 + 90 * g) * d * 1.1;
    const y = 165 + Math.sin(a) * (60 + 85 * g) * d * 1.1;
    const rad = 1.5 + r() * 3.2;
    const gold = r() < 0.6;
    if (underPill(x, y)) continue;
    const c = gold ? '255,231,168' : '190,255,220';
    out.push({ d: circlePath(x, y, rad * 2.2), fill: { center: [x, y], radius: rad * 2.2, colors: [`rgba(${c},0.55)`, `rgba(${c},0.12)`, `rgba(${c},0)`] } });
    out.push({ d: circlePath(x, y, rad * 0.45), fill: `rgba(${c},0.95)` });
  }
  return out;
}

/** Morning azkar → a dew drop on a low twig tip; evening azkar → a firefly light on a twig tip higher up. Last 7 of each. */
function dewAndLights(input: TreeInput, grownOf: Record<Prayer, Grown>, elements: TreeElement[]): Shape[] {
  const out: Shape[] = [];
  const tips = PRAYERS.flatMap((q) => grownOf[q].tips).filter((t) => t.tip && !underPill(t.x, t.y + 6));
  const low = tips.filter((t) => t.y > 150);
  const high = tips.filter((t) => t.y <= 200);
  input.dew.slice(-7).forEach((date) => {
    if (!low.length) return;
    const p = low[Math.floor(randomFor(`dew:${date}`)() * low.length)];
    const x = p.x;
    const y = p.y + 6;
    elements.push({ id: `dew:${date}`, kind: 'dew', x, y, size: 5, look: { x, y, size: 5, ang: 0, node: p.node } });
    out.push({
      d: `M${f1(x)} ${f1(y - 5)} C${f1(x + 3.4)} ${f1(y - 1)} ${f1(x + 3.8)} ${f1(y + 2)} ${f1(x)} ${f1(y + 3.6)} C${f1(x - 3.8)} ${f1(y + 2)} ${f1(x - 3.4)} ${f1(y - 1)} ${f1(x)} ${f1(y - 5)} Z`,
      fill: { center: [x - 1, y - 1], radius: 5, colors: ['#FFFFFF', '#BFEFFF', 'rgba(111,195,214,0.75)'] },
      glow: { color: 'rgba(191,239,255,0.8)', blur: 3 },
    });
    out.push({ d: circlePath(x - 1, y, 0.9), fill: '#FFFFFF' });
  });
  input.fireflies.slice(-7).forEach((date) => {
    if (!high.length) return;
    const p = high[Math.floor(randomFor(`firefly:${date}`)() * high.length)];
    elements.push({ id: `firefly:${date}`, kind: 'firefly', x: p.x, y: p.y, size: 6, look: { x: p.x, y: p.y, size: 6, ang: 0, node: p.node } });
    out.push({
      d: circlePath(p.x, p.y, 10),
      fill: { center: [p.x, p.y], radius: 10, colors: ['rgba(255,231,168,0.8)', 'rgba(255,231,168,0.25)', 'rgba(255,231,168,0)'] },
    });
    out.push({ d: circlePath(p.x, p.y, 2.6), fill: '#FFF8DC', glow: { color: 'rgba(255,231,168,1)', blur: 5 } });
  });
  return out;
}

/** Alpha of a colour string (1 when it has none). */
const alphaOf = (c: string) => {
  const m = /^rgba\([^)]*,\s*([\d.]+)\s*\)$/i.exec(c.trim());
  return m ? parseFloat(m[1]) : 1;
};

/**
 * Light mode (owner: «the tree light is hard to see on the light mode»): the pale lights painted for the night sky
 * vanish on the dawn paper, so they turn deep amber / teal (`toLamp`). Only lights change: every glow, see-through
 * colours (the lit veins, the light dots, the motes, the lanterns) and the solid core of a glowing shape. Solid wood,
 * leaves, fruit and flowers keep their colours; wide soft fills (the crown's inner light) and thin glowless strokes
 * (leaf veins) are kept too.
 */
export function forDawn(shapes: Shape[]): Shape[] {
  return shapes.map((s) => {
    const thin = !s.glow && s.stroke !== undefined && (s.width ?? 1) < 0.8;
    if (thin) return s;
    const paint = (p: Paint | undefined): Paint | undefined => {
      if (p === undefined) return p;
      if (typeof p === 'string') return s.glow || alphaOf(p) < 1 ? toLamp(p) : p;
      if ('radius' in p && p.radius > 28) return p;
      return { ...p, colors: p.colors.map((c) => (alphaOf(c) < 1 ? toLamp(c) : c)) };
    };
    return { ...s, fill: paint(s.fill), stroke: paint(s.stroke), glow: s.glow ? { ...s.glow, color: toLamp(s.glow.color, 0.6) } : undefined };
  });
}

const GROUND = buildGround();
const GROUND_LIGHT = buildGround(true);
const ROOTS = buildRoots();
const ROOTS_DAWN = forDawn(ROOTS);

/** `mirror`: the renderer flips the picture for LTR (kept for shapes that are not symmetric). */
export function buildTree(input: TreeInput, mirror = false): TreeModel {
  const elements: TreeElement[] = [];
  const count = Object.fromEntries(
    PRAYERS.map((p) => [p, input.leaves.filter((l) => l.prayer === p && (l.kind === 'leaf' || l.kind === 'golden')).length]),
  ) as Record<Prayer, number>;
  const total = PRAYERS.reduce((sum, p) => sum + count[p], 0) + input.blossoms.length + input.petals.length;
  const { g, scale, woody, wide } = growthOf(total);

  const crown = batch();
  const lights = batch(); // Qiyam star leaves and crown sparkles: lights in the air, they stay still while the tree sways
  const backLeaves = batch();
  const front: Shape[] = [];
  const limbShapes: Shape[] = [];
  const prayerWood: Shape[] = [];
  const tips = {} as Record<Prayer, ReturnType<typeof at>>;
  const branches = {} as Record<Prayer, Branch[]>;
  const grownOf = {} as Record<Prayer, Grown>;

  // Limbs, sleeping first so the awake ones are in front. Each grows with its own prayers.
  const order = [...PRAYERS].sort((a, b) => Number(input.awake.includes(a)) - Number(input.awake.includes(b)));
  for (const p of order) {
    const awake = input.awake.includes(p);
    const grown = growLimb(p, count[p], awake, limbWidth(count[p], awake));
    grownOf[p] = grown;
    const br = [grown.limb, ...grown.segs];
    branches[p] = br;
    // Side wood: one stroked path per thickness, so hundreds of branches stay a handful of draws.
    const byWidth = new Map<number, string>();
    for (const b of grown.segs) {
      const w = Math.round(b.w0 * 2) / 2;
      byWidth.set(w, `${byWidth.get(w) ?? ''} M${f1(b.c[0][0])} ${f1(b.c[0][1])} L${f1(b.c[2][0])} ${f1(b.c[2][1])}`);
    }
    for (const [w, d] of byWidth) limbShapes.push({ d, stroke: awake ? (w < 1.3 ? '#6E5A3C' : '#4E3E2D') : '#46524B', width: w });
    prayerWood.push(...prayerLimb(grown.limb, awake, woody));
    tips[p] = at(grown.limb.c, 1);
  }

  for (const p of PRAYERS) {
    const awake = input.awake.includes(p);
    const greens = awake ? AWAKE_GREENS : SLEEP_GREENS;
    const small = awake ? 1 : 0.65;
    const mine = input.leaves.filter((l) => l.prayer === p);

    // One element per deed, at a stable place (never moves as the tree grows). Made-up leaves are drawn gold-veined.
    const settled = mine.filter((l): l is Leaf => !l.today && (l.kind === 'leaf' || l.kind === 'golden'));
    const limbEnd = grownOf[p].limb.node ?? -1;
    // A plain settled leaf is not drawn on its own: the motion grows it as one of the crown leaves (see below).
    const plain: { el: TreeElement; slot: number }[] = [];
    settled.forEach((leaf) => {
      const at_ = restingPlace(leaf, leaf.slot, count[p]);
      const size = at_.size * small;
      const el: TreeElement = { id: leaf.id, kind: leaf.kind, x: at_.x, y: at_.y, size };
      elements.push(el);
      if (leaf.kind === 'golden') el.look = { x: at_.x, y: at_.y, size, ang: at_.ang, node: limbEnd, color: '#8FD3AE', vein: true, limbU: at_.u };
      else plain.push({ el, slot: leaf.slot });
      if (leaf.kind === 'golden') {
        crown.add('golden', leafPath(at_.x, at_.y, size, at_.ang), { fill: '#8FD3AE' });
        crown.add('vein', veinPath(at_.x, at_.y, size, at_.ang), { stroke: '#E2BD6B', width: 1.1 });
      }
    });

    const dried = mine.filter((l) => l.kind === 'dried');
    dried.forEach((leaf, i) => {
      const at_ = restingPlace(leaf, leaf.slot, count[p]);
      elements.push({ id: leaf.id, kind: 'dried', x: at_.x, y: at_.y, size: 7 });
      if (i >= dried.length - DRIED_SHOWN) crown.add('dried', budPath(at_.x, at_.y, 7, at_.ang), { fill: '#6B5E44', opacity: 0.75 });
    });

    // The crown: leaves on the branches (older ones as denser clusters), as many as prayers made.
    const spots = grownOf[p].tips;
    const pool = [...spots, ...spots.filter((t) => t.tip), ...spots.filter((t) => t.tip)];
    const limbAt = at(branches[p][0].c, 1);
    const r = randomFor(`leaves:${p}`);
    const n = count[p];
    const drawn = Math.min(MAX_LEAVES, Math.min(n, DIRECT) + Math.floor(Math.max(0, n - DIRECT) / CLUSTER) * CLUSTER_LEAVES);
    const painted: Look[] = [];
    // Leaves nothing else in the crown covers much: front leaves (not in the shade behind the wood), with their layer.
    const onTop: { look: Look; key: string; i: number }[] = [];
    for (let i = 0; i < drawn; i++) {
      const sp = pool.length ? pool[Math.floor(r() * pool.length)] : { ...limbAt, tip: true, node: limbEnd };
      const oa = r() * 6.283;
      const od = r() * 6;
      const pt = { x: sp.x + Math.cos(oa) * od, y: sp.y + Math.sin(oa) * od * 0.8, ang: sp.ang };
      const side = r() < 0.5 ? -1 : 1;
      const size = (11 + r() * 5) * small;
      const ang = pt.ang + side * (0.6 + r() * 0.7);
      const pick = r();
      if (!awake) {
        const color = greens[Math.floor(pick * greens.length)];
        crown.add(`l${color}`, leafPath(pt.x, pt.y, size, ang), { fill: color });
        painted.push({ x: pt.x, y: pt.y, size, ang, color, node: sp.node });
        onTop.push({ look: painted[painted.length - 1], key: `l${color}`, i });
        continue;
      }
      // Depth: about half the leaves sit behind the limbs, in shade; the rest in front, lit from above.
      const behind = i % 9 < 4;
      const light = lightAt(pt.x, pt.y) * (behind ? 0.55 : 1);
      const idx = Math.max(0, Math.min(LIT_GREENS.length - 1, Math.floor(light * LIT_GREENS.length + (pick - 0.5) * 1.6)));
      const color = LIT_GREENS[idx];
      const layer = behind ? backLeaves : crown;
      layer.add(`l${color}`, leafPath(pt.x, pt.y, size, ang), { fill: color });
      painted.push({ x: pt.x, y: pt.y, size, ang, color, node: sp.node });
      if (!behind) onTop.push({ look: painted[painted.length - 1], key: `l${color}`, i });
      if (!behind) {
        const line = light > 0.72 ? { color: 'rgba(225,255,225,0.38)', width: 0.7 } : { color: 'rgba(160,220,190,0.14)', width: 0.6 };
        layer.add(light > 0.72 ? 'lvl' : 'lv', veinPath(pt.x, pt.y, size, ang), { stroke: line.color, width: line.width });
        painted[painted.length - 1].line = line;
      }
    }

    // A new leaf grows as one of the painted crown leaves: the newest deeds as the top-most front leaves (one the motion
    // draws over the picture must not end up hidden behind others when the picture takes over); then crown leaf s;
    // none drawn yet: at the limb's tip.
    onTop.sort((a, b) => crown.rank(a.key) - crown.rank(b.key) || a.i - b.i);
    [...plain]
      .sort((a, b) => b.slot - a.slot)
      .forEach(({ el, slot }, j) => {
        const lk = onTop[onTop.length - 1 - j]?.look ?? painted[Math.min(slot, painted.length - 1)];
        el.look = lk ?? { x: tips[p].x, y: tips[p].y, size: el.size, ang: tips[p].ang, node: limbEnd, color: '#8FD3AE' };
      });

    // Today's element sits at the tip, in front.
    const tip = tips[p];
    const today = mine.find((l) => l.today);
    if (today?.kind === 'wilting') {
      const stage = today.stage ?? 'fresh';
      const ang = tip.ang + (Math.PI / 2 - tip.ang) * DROOP[stage];
      front.push({ d: budPath(tip.x, tip.y, 12, ang), fill: WILT[stage] });
      elements.push({ id: today.id, kind: 'wilting', x: tip.x, y: tip.y, size: 12 });
    } else if (today) {
      const size = 22 * small;
      front.push({ d: leafPath(tip.x, tip.y, size, tip.ang), fill: '#A6F0C6', glow: { color: 'rgba(170,255,200,0.9)', blur: 7 } });
      if (today.kind === 'golden') front.push({ d: veinPath(tip.x, tip.y, size, tip.ang), stroke: '#E2BD6B', width: 1.8 });
      elements.push({
        id: today.id,
        kind: today.kind === 'golden' ? 'golden' : 'leaf',
        x: tip.x,
        y: tip.y,
        size,
        look: { x: tip.x, y: tip.y, size, ang: tip.ang, node: limbEnd, color: '#A6F0C6', glow: true, vein: today.kind === 'golden' },
      });
    } else {
      const bud = input.buds[p];
      if (bud === 'now') {
        front.push({ d: circlePath(tip.x, tip.y, 15), fill: { center: [tip.x, tip.y], radius: 15, colors: ['rgba(255,214,130,0.6)', 'rgba(255,214,130,0)'] } });
        front.push({ d: budPath(tip.x, tip.y, 12, tip.ang), fill: '#B6F5CF' });
      } else if (bud === 'paused') front.push({ d: budPath(tip.x, tip.y, 8, tip.ang), fill: '#6E7C75' });
      else if (bud) front.push({ d: budPath(tip.x, tip.y, 9, tip.ang), fill: awake ? '#9BE3B8' : '#7E9A8E' });
    }
  }

  // Sunnah leaflets beside their prayer's leaves.
  const seenPerLimb: Partial<Record<Prayer, number>> = {};
  for (const l of input.leaflets) {
    const slot = seenPerLimb[l.prayer] ?? 0;
    seenPerLimb[l.prayer] = slot + 1;
    const at_ = restingPlace(l, slot, count[l.prayer]);
    elements.push({ id: l.id, kind: 'leaflet', x: at_.x, y: at_.y, size: 6 });
    if (slot < 60) crown.add('leaflet', leafPath(at_.x, at_.y, 6, at_.ang), { fill: '#8FD3AE' });
  }

  // Duha → a sun blossom on the morning (Fajr) limb; Qiyam → a star leaf in the crown.
  input.nafl.forEach((n, i) => {
    const r = randomFor(n.id);
    if (n.key === 'sunnah_duha') {
      const p = at(LIMBS.fajr, 0.35 + 0.6 * r() * limbShare(Math.min(i, count.fajr)));
      elements.push({ id: n.id, kind: 'sunBlossom', x: p.x, y: p.y, size: 8 });
      if (i < 60) front.push({ d: sparklePath(p.x, p.y, 6.5), fill: '#FFD98A', glow: { color: 'rgba(255,214,130,0.8)', blur: 3 } });
    } else {
      const x = 205 + (r() * 2 - 1) * 95;
      const y = 150 + (r() * 2 - 1) * 70;
      elements.push({ id: n.id, kind: 'starLeaf', x, y, size: 8 });
      if (i < 60) lights.add('star', sparklePath(x, y, 5), { fill: '#CFE8FF' });
    }
  });

  // Ramadan: a small lantern for every day fasted, hung among the branches (M7).
  input.lanterns.slice(0, 40).forEach((d) => {
    const r = randomFor(`lantern:${d}`);
    const x = 205 + (r() * 2 - 1) * 105;
    const y = 120 + r() * 110;
    elements.push({ id: `lantern:${d}`, kind: 'lantern', x, y, size: 9 });
    front.push({ d: `M${x} ${y - 9} L${x} ${y - 5}`, stroke: '#C9A25E', width: 0.9 });
    front.push({ d: `M${x - 3.2} ${y - 5} h6.4 v9 l-3.2 3 l-3.2 -3 z`, fill: '#F4C860', glow: { color: 'rgba(255,231,168,0.85)', blur: 5 } });
    front.push({ d: `M${x - 1.6} ${y - 3} h3.2 v5.5 l-1.6 1.6 l-1.6 -1.6 z`, fill: '#FFF3D1' });
  });

  // Crown filler: deeds no single limb carries fill the crown, slowly (a two-prayer tree still gets a full crown).
  const fillers = Math.min(110, Math.floor(Math.max(0, total - 25) / 7));
  const rr = randomFor('filler');
  for (let i = 0; i < fillers; i++) {
    const all = PRAYERS.flatMap((q) => grownOf[q].tips);
    const host = all.length ? all[Math.floor(rr() * all.length)] : { x: 205, y: 165 };
    const cx = host.x + (rr() - 0.5) * 14;
    const cy = host.y + (rr() - 0.5) * 12;
    for (let k = 0; k < 12; k++) {
      const a = rr() * 6.283;
      const d = Math.sqrt(rr()) * 15;
      const color = `hsla(${152 + Math.floor(rr() * 4) * 5},${32 + Math.floor(rr() * 3) * 5}%,${18 + Math.floor(rr() * 3) * 5}%,0.92)`;
      backLeaves.add(`f${color}`, leafPath(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 8 + rr() * 6, a + (rr() - 0.5) * 1.2), { fill: color });
    }
  }

  // A sapling: a green branch with two small leaves at its top.
  if (total < 12) {
    crown.add('sap1', leafPath(196, 226, 18, -2.5), { fill: '#8FD3AE' });
    crown.add('sap2', leafPath(196, 226, 18, -0.65), { fill: '#6FC095' });
  }

  // Sparkles grow with deeds (in the still air layer; part 3 animates them).
  const rs = randomFor('spark');
  for (let i = 0; i < Math.min(24, Math.floor(total / 30)); i++) {
    lights.add('spark', sparklePath(90 + rs() * 230, 50 + rs() * 230, 1.5 + rs() * 2), { fill: 'rgba(255,236,180,0.6)' });
  }

  // The ripening bud ring on the next limb to wake (D35).
  if (input.ripening) {
    const { prayer, fill } = input.ripening;
    const tip = tips[prayer];
    const x = tip.x + Math.cos(tip.ang) * 5;
    const y = tip.y + Math.sin(tip.ang) * 5;
    front.push({ d: circlePath(x, y, 11), stroke: 'rgba(226,189,107,0.25)', width: 2 });
    if (fill > 0) front.push({ d: arcPath(x, y, 11, fill), stroke: '#F0CF85', width: 2, glow: { color: 'rgba(255,214,130,0.9)', blur: 4 } });
  }

  const joint = trunkAndJoint(woody, wide);
  const canopy: Shape[] =
    total > 25
      ? [
          {
            d: circlePath(205, 170, 70 + 120 * g),
            fill: { center: [205, 170], radius: 70 + 120 * g, colors: [`rgba(160,240,190,${(0.05 + 0.2 * g).toFixed(3)})`, 'rgba(160,240,190,0)'] },
          },
        ]
      : [];
  const story = blossoms(input.blossoms, elements, woody, crown, backLeaves);
  const flowers = story.flowers;
  const ripe = [
    ...petalShapes(
      input.petals,
      PRAYERS.flatMap((q) => grownOf[q].tips),
    ),
    ...fruitShapes(input, elements, branches),
  ];
  const dawn = getScheme() === 'light';
  const shapes = [
    ...canopy,
    ...joint.back,
    ...joint.trunk,
    ...joint.front,
    ...backLeaves.shapes(),
    ...innerLight(g, total),
    ...story.wood,
    ...limbShapes,
    ...crown.shapes(),
    ...prayerWood,
    ...ripe,
    ...flowers,
    ...dewAndLights(input, grownOf, elements),
    ...front,
  ];
  const air = [...lights.shapes(), ...motes(g, total)];
  return {
    shapes: dawn ? forDawn(shapes) : shapes,
    air: dawn ? forDawn(air) : air,
    ground: dawn ? GROUND_LIGHT : GROUND,
    roots: dawn ? ROOTS_DAWN : ROOTS,
    scale,
    groundAlpha: 0.25 + 0.75 * g,
    elements,
    reveal: { ...Object.fromEntries(PRAYERS.map((q) => [q, grownOf[q].count])), ...story.reveal },
  };
}
