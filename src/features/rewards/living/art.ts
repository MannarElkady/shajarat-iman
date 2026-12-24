/**
 * How each single thing on the tree is painted. The resting picture and the motion both use these, so the last frame
 * of a motion and the picture that replaces it are the same drawing. Tree space. Pure.
 */
import { arcPath, at, circlePath, ellipsePath, line, partCurve, petalsPath, samples, sparklePath, taper, veinPath, type Curve, type Shape } from '../shapes';

const f = (n: number) => n.toFixed(1);

const BARK = new WeakSet<Shape>();
/** Bark is wood, not light: on the dawn paper it keeps its colours. */
export const bark = (s: Shape) => {
  BARK.add(s);
  return s;
};
export const isBark = (s: Shape) => BARK.has(s);

/** How full each of the three leaf shapes is. */
export const LEAF_FORMS = [0.36, 0.26, 0.44];

export function leafOutline(x: number, y: number, len: number, ang: number, form = 0): string {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const p = (px: number, py: number) => `${f(x + px * c - py * s)} ${f(y + px * s + py * c)}`;
  const k = len * LEAF_FORMS[form];
  return `M${p(0, 0)} Q${p(len * 0.5, -k)} ${p(len, 0)} Q${p(len * 0.5, k)} ${p(0, 0)} Z`;
}
/** The half of a leaf that catches the light. */
export function leafHalf(x: number, y: number, len: number, ang: number, form = 0): string {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const p = (px: number, py: number) => `${f(x + px * c - py * s)} ${f(y + px * s + py * c)}`;
  // The upper side, whichever way the leaf points.
  const k = len * LEAF_FORMS[form] * (c >= 0 ? -1 : 1);
  return `M${p(0, 0)} Q${p(len * 0.5, k)} ${p(len, 0)} Q${p(len * 0.55, k * 0.12)} ${p(0, 0)} Z`;
}

export const HALF_LIGHT = 'rgba(226,255,232,0.13)';

export type ArtOptions = { color?: string; form?: number; glow?: boolean; vein?: boolean; veinTo?: number; line?: { color: string; width: number }; ripe?: number; lit?: number };

export function leafArt(x: number, y: number, size: number, ang: number, o: ArtOptions = {}): Shape[] {
  const out: Shape[] = [
    { d: leafOutline(x, y, size, ang, o.form), fill: o.color ?? '#8FD3AE', glow: o.glow ? { color: 'rgba(170,255,200,0.9)', blur: 7 } : undefined },
    { d: leafHalf(x, y, size, ang, o.form), fill: HALF_LIGHT },
  ];
  if (o.vein) {
    const to = o.veinTo ?? 1;
    if (to > 0) out.push({ d: veinPath(x, y, size * to, ang), stroke: '#E2BD6B', width: size > 18 ? 1.8 : 1.1 });
  } else if (o.line) out.push({ d: veinPath(x, y, size, ang), stroke: o.line.color, width: o.line.width });
  return out;
}

const hexOf = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/**
 * A missed prayer's leaf (ذبلانة): faded, curled and hanging down from its stem. It stays so until the qada is made.
 * `life` 0 = wilted → 1 = green and lifted, exactly `leafArt`'s leaf, so the make-up motion ends on the painted leaf.
 */
export function wiltedArt(x: number, y: number, full: number, ang: number, life = 0, green = '#8FD3AE'): Shape[] {
  if (life >= 1) return leafArt(x, y, full, ang, { color: green });
  // Larger while it waits: it must be seen among the green ones.
  const size = full * (1 + 0.45 * (1 - life));
  // It hangs down the shorter way round.
  let turn = Math.PI / 2 - ang;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const a = ang + turn * 0.82 * (1 - life);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const p = (px: number, py: number) => `${f(x + px * c - py * s)} ${f(y + px * s + py * c)}`;
  // Curled: the tip bends to one side and the blade is narrow.
  const bend = size * 0.3 * (1 - life);
  const k = size * (0.24 + 0.12 * life);
  return [
    { d: `M${p(0, 0)} Q${p(size * 0.5, -k)} ${p(size * (0.9 + 0.1 * life), bend)} Q${p(size * 0.45, k + bend * 0.5)} ${p(0, 0)} Z`, fill: mixHex(hexOf('#C09A55'), hexOf(green), life), stroke: `rgba(58,42,22,${(0.8 * (1 - life)).toFixed(2)})`, width: 0.7 },
    { d: `M${p(size * 0.08, 0)} Q${p(size * 0.5, bend * 0.15)} ${p(size * 0.82, bend * 0.9)}`, stroke: `rgba(92,70,40,${(0.75 * (1 - life)).toFixed(2)})`, width: 0.8 },
  ];
}

