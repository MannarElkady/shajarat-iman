/**
 * The living tree as a paper puppet: the same Magic Tree (same skeleton, same leaf places as `../tree`), but cut into
 * one layer per branch, so each can lean in the wind about its own joint, with real roots underneath. `hide` leaves out
 * things the motion is about to grow; everything else is painted exactly as it will rest. Deterministic and pure.
 */
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { getScheme } from '@/ui/theme';

import { displayScale } from '../camera';
import { underPill, type Owner } from '../crown';
import { growthOf, limbShare, LIMBS, limbWidth, STORY_LIMBS, type Branch } from '../growth';
import type { Leaf, TreeInput } from '../history';
import { randomFor } from '../rng';
import { arcPath, at, budPath, circlePath, ellipsePath, line, mix, partCurve, sparklePath, taper, veinPath, type Curve, type Shape } from '../shapes';
import { growLimb, growStory, limbT, ownerOf, type Grown } from '../skeleton';
import { bark, blossomOn, fruitOn, HALF_LIGHT, isBark, khatmaOn, lanternArt, leafArt, leafHalf, leafOutline, starArt, sunArt, wiltedArt } from './art';
import { forDawn } from './dawn';
import { buildGround } from './ground';
import { onLeaf, perchesFor, REST, seatGuests, type Guest, type GuestKind } from './guests';
import { ACT, along, BASE_Y, FLUTTER, maturity, YOUNG } from './motion';
import { buildLivingRoots, juzOf, type RootsModel } from './roots';
import { behindName, FOOT_WOOD, trunkAt, type Pt } from './space';

const DIRECT = 200;
const CLUSTER = 25;
const CLUSTER_LEAVES = 22;
const MAX_LEAVES = 450;
const SLEEP_GREENS = ['#4F6A60', '#5B776C'];
export const LIT_GREENS = ['#245A44', '#2F6E52', '#3E8A66', '#4C9C73', '#5FB08A', '#78C69A'];
/** How much life a prayer missed today still shows, until midnight. */
const LIFE = { fresh: 0.6, drooping: 0.3, wilted: 0 };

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
  form?: number;
};
export type LivingKind =
  | 'leaf' | 'golden' | 'dried' | 'wilting' | 'leaflet' | 'blossom' | 'fruit' | 'sunBlossom' | 'starLeaf' | 'lantern' | 'dew' | 'firefly' | 'readDay' | 'juz';
/** `owner`: the branch it moves with (none: it is in the air or in the ground). */
export type LivingElement = { id: string; kind: LivingKind; x: number; y: number; size: number; look?: Look; owner?: Owner };
/** `limb`: the painted limb, joint to end. `top`: what must stay in sight (fruit, flowers, wilted leaves…), over the loose leaves. `crest`: over every branch (the khatma's fruit). */
export type OwnerLayer = { id: Owner; pivot: Pt; tip: Pt; awake: boolean; limb: Pt[]; back: Shape[]; wood: Shape[]; front: Shape[]; top: Shape[]; crest: Shape[] };
/** `key`: its name, the same in every picture of this tree. No `owner`: it grows from the trunk's top. */
export type Flutter = { key: string; owner?: Owner; x: number; y: number; size: number; ang: number; color: string; form: number; line?: { color: string; width: number } };
export type LivingModel = {
  /** Sky glow and soil, fixed, in screen coordinates. */
  ground: Shape[];
  groundAlpha: number;
  roots: RootsModel;
  trunkBack: Shape[];
  trunk: Shape[];
  innerLight: Shape[];
  /** In drawing order: stories, sleeping limbs, awake limbs. */
  owners: OwnerLayer[];
  flutter: Flutter[];
  /** Lights in the air: they stay still while the tree moves. */
  air: Shape[];
  elements: LivingElement[];
  /** Dew and fireflies, each on one of the `flutter` leaves. */
  guests: Guest[];
  /** Free leaves (keys) where more of them can settle while azkar play. */
  perches: Record<GuestKind, string[]>;
  scale: number;
  /** The sapling's height, 0.5–1. */
  sy: number;
  /** How grown-up it is, 0–1 (`habit`). */
  m: number;
  girth: number;
  reveal: Record<string, number>;
};

/** Flowers on a story branch: how many in a round, where the first is, the step between two, and their stalks. */
const SEAT = { PER: 7, FROM: 0.4, STEP: 0.092, STALK: 13, ANGLE: 1.0 };

/** The khatma's fruit on a grown tree: about one and a half times the others. */
const KHATMA_SIZE = 10;

const f1 = (n: number) => n.toFixed(1);

function batch() {
  const map = new Map<string, Shape>();
  return {
    add(key: string, d: string, style: Omit<Shape, 'd'>) {
      const s = map.get(key);
      if (s) s.d += ` ${d}`;
      else map.set(key, { d, ...style });
    },
    shapes: () => [...map.values()],
  };
}

/** Light from above: 0 deep inside / low, 1 high on the outside of the crown. */
const lightAt = (x: number, y: number) => 0.15 + 0.7 * Math.max(0, Math.min(1, 0.45 + (165 - y) / 230 + (Math.hypot(x - 205, (y - 165) * 1.15) - 80) / 420));

type Tall = (y: number) => number;
const curveOf = (id: Owner): Curve => (id.startsWith('s') ? STORY_LIMBS[Number(id.slice(1))] : LIMBS[id as Prayer]);
/**
 * Where a young tree puts the grown skeleton's points: lower (the trunk is short), and each branch turned about its
 * joint towards the sky, as a sapling holds them. A grown tree (`m` = 1) is the skeleton itself.
 */
export function habit(m: number, scale: number) {
  const sy = YOUNG.MIN + (1 - YOUNG.MIN) * m;
  const Y: Tall = (y) => (y >= BASE_Y ? y : BASE_Y - (BASE_Y - y) * sy);
  const of = (id: Owner) => {
    const c = curveOf(id);
    const [px, py] = [c[0][0], Y(c[0][1])];
    const dir = Math.atan2(Y(c[2][1]) - py, c[2][0] - px);
    let turn = -Math.PI / 2 - dir;
    if (turn < -Math.PI) turn += Math.PI * 2;
    turn *= Math.max(YOUNG.REACH * (1 - m), id === 'isha' ? (YOUNG.ISHA * (1 - scale)) / 0.7 : 0);
    const k = id.startsWith('s') ? YOUNG.STORY + (1 - YOUNG.STORY) * m : 1;
    const [cos, sin] = [Math.cos(turn) * k, Math.sin(turn) * k];
    const p = (x: number, y: number): Pt => {
      const [dx, dy] = [x - px, Y(y) - py];
      return [px + dx * cos - dy * sin, py + dx * sin + dy * cos];
    };
    const curve = (q: Curve): Curve => q.map(([x, y]) => p(x, y)) as Curve;
    const wood = (br: Branch): Branch => ({ ...br, c: curve(br.c) });
    const grown = (g: Grown): Grown => ({
      ...g,
      limb: wood(g.limb),
      segs: g.segs.map(wood),
      tips: g.tips.map((t) => {
        const [x, y] = p(t.x, t.y);
        return { ...t, x, y, ang: t.ang + turn };
      }),
    });
    return { p, curve, grown, turn };
  };
  return { sy, Y, of };
}

/**
 * The trunk, one wood with the main roots: it leans a little, swells and narrows like a living stem, opens into root
 * ridges at the foot, and its bark runs along it in broken cracks. `w` is its thickness (1 = the full grown design).
 */
function buildTrunk(woody: number, w: number, Y: Tall): { trunk: Shape[]; warm: Shape } {
  /** A point of its surface: `v` −1 left edge … 1 right edge. */
  const S = (v: number, y: number): Pt => {
    return [196 + trunkAt(v, y) * w, Y(Math.min(y, 392 - Math.abs(v) * 7))];
  };
  const poly = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join(' ');
  const heights = Array.from({ length: 59 }, (_, i) => 388 - i * 3);
  const up = heights.map((y) => S(1, y));
  const down = heights.map((y) => S(-1, y)).reverse();
  const d = `${poly([...up, ...down])} Q196 393 ${f1(up[0][0])} ${f1(up[0][1])} Z`;

  /** A crack of the bark: thin at both ends, following the surface. */
  const lens = (v: number, y: number, len: number, wide: number, ph: number, shift = 0) => {
    const pts = Array.from({ length: 9 }, (_, i) => {
      const k = i / 8;
      const [x, py] = S(Math.max(-0.97, Math.min(0.97, v + 0.07 * Math.sin(k * 4.4 + ph))), y - len * k);
      return { x: x + shift, y: py, h: wide * Math.sin(Math.PI * k) * (1 - 0.45 * v * v) };
    });
    return `${poly([...pts.map((q): Pt => [q.x - q.h, q.y]), ...pts.map((q): Pt => [q.x + q.h, q.y]).reverse()])} Z`;
  };
  let dark = '';
  let lit = '';
  for (let i = 0; i < 46; i++) {
    const r = randomFor(`crack:${i}`);
    const v = -0.94 + 1.88 * ((i * 0.618 + r() * 0.08) % 1);
    const y = 378 - 130 * ((i + r()) / 46);
    const [len, wide, ph] = [18 + r() * 30, 0.45 + r() * 0.75, r() * 6];
    dark += ` ${lens(v, y, len, wide, ph)}`;
    lit += ` ${lens(v, y - 1, len * 0.9, wide * 0.6, ph, 1.1 + wide * 0.6)}`;
  }
  const wood = [mix('#2F6B4F', '#2A1F16', woody), mix('#5BAA80', '#5E4A33', woody), mix('#7CCBA1', '#8A7150', woody), mix('#5BAA80', '#614C35', woody), mix('#2B6047', '#2B2017', woody)];
  const [x0, x1] = [S(-1, 366)[0], S(1, 366)[0]];
  const shapes: Shape[] = [
    { d, fill: { from: [x0, 0], to: [x1, 0], colors: wood } },
    { d, fill: { from: [0, Y(318)], to: [0, 392], colors: [`rgba(${FOOT_WOOD},0)`, `rgba(${FOOT_WOOD},0.3)`, `rgba(${FOOT_WOOD},0.95)`] } },
    // Shade under the crown.
    { d, fill: { from: [0, Y(214)], to: [0, Y(312)], colors: ['rgba(10,16,10,0.42)', 'rgba(10,16,10,0)'] } },
    { d: dark, fill: `rgba(16,10,6,${(0.12 + 0.42 * woody).toFixed(2)})` },
    { d: lit, fill: `rgba(206,172,124,${(0.1 + 0.2 * woody).toFixed(2)})` },
  ];
  // It melts into the roots that leave it: no edge across the foot.
  shapes.push({ d, fill: { from: [0, 374], to: [0, 392], colors: [`rgba(${FOOT_WOOD},0)`, `rgba(${FOOT_WOOD},1)`] } });
  // Two old knots, once it is wood.
  if (woody > 0.45) {
    const k = Math.min(1, (woody - 0.45) / 0.4);
    for (const [v, y, R] of [[-0.3, 338, 4.4], [0.36, 300, 3.2]]) {
      const [x, ky] = S(v, y);
      const z = R * w;
      shapes.push(
        { d: ellipsePath(x, ky, z, z * 1.45, 0.1), fill: `rgba(24,16,10,${(0.5 * k).toFixed(2)})`, stroke: `rgba(190,156,110,${(0.4 * k).toFixed(2)})`, width: 0.9 },
        { d: ellipsePath(x + 0.3, ky + 0.3, z * 0.52, z * 0.85, 0.1), fill: `rgba(12,8,5,${(0.65 * k).toFixed(2)})` },
      );
    }
  }
  const rim = (v: number, from: number, to: number) => poly(heights.filter((y) => y <= from && y >= to).map((y) => S(v, y)));
  shapes.push(
    { d: rim(0.93, 352, 226), stroke: 'rgba(255,226,160,0.4)', width: 1 },
    { d: rim(-0.95, 352, 226), stroke: 'rgba(150,220,190,0.22)', width: 0.9 },
  );
  shapes.forEach(bark);
  return { trunk: shapes, warm: { d: circlePath(196, 386, 30), fill: { center: [196, 386], radius: 30, colors: ['rgba(255,214,130,0.16)', 'rgba(255,214,130,0)'] } } };
}

/**
 * A limb as it was when its `n`th deed was done. The skeleton's wood never moves, so what is placed by this stays
 * where it is for good, however far the limb grows afterwards.
 */
const stages = new Map<string, Grown>();
function stageOf(p: Prayer, n: number, awake: boolean): Grown {
  const key = `${p}|${n}|${awake}`;
  let g = stages.get(key);
  if (!g) stages.set(key, (g = growLimb(p, n, awake, 1)));
  return g;
}
/** Which of the crown's leaves is the deed in `slot`: past DIRECT, deeds share the denser clusters. */
const leafIndex = (slot: number) =>
  slot < DIRECT ? slot : DIRECT + Math.floor((slot - DIRECT) / CLUSTER) * CLUSTER_LEAVES + ((slot - DIRECT) % CLUSTER_LEAVES);
/** The deed count at which leaf `i` of the crown first appears. */
const bornAt = (i: number) => (i < DIRECT ? i + 1 : DIRECT + (Math.floor((i - DIRECT) / CLUSTER_LEAVES) + 1) * CLUSTER);

const limbLine = (b: Branch): Pt[] => Array.from({ length: 13 }, (_, i): Pt => {
  const q = at(b.c, i / 12);
  return [q.x, q.y];
});

/**
 * A limb and the collar that joins it to the heart of the trunk: no branch floats. The collar rises out of the trunk's
 * own grain and turns into the limb, widest where they part, as a real fork does.
 */