/** A story's blossom. `open` 0 = a closed bud → 1 = five open petals with a warm heart. */
export function blossomArt(x: number, y: number, s: number, open = 1): Shape[] {
  const o = Math.max(0, Math.min(1, open));
  const p = s * (0.42 + 0.58 * o);
  const out: Shape[] = [
    { d: circlePath(x, y, 12 * s), fill: { center: [x, y], radius: 12 * s, colors: [`rgba(255,217,201,${(0.42 * o).toFixed(2)})`, 'rgba(255,217,201,0)'] } },
    // The green cup shows between the petals.
    { d: [0, 1, 2, 3, 4].map((i) => ellipsePath(x + Math.sin(i * 1.2566 + 0.628) * 5 * p, y - Math.cos(i * 1.2566 + 0.628) * 5 * p, 1.5 * s, 3.4 * s, i * 1.2566 + 0.628)).join(' '), fill: '#5FB08A' },
    { d: petalsPath(x, y, p), fill: { center: [x, y], radius: 11 * p, colors: ['#FFF1E8', '#F6C0AF', '#E59884'] }, stroke: 'rgba(176,92,80,0.5)', width: 0.4, glow: { color: 'rgba(247,190,170,0.55)', blur: 4 } },
  ];
  if (o < 0.5) return out;
  const k = s * (o - 0.5) * 2;
  const ends = [0, 1, 2, 3, 4].map((i): [number, number] => [x + Math.sin(i * 1.2566 + 0.628) * 4 * k, y - Math.cos(i * 1.2566 + 0.628) * 4 * k]);
  out.push(
    { d: ends.map(([ex, ey]) => `M${f(x)} ${f(y)} L${f(ex)} ${f(ey)}`).join(' '), stroke: 'rgba(214,150,84,0.8)', width: 0.4 * s },
    { d: ends.map(([ex, ey]) => circlePath(ex, ey, 0.75 * k)).join(' '), fill: '#E2BD6B' },
    { d: circlePath(x, y, 2 * k), fill: '#F2C66B' },
  );
  return out;
}

/** Where a stalk goes: out of the wood, then up to its flower or down to its fruit. */
function stalkCurve(from: [number, number], to: [number, number], hangs: boolean): Curve {
  return hangs ? [from, [to[0], from[1] - 0.5], to] : [from, [from[0] + (to[0] - from[0]) * 0.55, from[1] + (to[1] - from[1]) * 0.3 + 1.2], to];
}
function stalkArt(c: Curve, w: number): Shape[] {
  return [
    // It widens where it leaves the wood.
    { d: `${taper(c, w * 1.25, w * 0.75, 10)} ${ellipsePath(c[0][0], c[0][1], w * 0.95, w * 0.8, 0)}`, fill: { from: c[0], to: c[2], colors: ['#8A6A42', '#7FA05E', '#86C48C'] } },
    { d: line(samples(c, 8).map((q) => ({ x: q.x - w * 0.2, y: q.y - w * 0.15 }))), stroke: 'rgba(255,240,200,0.35)', width: 0.4 },
  ];
}
/** A blossom on its stalk. `from`: where the stalk leaves the branch. `grow` 0–1: the stalk; `open` 0–1: the flower. */
export function blossomOn(x: number, y: number, s: number, from: [number, number], grow = 1, open = 1): Shape[] {
  const c = partCurve(stalkCurve(from, [x, y], false), Math.max(0.05, grow));
  const mid = at(c, 0.45);
  const side = x >= from[0] ? 1 : -1;
  return [
    ...stalkArt(c, 1.9 * Math.min(1, s + 0.15)),
    ...(grow > 0.6 ? leafArt(mid.x, mid.y, 6.5 * Math.min(1, (grow - 0.6) / 0.4), mid.ang + side * 0.95, { color: '#78C69A' }) : []),
    ...blossomArt(c[2][0], c[2][1], s * (0.35 + 0.65 * Math.min(1, grow)), open),
  ];
}

const mixHex = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
/** A fruit; `ripe` 0 (green) → 1 (gold). It is drawn on its stem by `fruitOn`. */
export function fruitArt(x: number, y: number, size: number, ripe = 1): Shape[] {
  return [
    {
      d: circlePath(x, y, size),
      fill: {
        center: [x - size * 0.3, y - size * 0.3],
        radius: size * 1.2,
        colors: [mixHex([214, 244, 190], [255, 240, 194], ripe), mixHex([120, 182, 110], [242, 182, 90], ripe), mixHex([62, 118, 74], [185, 112, 44], ripe)],
      },
      glow: { color: `rgba(255,190,90,${(0.55 * ripe).toFixed(2)})`, blur: 5 },
    },
    { d: ellipsePath(x - size * 0.35, y - size * 0.4, size * 0.28, size * 0.18, -0.6), fill: 'rgba(255,252,235,0.75)' },
    { d: arcPath(x, y, size * 0.92, 0.3), stroke: 'rgba(255,240,200,0.35)', width: 0.8 },
  ];
}
/** A fruit hanging from the wood: twig, bent stem, green cap, fruit. `grow` 0–1: the stem first, then the fruit at its end. */
export function fruitOn(x: number, y: number, size: number, from: [number, number], grow = 1, ripe = 1): Shape[] {
  const stem = Math.min(1, grow / 0.4);
  const swell = Math.max(0, (grow - 0.3) / 0.7);
  const c = partCurve(stalkCurve(from, [x, y - size * 0.92], true), Math.max(0.05, stem));
  const [tx, ty] = c[2];
  const r = size * (0.22 + 0.78 * swell);
  const side = x >= from[0] ? 1 : -1;
  const cap = [-1.15, -0.55, 0, 0.55, 1.15].map((q) => ellipsePath(tx + Math.sin(q) * r * 0.3, ty + r * 0.1 - Math.cos(q) * r * 0.06, r * 0.13, r * 0.34, -q * 1.15)).join(' ');
  return [
    ...stalkArt(c, 1.5 + size * 0.09),
    ...(stem >= 1 ? leafArt(from[0], from[1], 8.5 * Math.min(1, swell * 2), side > 0 ? -0.5 : -2.64, { color: '#5FB08A' }) : []),
    ...(swell > 0 ? fruitArt(tx, ty + r * 0.92, r, ripe) : []),
    ...(swell > 0 ? [{ d: cap, fill: '#4C8A5C' }] : []),
  ];
}

/**
 * The fruit of a whole khatma: a ruby pomegranate with a gold crown. Nothing else on the tree is red or this large. `grow`, `ripe` as in `fruitOn`.
 */
export function khatmaOn(x: number, y: number, size: number, from: [number, number], grow = 1, ripe = 1): Shape[] {
  const stem = Math.min(1, grow / 0.4);
  const swell = Math.max(0, (grow - 0.3) / 0.7);
  const c = partCurve(stalkCurve(from, [x, y - size * 0.96], true), Math.max(0.05, stem));
  const [tx, ty] = c[2];
  const r = size * (0.2 + 0.8 * swell);
  const cy = ty + r * 0.96;
  const out: Shape[] = [...stalkArt(c, 3)];
  if (swell <= 0) return out;
  const p = (px: number, py: number) => `${f(tx + px * r)} ${f(cy + py * r)}`;
  const tone = (green: number[], ruby: number[]) => mixHex(green, ruby, ripe);
  // The crown at its foot flares out of a short neck: three points behind, two in front.
  const petal = (a: number, len: number, w: number) => {
    const [dx, dy] = [Math.sin(a), Math.cos(a)];
    const q = (along_: number, side: number) => p(dx * along_ + dy * side, 0.98 + dy * along_ - dx * side);
    return `M${q(0, -w)} Q${q(len * 0.55, -w * 1.35)} ${q(len, 0)} Q${q(len * 0.55, w * 1.35)} ${q(0, w)} Z`;
  };
  const behind = [-0.75, 0, 0.75].map((a) => petal(a, 0.62, 0.15)).join(' ');
  const inFront = [-0.36, 0.36].map((a) => petal(a, 0.56, 0.16)).join(' ');
  // Broad shoulders, five soft ribs, drawn in to the neck.
  const body = `M${p(0, -0.9)} C${p(0.3, -1.04)} ${p(0.78, -0.86)} ${p(0.98, -0.42)} C${p(1.2, 0.08)} ${p(0.98, 0.62)} ${p(0.52, 0.86)} C${p(0.36, 0.95)} ${p(0.24, 0.98)} ${p(0.22, 1.12)} L${p(-0.22, 1.12)} C${p(-0.24, 0.98)} ${p(-0.36, 0.95)} ${p(-0.52, 0.86)} C${p(-0.98, 0.62)} ${p(-1.2, 0.08)} ${p(-0.98, -0.42)} C${p(-0.78, -0.86)} ${p(-0.3, -1.04)} ${p(0, -0.9)} Z`;
  const ribs = [-0.72, -0.3, 0.3, 0.72].map((k) => `M${p(k * 0.22, -0.88)} C${p(k * 1.15, -0.55)} ${p(k * 1.3, 0.4)} ${p(k * 0.32, 0.96)}`).join(' ');
  const gold = (light: boolean) => ({ from: [tx, cy + r * 0.9] as [number, number], to: [tx, cy + r * 1.6] as [number, number], colors: light ? [tone([104, 150, 88], [196, 92, 48]), tone([160, 200, 128], [255, 216, 128])] : [tone([84, 124, 72], [146, 58, 36]), tone([130, 170, 104], [222, 160, 78])] });
  out.push(
    bark({ d: behind, fill: gold(false), glow: { color: `rgba(255,196,104,${(0.5 * ripe).toFixed(2)})`, blur: 5 } }),
    bark({
      d: body,
      fill: { center: [tx - r * 0.3, cy - r * 0.35], radius: r * 1.55, colors: [tone([190, 224, 160], [238, 104, 92]), tone([134, 186, 114], [208, 58, 66]), tone([92, 146, 86], [160, 30, 52]), tone([56, 104, 66], [98, 14, 38])] },
      glow: { color: `rgba(255,196,104,${(0.8 * ripe).toFixed(2)})`, blur: 7 },
    }),
    bark({ d: ribs, stroke: tone([60, 108, 66], [120, 18, 42]), width: r * 0.055, opacity: 0.55 }),
    bark({ d: `M${p(-0.66, -0.5)} C${p(-0.86, -0.2)} ${p(-0.88, 0.12)} ${p(-0.78, 0.36)}`, stroke: 'rgba(255,214,196,0.5)', width: r * 0.12 }),
    bark({ d: inFront, fill: gold(true), stroke: 'rgba(96,36,18,0.45)', width: 0.4 }),
  );
  // Two leaves on its stem.
  for (const [a, l] of [[-0.35, 13], [-2.75, 11]]) out.push(...leafArt(tx, ty - 1, l * Math.min(1, swell * 1.6), a, { color: '#5FB08A' }));
  return out;
}