function limbShapes(limb: Branch, colors: string[], root: string, glow?: Shape['glow']): Shape[] {
  const [x0, y0] = limb.c[0];
  const FLARE = 1.5;
  const dir = at(limb.c, 0).ang;
  const deep = 10 + limb.w0 * 1.6;
  const back = Math.min(deep * 0.6, Math.abs(x0 - 196) + limb.w0);
  const collar: Curve = [[196, y0 + deep], [x0 - Math.cos(dir) * back, y0 - Math.sin(dir) * back + 2], [x0, y0]];
  // The whole way, heart to end: where it is, and how thick.
  const way = [
    ...Array.from({ length: 10 }, (_, q) => ({ ...at(collar, q / 10), w: limb.w0 * FLARE * (0.25 + 0.75 * Math.sin(((q / 10) * Math.PI) / 2)) })),
    ...Array.from({ length: 25 }, (_, q) => ({ ...at(limb.c, q / 24), w: (limb.w0 + (limb.w1 - limb.w0) * (q / 24)) * (1 + (FLARE - 1) * Math.exp((-q / 24) * 8)) })),
  ];
  const side = (k: number, a: number, b: number) => way.slice(a, b).map((p) => ({ x: p.x + (Math.sin(p.ang) * p.w * k) / 2, y: p.y - (Math.cos(p.ang) * p.w * k) / 2 }));
  const band = (a: number, b: number) => `${line(side(1, a, b))} ${line(side(-1, a, b).reverse()).replace('M', 'L')} Z`;
  /** A line of the grain, thin at both ends. */
  const grain = (k: number, a: number, b: number, wide: number) => {
    const pts = side(k, a, b).map((p, q, all) => ({ ...p, h: wide * Math.sin((Math.PI * q) / (all.length - 1)) }));
    return `${line(pts.map((p) => ({ x: p.x, y: p.y - p.h })))} ${line(pts.map((p) => ({ x: p.x, y: p.y + p.h })).reverse()).replace('M', 'L')} Z`;
  };
  // The side that faces the ground is in shade.
  const low = Math.cos(at(limb.c, 0.5).ang) >= 0 ? -1 : 1;
  const thick = Math.max(0.3, limb.w0 * 0.085);
  return [
    bark({ d: band(0, 11), fill: { from: collar[0], to: collar[2], colors: [root.replace('rgb(', 'rgba(').replace(')', ',0)'), root, root] } }),
    { d: band(10, 35), fill: { from: limb.c[0], to: limb.c[2], colors: [root, ...colors] }, glow },
    bark({ d: `${grain(0.62 * low, 2, 33, thick * 1.5)} ${grain(0.1 * low, 1, 20, thick)} ${grain(-0.55 * low, 3, 17, thick * 0.8)}`, fill: 'rgba(22,13,7,0.38)' }),
    bark({ d: `${grain(0.34 * low, 2, 24, thick * 0.8)} ${grain(-0.25 * low, 1, 18, thick * 0.8)}`, fill: 'rgba(214,180,130,0.24)' }),
  ];
}
/** The trunk's colour where branches leave it. */
const jointWood = (woody: number) => mix('#5BAA80', '#65503A', woody);

/** A prayer limb is special by character, not by thickness: warm wood, a lit edge, a glowing gold vein. */
function prayerLimb(limb: Branch, awake: boolean, woody: number): Shape[] {
  const c0 = limb.c[0];
  const c2 = limb.c[2];
  const wood = awake ? [mix('#5C8A66', '#8A7048', woody), mix('#7ACFA2', '#B0915F', woody)] : [mix('#4D6A58', '#4D5A53', woody), '#3E4A44'];
  const out = limbShapes(limb, wood, jointWood(woody), awake ? { color: 'rgba(240,207,133,0.55)', blur: 5 } : undefined);
  const edge = Array.from({ length: 25 }, (_, i) => {
    const p = at(limb.c, i / 24);
    const half = ((limb.w0 + (limb.w1 - limb.w0) * (i / 24)) / 2) * 0.7;
    return { x: p.x + Math.sin(p.ang) * half, y: p.y - Math.cos(p.ang) * half };
  });
  out.push({ d: line(edge.slice(4)), stroke: awake ? 'rgba(255,236,185,0.55)' : 'rgba(200,215,205,0.12)', width: 0.9 });
  if (awake) {
    out.push({
      d: line(Array.from({ length: 25 }, (_, i) => at(limb.c, i / 24))),
      stroke: { from: c0, to: c2, colors: ['rgba(255,214,130,0.15)', 'rgba(255,224,150,0.95)', 'rgba(255,240,200,0.9)'] },
      width: 1.1,
      glow: { color: 'rgba(255,214,130,0.95)', blur: 3 },
    });
  }
  return out;
}

/** Side wood: one stroked path per thickness, so hundreds of branches stay a handful of draws. */
function sideWood(segs: Branch[], awake: boolean): Shape[] {
  const byWidth = new Map<number, string>();
  for (const b of segs) {
    const w = Math.round(b.w0 * 2) / 2;
    byWidth.set(w, `${byWidth.get(w) ?? ''} M${f1(b.c[0][0])} ${f1(b.c[0][1])} L${f1(b.c[2][0])} ${f1(b.c[2][1])}`);
  }
  return [...byWidth].map(([w, d]) => ({ d, stroke: awake ? (w < 1.3 ? '#6E5A3C' : '#4E3E2D') : '#46524B', width: w }));
}

const MOTE = (x: number, y: number, r: number, gold: boolean): Shape[] => {
  const c = gold ? '255,231,168' : '190,255,220';
  return [
    { d: circlePath(x, y, r * 2.2), fill: { center: [x, y], radius: r * 2.2, colors: [`rgba(${c},0.55)`, `rgba(${c},0.12)`, `rgba(${c},0)`] } },
    { d: circlePath(x, y, r * 0.45), fill: `rgba(${c},0.95)` },
  ];
};

export function buildLiving(input: TreeInput, hide: Set<string> = new Set()): LivingModel {
  const elements: LivingElement[] = [];
  const count = Object.fromEntries(
    PRAYERS.map((p) => [p, input.leaves.filter((l) => l.prayer === p && (l.kind === 'leaf' || l.kind === 'golden')).length]),
  ) as Record<Prayer, number>;
  const total = PRAYERS.reduce((sum, p) => sum + count[p], 0) + input.blossoms.length + input.petals.length;
  const { g, scale, woody, wide } = growthOf(total);
  const m = maturity(total);
  const { sy, Y, of } = habit(m, scale);
  const zoom = displayScale(scale);
  const girth = YOUNG.GIRTH + (1 - YOUNG.GIRTH) * m;

  // One layer per branch.
  type Building = { layer: OwnerLayer; back: ReturnType<typeof batch>; crown: ReturnType<typeof batch>; front: Shape[]; crest: Shape[]; wilted: ReturnType<typeof batch> };
  const layers = new Map<Owner, Building>();
  const layerOf = (id: Owner): Building => {
    let b = layers.get(id);
    if (!b) {
      const c = of(id).curve(curveOf(id));
      b = {
        layer: { id, pivot: c[0], tip: c[2], awake: id.startsWith('s') || input.awake.includes(id as Prayer), limb: [], back: [], wood: [], front: [], top: [], crest: [] },
        back: batch(),
        crown: batch(),
        front: [],
        crest: [],
        wilted: batch(),
      };
      layers.set(id, b);
    }
    return b;
  };

  const grownOf = {} as Record<Prayer, Grown>;
  const paintedT = {} as Record<Prayer, number>;
  for (const p of PRAYERS) {
    const awake = input.awake.includes(p);
    const grown = growLimb(p, count[p], awake, limbWidth(count[p], awake) * (0.6 + 0.4 * girth));
    grownOf[p] = of(p).grown(grown);
    paintedT[p] = limbT(p, grown.count);
    layerOf(p).layer.limb = limbLine(grownOf[p].limb);
    layerOf(p).layer.wood.push(...sideWood(grownOf[p].segs, awake), ...prayerLimb(grownOf[p].limb, awake, woody));
  }

  /** A deed's own place on its limb: fixed by its id, never past the painted wood. */
  const restingPlace = (leaf: { id: string; prayer: Prayer }, slot: number) => {
    const r = randomFor(leaf.id);
    // By the deed's own number, never by how many there are now: so it stays.
    const then = stageOf(leaf.prayer, slot + 1, input.awake.includes(leaf.prayer)).count;
    const u = Math.min((0.3 + 0.7 * r()) * limbShare(slot), limbT(leaf.prayer, then), paintedT[leaf.prayer]);
    const p = at(of(leaf.prayer).curve(LIMBS[leaf.prayer]), u);
    const side = r() < 0.5 ? -1 : 1;
    const off = r() * 4 * side;
    return { x: p.x - Math.sin(p.ang) * off, y: p.y + Math.cos(p.ang) * off, ang: p.ang + side * (0.7 + r() * 0.6), pick: r(), size: 11 + r() * 5, u };
  };

  type Painted = { look: Look; owner: Owner; behind: boolean; i: number; el?: LivingElement; young?: boolean };
  const plainFront: Painted[] = [];

  for (const p of PRAYERS) {
    const awake = input.awake.includes(p);
    const small = awake ? 1 : 0.65;
    const mine = input.leaves.filter((l) => l.prayer === p);
    const { crown, back, front } = layerOf(p);
    const { wilted } = layerOf(p);
    const limbEnd = grownOf[p].limb.node ?? -1;
    const tip = at(grownOf[p].limb.c, 1);

    // A missed prayer's leaf stays wilted until its qada is made: every one shows, however old.
    for (const leaf of mine.filter((l) => l.kind === 'dried')) {
      const a = restingPlace(leaf, leaf.slot);
      const size = a.size * Math.max(small, 0.9);
      elements.push({ id: leaf.id, kind: 'dried', x: a.x, y: a.y, size, owner: p });
      wiltedArt(a.x, a.y, size, a.ang).forEach((sh, i) => (i ? wilted.add('vein', sh.d, sh) : wilted.add('leaf', sh.d, sh)));
    }

    // The crown: as many leaves as prayers made (older ones as denser clusters). Leaf `i` takes its twig from the
    // limb as it was when it appeared, so no later prayer moves it.
    const r = randomFor(`leaves:${p}`);
    const rf = randomFor(`forms:${p}`);
    const n = count[p];
    const drawn = Math.min(MAX_LEAVES, Math.min(n, DIRECT) + Math.floor(Math.max(0, n - DIRECT) / CLUSTER) * CLUSTER_LEAVES);
    const today = mine.find((l) => l.today);
    const settled = mine.filter((l): l is Leaf => !l.today && (l.kind === 'leaf' || l.kind === 'golden'));
    const reach = mine.reduce((max, l) => Math.max(max, Math.min(MAX_LEAVES - 1, leafIndex(l.slot))), -1);
    const all: Painted[] = [];
    let pool: Grown['tips'] = [];
    let poolAt = -1;
    for (let i = 0; i < Math.max(drawn, reach + 1); i++) {
      const born = bornAt(i);
      if (born !== poolAt) {
        const spots = stageOf(p, born, awake).tips;
        pool = [...spots, ...spots.filter((t) => t.tip), ...spots.filter((t) => t.tip)];
        poolAt = born;
      }
      const sp = pool.length ? pool[Math.floor(r() * pool.length)] : { ...at(curveOf(p), 1), tip: true, node: limbEnd };
      const oa = r() * 6.283;
      const od = r() * 6;
      // Placed on the grown branch and then carried with it, so it rides however the branch is held.
      const [x, y] = of(p).p(sp.x + Math.cos(oa) * od, sp.y + Math.sin(oa) * od * 0.8);
      const side = r() < 0.5 ? -1 : 1;
      const size = (11 + r() * 5) * small;
      const ang = sp.ang + of(p).turn + side * (0.6 + r() * 0.7);
      const pick = r();
      const form = Math.floor(rf() * 3);
      const behind = awake && i % 9 < 4;
      const light = lightAt(x, y) * (behind ? 0.55 : 1);
      const color = awake
        ? LIT_GREENS[Math.max(0, Math.min(LIT_GREENS.length - 1, Math.floor(light * LIT_GREENS.length + (pick - 0.5) * 1.6)))]
        : SLEEP_GREENS[Math.floor(pick * SLEEP_GREENS.length)];
      const vein = awake && !behind ? (light > 0.72 ? { color: 'rgba(225,255,225,0.38)', width: 0.7 } : { color: 'rgba(160,220,190,0.2)', width: 0.6 }) : undefined;
      all.push({ look: { x, y, size, ang, color, node: sp.node, form, line: vein }, owner: p, behind, i });
    }
    const placeOf = (slot: number) => all[Math.min(leafIndex(slot), all.length - 1)];

    for (const leaf of settled) {
      if (leaf.kind === 'golden') {
        const a = restingPlace(leaf, leaf.slot);
        // A made-up leaf and a missed one are the same leaf, and are never too small to be seen.
        const size = a.size * Math.max(small, 0.9);
        const look = { x: a.x, y: a.y, size, ang: a.ang, node: limbEnd, color: '#8FD3AE', vein: true, limbU: a.u, form: 0 };
        elements.push({ id: leaf.id, kind: 'golden', x: a.x, y: a.y, size, owner: p, look });
        if (!hide.has(leaf.id)) front.push(...leafArt(a.x, a.y, size, a.ang, { vein: true }));
        continue;
      }
      const own = placeOf(leaf.slot);
      const el: LivingElement = { id: leaf.id, kind: 'leaf', x: own.look.x, y: own.look.y, size: own.look.size, owner: p, look: own.look };
      own.el = el;
      elements.push(el);
    }

    // The newest deeds lie on top, even where their place is in the shade, so a leaf the motion grows is seen.
    const painted = all.slice(0, drawn);
    const newest = (l: Painted) => l.i >= drawn - ACT.MAX;
    // The newest three may still be growing, so nothing sits on them yet.
    painted.filter(newest).forEach((l) => (l.young = true));
    for (const l of painted) {
      if (l.el && hide.has(l.el.id)) continue;
      // Today's leaf is drawn on its own, larger and lit.
      if (today?.kind === 'leaf' && l === placeOf(today.slot)) continue;
      const { x, y, size, ang, color, form } = l.look;
      if (l.behind && !newest(l)) back.add(`l${color}`, leafOutline(x, y, size, ang, form), { fill: color });
      else plainFront.push(l);
    }

    // Today's element: a fading one at the tip; a prayed one already in the place it will keep, larger and lit.
    if (today?.kind === 'wilting') {
      const stage = today.stage ?? 'fresh';
      front.push(...wiltedArt(tip.x, tip.y, 18 * small, tip.ang, LIFE[stage]));
      elements.push({ id: today.id, kind: 'wilting', x: tip.x, y: tip.y, size: 12, owner: p });
    } else if (today) {
      const golden = today.kind === 'golden';
      const size = 22 * small * (YOUNG.LEAF + (1 - YOUNG.LEAF) * m);
      const own = golden ? undefined : placeOf(today.slot);
      const a = own ? { x: own.look.x, y: own.look.y, ang: own.look.ang, u: undefined } : restingPlace(today, today.slot);
      const node = own?.look.node ?? limbEnd;
      if (!hide.has(today.id)) front.push(...leafArt(a.x, a.y, size, a.ang, { color: '#A6F0C6', glow: true, vein: golden }));
      elements.push({
        id: today.id, kind: golden ? 'golden' : 'leaf', x: a.x, y: a.y, size, owner: p,
        look: { x: a.x, y: a.y, size, ang: a.ang, node, limbU: a.u, color: '#A6F0C6', glow: true, vein: golden, form: 0 },
      });
    } else {
      const bud = input.buds[p];
      const s = 0.65 + 0.35 * m;
      if (bud === 'now') {
        front.push({ d: circlePath(tip.x, tip.y, 15 * s), fill: { center: [tip.x, tip.y], radius: 15 * s, colors: ['rgba(255,214,130,0.6)', 'rgba(255,214,130,0)'] } });
        front.push({ d: budPath(tip.x, tip.y, 12 * s, tip.ang), fill: '#B6F5CF' });
      } else if (bud === 'paused') front.push({ d: budPath(tip.x, tip.y, 8 * s, tip.ang), fill: '#6E7C75' });
      else if (bud) front.push({ d: budPath(tip.x, tip.y, 9 * s, tip.ang), fill: awake ? '#9BE3B8' : '#7E9A8E' });
    }

    // Sunnah leaflets beside their prayer's leaves.
    input.leaflets.filter((l) => l.prayer === p).forEach((l, slot) => {
      const a = restingPlace(l, slot);
      elements.push({ id: l.id, kind: 'leaflet', x: a.x, y: a.y, size: 7, owner: p, look: { x: a.x, y: a.y, size: 7, ang: a.ang, node: limbEnd, limbU: a.u, color: '#8FD3AE', form: 2 } });
      if (slot < 60 && !hide.has(l.id)) crown.add('leaflet', leafOutline(a.x, a.y, 7, a.ang, 2), { fill: '#8FD3AE' });
    });
  }

  // Every shown tip of the crown, with the branch it is on.
  type Tip = Grown['tips'][number] & { owner: Owner };
  const allTips: Tip[] = PRAYERS.flatMap((q) => grownOf[q].tips.map((t) => ({ ...t, owner: q as Owner })));
  const limbEnds: Tip[] = PRAYERS.map((q) => ({ ...at(grownOf[q].limb.c, 1), tip: true, node: grownOf[q].limb.node ?? -1, owner: q as Owner }));
  // Clear of the names now, and where they lie over the grown tree too.
  const grownY = (y: number) => (y >= BASE_Y ? y : BASE_Y - (BASE_Y - y) / sy);
  const inSight = (x: number, y: number) => !underPill(x, grownY(y)) && !behindName(x, y, zoom);
  const clear = (list: Tip[], dy = 0) => list.filter((t) => t.tip && inSight(t.x, t.y + dy));
  const orEnds = (list: Tip[]) => (list.length ? list : clear(limbEnds).length ? clear(limbEnds) : limbEnds);

  // Duha: a sun flower on the morning (Fajr) limb. Qiyam: a star just above the highest twigs.
  const highest = orEnds(clear(allTips)).slice().sort((a, b) => a.y - b.y).slice(0, 12);
  const air: Shape[] = [];
  let duha = 0;
  const suns: Pt[] = [];
  const mornings = allTips.filter((q) => q.owner === 'fajr' && inSight(q.x, q.y));
  const sunny = mornings.length ? mornings : limbEnds.filter((q) => q.owner === 'fajr');
  let stars = 0;
  for (const n of input.nafl) {
    const r = randomFor(n.id);
    if (n.key === 'sunnah_duha') {
      // On the Fajr branch's own twigs, each on the free one its name likes best, so many mornings do not pile up.
      let best = sunny[0];
      let score = Infinity;
      for (const s of sunny) {
        const gap = Math.min(16, ...suns.map(([sx, sy_]) => Math.hypot(sx - s.x, sy_ - s.y)));
        const v = (16 - gap) / 4 + randomFor(`${n.id}:${s.node}`)();
        if (v < score) [best, score] = [s, v];
      }
      const p = best;
      suns.push([p.x, p.y]);
      elements.push({ id: n.id, kind: 'sunBlossom', x: p.x, y: p.y, size: 6, owner: 'fajr', look: { x: p.x, y: p.y, size: 6, ang: 0, node: p.node } });
      if (duha++ < 60 && !hide.has(n.id)) layerOf('fajr').front.push(...sunArt(p.x, p.y));
    } else {
      const t = highest[Math.floor(r() * highest.length)];
      const x = t.x + (r() - 0.5) * 8;
      const y = t.y - 6 - r() * 6;
      elements.push({ id: n.id, kind: 'starLeaf', x, y, size: 8, look: { x, y, size: 8, ang: 0, node: t.node } });
      if (stars++ < 60 && !hide.has(n.id)) air.push(...starArt(x, y));
    }
  }

  // Ramadan: a small lantern for every day fasted, tied to a real twig.
  const hangers = orEnds(clear(allTips, 14)).slice().sort((a, b) => a.node - b.node);
  input.lanterns.slice(0, 40).forEach((d) => {
    const id = `lantern:${d}`;
    const t = hangers[Math.floor(randomFor(id)() * Math.min(12, hangers.length))];
    elements.push({ id, kind: 'lantern', x: t.x, y: t.y + 9, size: 9, owner: t.owner, look: { x: t.x, y: t.y + 9, size: 9, ang: 0, node: t.node } });
    if (!hide.has(id)) layerOf(t.owner).front.push(...lanternArt(t.x, t.y + 9));
  });

  // Crown filler: deeds no single limb carries fill the crown, slowly, behind the branch whose twig hosts them.
  const rr = randomFor('filler');
  const fillable = PRAYERS.filter((q) => input.awake.includes(q));
  for (let i = 0; i < Math.min(110, Math.floor(Math.max(0, total - 25) / 7)); i++) {
    const q = fillable[Math.floor(rr() * fillable.length)] ?? 'isha';
    // The `i`th cluster came at about this many prayers on each limb.
    const tips = of(q).grown(stageOf(q, Math.min(i + 6, count[q]), true)).tips;
    const at_ = tips[Math.floor(rr() * tips.length)] ?? limbEnds[PRAYERS.indexOf(q)];
    const host = { x: at_.x, y: at_.y, owner: q as Owner };
    const cx = host.x + (rr() - 0.5) * 14;
    const cy = host.y + (rr() - 0.5) * 12;
    for (let k = 0; k < 12; k++) {
      const a = rr() * 6.283;
      const d = Math.sqrt(rr()) * 15;
      const color = `hsla(${152 + Math.floor(rr() * 4) * 5},${32 + Math.floor(rr() * 3) * 5}%,${18 + Math.floor(rr() * 3) * 5}%,0.92)`;
      layerOf(host.owner).back.add(`f${color}`, leafOutline(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 8 + rr() * 6, a + (rr() - 0.5) * 1.2), { fill: color });
    }
  }

  // Stories: story k grows branch k % 6, in the gaps between the prayer limbs.
  const storyWood: { b: Branch; owner: Owner }[] = [];
  const flowers: { x: number; y: number; r: number }[] = [];
  const HANG = new Map<string, { at: Pt; away: number; u: number; node: number; owner: Owner }>();
  const reveal: Record<string, number> = Object.fromEntries(PRAYERS.map((q) => [q, grownOf[q].count]));
  const units = [...new Set(input.blossoms.map((b) => b.unitId))];
  STORY_LIMBS.forEach((_, k) => {
    const id: Owner = `s${k}`;
    const young = of(id);
    const unitsHere = units.filter((_u, i) => i % STORY_LIMBS.length === k);
    const mine = input.blossoms.filter((b) => unitsHere.includes(b.unitId));
    if (!mine.length) return;
    // One flower for each part read, in the order they were read: along the branch from the trunk outwards, a side each
    // in turn. The branch grows as far as its last flower. Later rounds stand between the first ones on longer stalks.
    const full = young.curve(STORY_LIMBS[k]);
    let next = 0;
    const seats = mine.map((b) => {
      const size = b.large ? 0.95 : 0.72;
      let first: { x: number; y: number; from: Pt; u: number; size: number } | null = null;
      for (let tries = 0; tries < 14; tries++) {
        const j = next + tries;
        const round = Math.floor(j / SEAT.PER);
        const u = Math.min(0.97, SEAT.FROM + (j % SEAT.PER) * SEAT.STEP + (round % 2) * SEAT.STEP * 0.5);
        const q = at(full, u);
        const side = (j + round) % 2 ? 1 : -1;
        const dir = q.ang + side * SEAT.ANGLE;
        const len = (SEAT.STALK + Math.min(round, 3) * 8 + (b.large ? 2 : 0)) * (0.8 + 0.2 * m);
        const place = { x: q.x + Math.cos(dir) * len, y: q.y + Math.sin(dir) * len, from: [q.x, q.y] as Pt, u, size };
        first ??= place;
        if (!behindName(place.x, place.y, zoom, 6)) {
          next = j + 1;
          return place;
        }
      }
      next += 1;
      return first!;
    });
    const reach = Math.max(...seats.map((q) => q.u)) + 0.04;
    let share = Math.min(1, 0.35 + 0.08 * mine.length);
    const grownTo = (q: number) => growStory(k, q, (3 + 3.5 * q) * (0.6 + 0.4 * girth));
    let raw = grownTo(share);
    while (raw && share < 1 && limbT(id, raw.count) < reach) raw = grownTo((share = Math.min(1, share + 0.05)));
    if (!raw) return;
    const s = young.grown(raw);
    reveal[id] = s.count;
    const { layer, back, front } = layerOf(id);
    const c = s.limb.c;
    storyWood.push(...[s.limb, ...s.segs].map((b) => ({ b, owner: id })));
    seats.forEach((q) => flowers.push({ x: q.x, y: q.y, r: q.size * 9 }));
    layer.limb = limbLine(s.limb);
    layer.wood.push(...sideWood(s.segs, true), ...limbShapes(s.limb, [mix('#5C8A66', '#7A5E3E', woody), mix('#7ACFA2', '#A08058', woody)], jointWood(woody)), {
      d: line(Array.from({ length: 21 }, (_v, i) => at(c, i / 20))),
      stroke: { from: c[0], to: c[2], colors: ['rgba(255,200,190,0.1)', 'rgba(255,205,195,0.75)'] },
      width: 0.9,
      glow: { color: 'rgba(255,190,180,0.6)', blur: 2.5 },
    });
    const r = randomFor(`storyleaves:${k}`);
    const rf = randomFor(`forms:s${k}`);
    const pool = [...s.tips, ...s.tips.filter((t) => t.tip)];
    const n = Math.round((30 + 60 * share) * (0.35 + 0.65 * m));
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
      const form = Math.floor(rf() * 3);
      if (behind) back.add(`l${color}`, leafOutline(x, y, size, ang, form), { fill: color });
      else plainFront.push({ look: { x, y, size, ang, color, node: sp.node, form, line: { color: 'rgba(160,220,190,0.2)', width: 0.6 } }, owner: id, behind, i });
    }
    mine.forEach((b, j) => {
      const { x, y, from, u, size } = seats[j];
      if (!hide.has(b.id)) front.push(...blossomOn(x, y, size, from));
      elements.push({ id: b.id, kind: 'blossom', x, y, size, owner: id, look: { x, y, size, ang: 0, node: s.limb.node ?? -1, limbU: u, hang: from } });
      HANG.set(b.id, { at: from, away: x >= from[0] ? -1 : 1, u, node: s.limb.node ?? -1, owner: id });
    });
  });

  // The front leaves: the newest flutter one by one, the rest are part of their branch's picture.
  const flutter: Flutter[] = [];
  const growing = new Set<string>();
  const share = Math.min(1, FLUTTER.MAX / Math.max(1, plainFront.length));
  for (const id of new Set(plainFront.map((l) => l.owner))) {
    const mine = plainFront.filter((l) => l.owner === id);
    const loose = Math.round(mine.length * share);
    const { crown } = layerOf(id);
    mine.forEach((l, i) => {
      const { x, y, size, ang, color = '#8FD3AE', form = 0, line: vein } = l.look;
      if (i >= mine.length - loose) {
        if (l.young) growing.add(`${id}:${l.i}`);
        flutter.push({ key: `${id}:${l.i}`, owner: id, x, y, size, ang, color, form, line: vein });
        return;
      }
      crown.add(`l${color}`, leafOutline(x, y, size, ang, form), { fill: color });
      crown.add('zhalf', leafHalf(x, y, size, ang, form), { fill: HALF_LIGHT });
      if (vein) crown.add(`zv${vein.color}`, veinPath(x, y, size, ang), { stroke: vein.color, width: vein.width });
    });
  }

  // Petals of reading days rest on low leaves.
  const low = clear(allTips).filter((t) => grownY(t.y) > 150);
  const petals = new Map<Owner, string>();
  for (const day of input.petals.slice(-8)) {
    if (!low.length || hide.has(`petal:${day}`)) continue;
    for (let i = 0; i < 3; i++) {
      const r = randomFor(`petal:${day}:${i}`);
      const s = low[Math.floor(r() * low.length)];
      petals.set(s.owner, `${petals.get(s.owner) ?? ''} ${ellipsePath(s.x + (r() - 0.5) * 8, s.y + 2 + r() * 4, 3, 1.7, r() * 3.1416)}`);
    }
  }
  petals.forEach((d, id) => layerOf(id).front.unshift({ d, fill: 'rgba(247,200,184,0.75)' }));

  // Fruit: next to its blossom, else in earned order on the nearest free branch end (a new one never moves an old one).
  const wood = PRAYERS.flatMap((q) => [grownOf[q].limb, ...grownOf[q].segs].map((b) => ({ b, owner: q as Owner })));
  // At a twig's end, or part of the way along it. Story branches lend theirs when the prayer limbs are full.
  const free = [...wood, ...storyWood]
    .flatMap(({ b, owner }) => [1, 0.85, 0.7, 0.55, 0.4, 0.25].map((u) => ({ b: u === 1 ? b : { ...b, c: partCurve(b.c, u) }, owner, extra: (u === 1 ? 0 : 7) + (owner.startsWith('s') ? 60 : 0) })))
    .filter(({ b, owner }) => inSight(b.c[2][0], b.c[2][1] + 14) && (!owner.startsWith('s') || flowers.every((q) => Math.hypot(q.x - b.c[2][0], q.y - b.c[2][1] - 15) > q.r + 6)));
  const hung: { x: number; y: number; r: number }[] = [];
  const STEM = 7.5;
  const onBlossom = new Map<string, number>();
  type Hung = { from: Pt; x: number; stem: number; node: number; owner: Owner; twig: Curve | null; limbU?: number };
  const sideOf = (b: Branch) => (b.c[2][0] >= b.c[0][0] ? 2.5 : -2.5);
  /** The best free twig for a fruit of this size near (wx, wy): never against another fruit if it can be helped. */
  const hang = (id: string, size: number, wx: number, wy: number, large = false): Hung => {
    let best: (typeof free)[number] | null = null;
    let bd = Infinity;
    let [stem, lean] = [STEM, 1];
    for (const w of free) {
      const [ex, ey] = w.b.c[2];
      for (const s of [STEM, STEM + 4, STEM + 8]) for (const bend of [1, -1, 3.6, -3.6]) {
        const [fx, fy] = [ex + sideOf(w.b) * bend, ey + s + size];
        const over = (list: { x: number; y: number; r: number }[], gap: number) => list.reduce((sum, o) => sum + Math.max(0, o.r + size + gap - Math.hypot(o.x - fx, o.y - fy)), 0);
        const crowd = over(hung, 1.5);
        // The large one is read as a whole: clear of the names on every side, and of as many flowers as it can be.
        const cut = large ? over(flowers, 0) * 2 + (behindName(fx, fy, zoom, size * 1.25 * zoom + 4) ? 300 : 0) : 0;
        const d = Math.hypot(ex - wx, grownY(ey) - wy) + w.extra + (s > STEM ? 4 : 0) + (bend === 1 ? 0 : 3 + Math.abs(bend)) + (crowd > 0 ? 200 + crowd * 40 : 0) + cut;
        if (d < bd) [bd, best, stem, lean] = [d, w, s, bend];
      }
    }
    const w = best ?? { ...wood[Math.floor(randomFor(id)() * wood.length)], extra: 0 };
    return { from: w.b.c[2], x: w.b.c[2][0] + sideOf(w.b) * lean, stem, node: w.b.node ?? -1, owner: w.owner, twig: w.b.c };
  };
  const put = (id: string, size: number, h: Hung, large = false) => {
    const y = h.from[1] + h.stem + size;
    elements.push({ id, kind: 'fruit', x: h.x, y, size, owner: h.owner, look: { x: h.x, y, size, ang: 0, node: h.node, hang: h.from, limbU: h.limbU } });
    // The large one lies over every branch.
    const list = large ? layerOf(h.owner).crest : layerOf(h.owner).front;
    // The end of its twig is drawn again over the leaves, so one sees what it hangs from.
    if (h.twig && !(large && hide.has(id))) {
      const [p0, , p2] = h.twig;
      const start = at(h.twig, Math.max(0, 1 - 13 / Math.max(13, Math.hypot(p2[0] - p0[0], p2[1] - p0[1]))));
      const from = h.from;
      list.push({ d: taper([[start.x, start.y], [(start.x + from[0]) / 2, (start.y + from[1]) / 2], from], 2.5, 1.9, 6), fill: { from: [start.x, start.y], to: from, colors: ['rgba(138,106,66,0)', '#8A6A42', '#8A6A42'] } });
    }
    if (!hide.has(id)) list.push(...(large ? khatmaOn : fruitOn)(h.x, y, size, h.from));
  };
  // The khatma's fruit has its place in the middle of the crown, kept free from the start: earning it moves nothing.
  const KHATMA: Pt[] = [[200, 158], [258, 116], [138, 126]];
  const khatmas = input.fruits.filter((q) => q.id.startsWith('khatma_'));
  const big = KHATMA_SIZE * (0.7 + 0.3 * m);
  KHATMA.forEach(([wx, wy], i) => {
    const h = hang(`khatma:${i}`, big, wx, wy, true);
    hung.push({ x: h.x, y: h.from[1] + h.stem + big * 1.25, r: big * 1.25 });
    if (khatmas[i]) put(`fruit:${khatmas[i].id}`, big, h, true);
  });
  // A juz has no fruit: it lights its piece of the roots.
  const others = input.fruits.filter((q) => juzOf(q.id) === null && !khatmas.slice(0, KHATMA.length).includes(q));
  others.forEach((fr, k) => {
    const id = `fruit:${fr.id}`;
    const large = fr.id.startsWith('khatma_');
    const size = large ? big : 6.6;
    const flower = fr.attachedTo ? HANG.get(fr.attachedTo) : undefined;
    let h: Hung;
    if (flower && fr.attachedTo) {
      // A story's fruit hangs from the wood its last flower grew on, on the free side.
      const n = onBlossom.get(fr.attachedTo) ?? 0;
      onBlossom.set(fr.attachedTo, n + 1);
      // Beside any fruit already there, on a longer stem where it is tight.
      let bd = Infinity;
      h = { from: flower.at, x: flower.at[0], stem: STEM, node: flower.node, owner: flower.owner, twig: null, limbU: flower.u };
      for (const s of [STEM, STEM + 6, STEM + 12]) for (const away of [flower.away, -flower.away]) {
        const x = flower.at[0] + away * (4 + n * size * 2.1);
        const crowd = hung.reduce((sum, o) => sum + Math.max(0, o.r * (o.r > 8 ? 1.5 : 1) + size + 1 - Math.hypot(o.x - x, o.y - flower.at[1] - s - size)), 0);
        const d = crowd * 10 + (s - STEM) * 0.5 + (away === flower.away ? 0 : 6);
        if (d < bd) [bd, h] = [d, { ...h, x, stem: s }];
      }
    } else {
      const rad = 0.32 + 0.62 * Math.sqrt((k + 0.5) / 40);
      h = hang(id, size, 196 + Math.cos(k * 2.39996) * 112 * rad, 150 + Math.sin(k * 2.39996) * 92 * rad, large);
    }
    hung.push({ x: h.x, y: h.from[1] + h.stem + size, r: size });
    put(id, size, h, large);
  });

  // A sapling: two small leaves at its top.
  if (total < 12 || !flutter.length) {
    flutter.push({ key: 'top:0', x: 196, y: Y(224), size: 17, ang: -2.35, color: '#6FC095', form: 0 });
    flutter.push({ key: 'top:1', x: 196, y: Y(224), size: 18, ang: -0.75, color: '#8FD3AE', form: 0 });
  }

  // Azkar, the last 7 of each: dew on low leaves, fireflies on high ones, each on a leaf with nothing over it.
  const solid = elements.flatMap((e) => {
    const mid = (r: number, half = 0) => [{ x: e.x + Math.cos(e.look?.ang ?? 0) * half, y: e.y + Math.sin(e.look?.ang ?? 0) * half, r }];
    if (e.kind === 'blossom') return mid(11 * e.size);
    if (e.kind === 'fruit') return mid(e.size + 2);
    if (e.kind === 'sunBlossom' || e.kind === 'lantern') return mid(8);
    if (e.kind === 'dried' || e.kind === 'wilting') return mid(16);
    if (e.kind === 'golden' || (e.kind === 'leaf' && e.look?.glow)) return mid(e.size * 0.5, e.size * 0.5);
    return [];
  });
  for (const e of limbEnds) solid.push({ x: e.x, y: e.y, r: 9 });
  const hosts = flutter.filter((l) => !growing.has(l.key));
  const seen = (x: number, y: number) => inSight(x, y) && !behindName(x, y, zoom, 6);
  const options = {
    dew: perchesFor('dew', hosts.length ? hosts : flutter, solid, seen, (y) => grownY(y) > 150),
    firefly: perchesFor('firefly', hosts.length ? hosts : flutter, solid, seen, (y) => grownY(y) <= 200),
  };
  const taken = new Map<string, number>();
  const near: Pt[] = [];
  const guests = [
    ...seatGuests('dew', input.dew.slice(-7).map((d) => `dew:${d}`), options.dew, taken, near),
    ...seatGuests('firefly', input.fireflies.slice(-7).map((d) => `firefly:${d}`), options.firefly, taken, near),
  ];
  const byKey = new Map(flutter.map((l) => [l.key, l]));
  for (const q of guests) {
    const l = byKey.get(q.leaf)!;
    const [x, y] = onLeaf(l, q.u, REST[q.kind]);
    elements.push({ id: q.id, kind: q.kind, x, y, size: 6, owner: l.owner, look: { x, y, size: 6, ang: 0, node: -1 } });
  }
  const roomFor = (kind: GuestKind) => {
    const keys = options[kind].map((h) => h.key);
    const empty = keys.filter((k) => !taken.has(k));
    return empty.length ? empty : keys;
  };
  const perches = { dew: roomFor('dew'), firefly: roomFor('firefly') };

  // The ripening bud ring on the next limb to wake (D35).
  if (input.ripening) {
    const { prayer, fill } = input.ripening;
    const tip = at(grownOf[prayer].limb.c, 1);
    const x = tip.x + Math.cos(tip.ang) * 5;
    const y = tip.y + Math.sin(tip.ang) * 5;
    const R = 11 * (0.65 + 0.35 * m);
    const { front } = layerOf(prayer);
    front.push({ d: circlePath(x, y, R), stroke: 'rgba(226,189,107,0.25)', width: 2 });
    if (fill > 0) front.push({ d: arcPath(x, y, R, fill), stroke: '#F0CF85', width: 2, glow: { color: 'rgba(255,214,130,0.9)', blur: 4 } });
  }

  const joint = buildTrunk(woody, wide * girth * 1.12, Y);

  // Lights of the crown, in the air.
  const rs = randomFor('spark');
  let sparks = '';
  for (let i = 0; i < Math.min(24, Math.floor(total / 30)); i++) sparks += ` ${sparklePath(90 + rs() * 230, 50 + rs() * 230, 1.5 + rs() * 2)}`;
  if (sparks) air.push({ d: sparks, fill: 'rgba(255,236,180,0.6)' });
  const rm = randomFor('motes');
  for (let i = 0; i < Math.min(34, Math.floor(total / 45)); i++) {
    const a = rm() * 6.283;
    const d = Math.sqrt(rm());
    const x = 205 + Math.cos(a) * (70 + 90 * g) * d * 1.1;
    const y = 165 + Math.sin(a) * (60 + 85 * g) * d * 1.1;
    const rad = 1.5 + rm() * 3.2;
    const gold = rm() < 0.6;
    if (!underPill(x, y)) air.push(...MOTE(x, y, rad, gold));
  }

  const trunkBack: Shape[] = [];
  if (total > 25) {
    const R = 70 + 120 * g;
    trunkBack.push({ d: circlePath(205, 170, R), fill: { center: [205, 170], radius: R, colors: [`rgba(160,240,190,${(0.05 + 0.2 * g).toFixed(3)})`, 'rgba(160,240,190,0)'] } });
  }
  const R = 50 + 70 * g;
  const innerLight: Shape[] =
    total < 40
      ? []
      : [{ d: circlePath(205, 180, R), fill: { center: [205, 180], radius: R, colors: [`rgba(255,226,160,${(0.08 + 0.22 * g).toFixed(3)})`, 'rgba(255,226,160,0.05)', 'rgba(255,226,160,0)'] } }];

  const roots = buildLivingRoots(input, g, girth, hide, { w: wide * girth * 1.12, sy, woody });
  // The id keeps its old form, so what a user has already seen does not play again.
  for (const q of input.fruits) {
    const n = juzOf(q.id);
    if (n === null) continue;
    const [x, y] = along(roots.juz[n - 1].pts, 0.5);
    elements.push({ id: `fruit:${q.id}`, kind: 'juz', x, y, size: 6 });
  }
  for (const h of roots.hairs) elements.push({ id: h.id, kind: 'readDay', x: h.pts[0][0][0], y: h.pts[0][0][1], size: 6 });

  const dawn = getScheme() === 'light';
  const tone = (s: Shape[]) => (dawn ? s.flatMap((q) => (isBark(q) ? [q] : forDawn([q]))) : s);
  const rankOf = (l: OwnerLayer) => (l.id.startsWith('s') ? 0 : l.awake ? 2 : 1);
  const owners = [...layers.values()]
    .map(({ layer, back, crown, front, crest, wilted }) => ({ ...layer, back: tone(back.shapes()), wood: tone(layer.wood), front: tone(crown.shapes()), top: tone([...front, ...wilted.shapes()]), crest: tone(crest) }))
    .sort((a, b) => rankOf(a) - rankOf(b));

  return {
    ground: buildGround(dawn),
    groundAlpha: 0.25 + 0.75 * g,
    roots: { ...roots, still: tone(roots.still) },
    trunkBack: tone(trunkBack),
    // The roots' upper ends run up over its foot.
    trunk: tone([...joint.trunk, ...roots.front, joint.warm]),
    innerLight: tone(innerLight),
    owners,
    flutter,
    air: tone(air),
    elements,
    guests: guests.filter((q) => !hide.has(q.id)),
    perches,
    scale,
    sy,
    m,
    girth,
    reveal,
  };
}

/** The branch a painted thing belongs to. */
export const branchOf = (e: LivingElement): Owner | undefined => e.owner ?? (e.look && e.look.node >= 0 ? ownerOf(e.look.node) : undefined);