/** Water on a leaf: a round bead, dark where the light goes in, bright where it comes out, with its shadow on the blade. */
export function dewArt(x: number, y: number, r = 3, glint = 0): Shape[] {
  const out: Shape[] = [
    { d: ellipsePath(x + r * 0.2, y + r * 0.42, r * 1.08, r * 0.86, 0), fill: 'rgba(6,34,28,0.5)' },
    {
      d: ellipsePath(x, y, r, r * 0.92, 0),
      fill: { center: [x + r * 0.3, y + r * 0.42], radius: r * 1.5, colors: ['#F2FFFF', '#A9E4EE', '#3F97A8'] },
      stroke: 'rgba(232,252,255,0.85)',
      width: 0.45,
    },
    { d: ellipsePath(x - r * 0.36, y - r * 0.38, r * 0.3, r * 0.2, -0.6), fill: '#FFFFFF' },
  ];
  if (glint > 0.02) out.push({ d: sparklePath(x - r * 0.36, y - r * 0.38, r * 2.1 * glint), fill: '#FFFFFF', glow: { color: 'rgba(205,245,255,0.9)', blur: 3 } });
  return out;
}
/** The same water hanging from a leaf's tip, or falling. (x, y) is its top. */
export function dropArt(x: number, y: number, r = 2.6): Shape[] {
  const p = (px: number, py: number) => `${f(x + px * r)} ${f(y + py * r)}`;
  return [
    {
      d: `M${p(0, 0)} C${p(0.25, 0.9)} ${p(1, 1.3)} ${p(1, 2.1)} C${p(1, 2.75)} ${p(0.55, 3.1)} ${p(0, 3.1)} C${p(-0.55, 3.1)} ${p(-1, 2.75)} ${p(-1, 2.1)} C${p(-1, 1.3)} ${p(-0.25, 0.9)} ${p(0, 0)} Z`,
      fill: { center: [x + r * 0.25, y + r * 2.4], radius: r * 1.9, colors: ['#F2FFFF', '#A9E4EE', '#4CA6B8'] },
      stroke: 'rgba(232,252,255,0.8)',
      width: 0.4,
    },
    { d: ellipsePath(x - r * 0.38, y + r * 1.8, r * 0.2, r * 0.36, 0.2), fill: '#FFFFFF' },
  ];
}

/**
 * A firefly standing at (x, y), looking right (`face` −1: left). `open` 0–1: its wings. `lit` 0–1: the lamp of its tail.
 */
export function fireflyArt(x: number, y: number, open = 0, lit = 1, face = 1): Shape[] {
  const at = (px: number, py: number): [number, number] => [x + px * face, y + py];
  const oval = (px: number, py: number, rx: number, ry: number, turn: number) => ellipsePath(...at(px, py), rx, ry, turn * face);
  // The wings are hinged on its back and lie along it when closed.
  const wing = (turn: number, len: number) => oval(0.7 - Math.cos(turn) * len, -2.5 - Math.sin(turn) * len, len, 1.15, turn);
  const [lx, ly] = at(-2.2, -1.6);
  const legs = [-0.4, 0.8, 1.8].map((q) => `M${at(q, -1.4).map(f).join(' ')} L${at(q + 0.3, 0).map(f).join(' ')}`).join(' ');
  const feelers = `M${at(3.2, -2.4).map(f).join(' ')} L${at(4.6, -4).map(f).join(' ')} M${at(3.4, -2.1).map(f).join(' ')} L${at(5.1, -3.1).map(f).join(' ')}`;
  return [
    { d: circlePath(lx, ly, 11), fill: { center: [lx, ly], radius: 11, colors: [`rgba(255,226,140,${(0.8 * lit).toFixed(2)})`, `rgba(255,226,140,${(0.24 * lit).toFixed(2)})`, 'rgba(255,226,140,0)'] } },
    { d: `${legs} ${feelers}`, stroke: '#6B4E2C', width: 0.5 },
    { d: oval(-2.2, -1.6, 2.7, 1.6, -0.08), fill: { center: [lx, ly], radius: 2.8, colors: ['#FFFDE8', '#FFE27A', '#E9A93A'] }, glow: { color: `rgba(255,226,140,${lit.toFixed(2)})`, blur: 5 } },
    { d: oval(0.9, -1.9, 1.7, 1.35, 0), fill: '#5A3E22', stroke: 'rgba(240,207,133,0.6)', width: 0.35 },
    { d: circlePath(...at(2.7, -2), 1.05), fill: '#7A5530' },
    { d: `${wing(0.12 + open * 0.75, 2.9)} ${wing(0.2 + open * 1.25, 2.7)}`, fill: 'rgba(236,246,255,0.42)', stroke: 'rgba(255,255,255,0.6)', width: 0.3 },
  ];
}

/** Duha: eight warm rays around a small sun, at the end of a twig. */
export function sunArt(x: number, y: number): Shape[] {
  const rays = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ellipsePath(x + Math.cos(i * 0.7854) * 3.6, y + Math.sin(i * 0.7854) * 3.6, 2.4, 1, i * 0.7854)).join(' ');
  return [
    { d: rays, fill: '#FFD98A', stroke: 'rgba(150,96,30,0.45)', width: 0.3, glow: { color: 'rgba(255,214,130,0.45)', blur: 2.5 } },
    { d: circlePath(x, y, 2.1), fill: { center: [x, y], radius: 2.1, colors: ['#FFF6D8', '#F2B65A'] } },
  ];
}
/** Qiyam: a cold star. */
export const starArt = (x: number, y: number): Shape[] => [
  { d: circlePath(x, y, 8), fill: { center: [x, y], radius: 8, colors: ['rgba(207,232,255,0.45)', 'rgba(207,232,255,0)'] } },
  { d: sparklePath(x, y, 6), fill: '#CFE8FF' },
];
/** Fasting: a lantern hanging `9` under the twig it is tied to. `lit` 0–1. */
export const lanternArt = (x: number, y: number, lit = 1): Shape[] => [
  { d: `M${f(x)} ${f(y - 9)} L${f(x)} ${f(y - 5)}`, stroke: '#C9A25E', width: 0.9 },
  {
    d: `M${f(x - 3.2)} ${f(y - 5)} h6.4 v9 l-3.2 3 l-3.2 -3 z`,
    fill: lit < 1 ? mixHex([110, 88, 48], [244, 200, 96], lit) : '#F4C860',
    glow: { color: `rgba(255,231,168,${(0.85 * lit).toFixed(2)})`, blur: 5 },
  },
  { d: `M${f(x - 1.6)} ${f(y - 3)} h3.2 v5.5 l-1.6 1.6 l-1.6 -1.6 z`, fill: lit < 1 ? mixHex([140, 116, 70], [255, 243, 209], lit) : '#FFF3D1' },
];
