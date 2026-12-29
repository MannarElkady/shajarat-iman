/**
 * Small pictures made of the living tree's own parts: the same wood, leaves, flowers and fruit wherever the app draws
 * them (cards, sheets, story, onboarding, widgets). Every picture has its own box, given above it. Pure.
 */
import { budPath, circlePath, ellipsePath, line, type Pt, type Shape } from '../shapes';
import { blossomArt, blossomOn, dewArt, fruitOn, khatmaOn, leafArt, wiltedArt } from './art';

type Spot = { x: number; y: number; ang: number; w: number };
const GREENS = ['#2F7256', '#4A9673', '#6DBD92', '#8FD3AE', '#B9E8CB'];
const f = (n: number) => n.toFixed(1);

/** A smooth way through `points`, with its thickness; a twig is widest where it leaves its branch. */
export function wayOf(points: Pt[], w0: number, w1: number, twig = false, steps = 12): Spot[] {
  const xy: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    for (let q = i ? 1 : 0; q <= steps; q++) {
      const t = q / steps;
      const on = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      xy.push([on(0), on(1)]);
    }
  }
  return xy.map(([x, y], i) => {
    const [p, n] = [xy[Math.max(0, i - 1)], xy[Math.min(xy.length - 1, i + 1)]];
    const t = i / (xy.length - 1);
    return { x, y, ang: Math.atan2(n[1] - p[1], n[0] - p[0]), w: (w0 + (w1 - w0) * t) * (1 + 0.07 * Math.sin(i * 0.9)) * (twig ? 1 + 0.9 * Math.exp(-t * 9) : 1) };
  });
}
export const spot = (way: Spot[], t: number) => way[Math.round(Math.max(0, Math.min(1, t)) * (way.length - 1))];
/** The way moved to its one side (−1) or the other (1). */
const side = (way: Spot[], k: (p: Spot) => number) => way.map((p) => ({ x: p.x - (Math.sin(p.ang) * p.w * k(p)) / 2, y: p.y + (Math.cos(p.ang) * p.w * k(p)) / 2 }));
/** −1 the lit upper edge … 1 the shaded lower edge, whichever way the wood runs; upright wood is lit from the left. */
const edge = (way: Spot[], k: number) => side(way, (p) => k * Math.max(-1, Math.min(1, Math.cos(p.ang) * 3 - 0.7 * Math.abs(Math.sin(p.ang)))));
const between = (a: { x: number; y: number }[], b: { x: number; y: number }[]) => `${line(a)} ${line([...b].reverse()).replace('M', 'L')} Z`;

/** Bark as on the tree: shaded below, lit above, with its grain. */
export function wood(way: Spot[], colors = ['#6E5638', '#8A7048', '#B0915F']): Shape[] {
  const [a, z] = [way[0], way[way.length - 1]];
  const grain = (k: number, from: number, to: number, wide: number) => {
    const part = edge(way, k).slice(Math.floor(way.length * from), Math.ceil(way.length * to));
    const h = (i: number) => wide * a.w * Math.sin((Math.PI * i) / (part.length - 1));
    return between(part.map((p, i) => ({ x: p.x, y: p.y - h(i) })), part.map((p, i) => ({ x: p.x, y: p.y + h(i) })));
  };
  const out: Shape[] = [
    { d: `${between(side(way, () => -1), side(way, () => 1))} ${circlePath(z.x, z.y, z.w / 2)}`, fill: { from: [a.x, a.y], to: [z.x, z.y], colors } },
    { d: between(edge(way, 0.3), edge(way, 1)), fill: 'rgba(30,18,8,0.34)' },
  ];
  if (a.w > 2.6)
    out.push(
      { d: `${grain(-0.1, 0.03, 0.55, 0.05)} ${grain(0.25, 0.25, 0.9, 0.05)}`, fill: 'rgba(30,18,8,0.4)' },
      { d: grain(-0.4, 0.1, 0.8, 0.05), fill: 'rgba(224,190,140,0.4)' },
    );
  out.push({ d: line(edge(way, -0.8)), stroke: 'rgba(255,236,185,0.42)', width: Math.max(0.35, a.w * 0.09) });
  return out;
}
/** A leaf on its short stalk. `side` −1 above the wood, 1 below; `lean` how far it turns from it. */
export function leafOn(way: Spot[], t: number, side: number, size: number, tone: number, lean = 0.8, o: Parameters<typeof leafArt>[4] = {}): Shape[] {
  const p = spot(way, t);
  const back = Math.cos(p.ang) >= 0 ? 1 : -1;
  const ang = p.ang + side * back * lean;
  const y = p.y + side * p.w * 0.3;
  const [x1, y1] = [p.x + Math.cos(ang) * size * 0.22, y + Math.sin(ang) * size * 0.22];
  return [{ d: `M${f(p.x)} ${f(y)} L${f(x1)} ${f(y1)}`, stroke: '#7F9A5E', width: Math.max(0.7, size * 0.06) }, ...leafArt(x1, y1, size, ang, { color: GREENS[tone], form: Math.round(t * 97) % 3, line: { color: 'rgba(222,246,230,0.36)', width: Math.max(0.4, size * 0.03) }, ...o })];
}
export const light = (x: number, y: number, r: number, rgb = '255,226,150', a = 0.6): Shape => ({ d: circlePath(x, y, r), fill: { center: [x, y], radius: r, colors: [`rgba(${rgb},${a})`, `rgba(${rgb},${a * 0.25})`, `rgba(${rgb},0)`] } });
export const spark = (x: number, y: number, r = 1.3): Shape[] => [light(x, y, r * 5, '255,226,150', 0.55), { d: circlePath(x, y, r), fill: '#FFF3C4' }];
/** The gold bud: a prayer whose time is now, as on the tree. */
function budArt(x: number, y: number, len: number, ang: number, lit = 1): Shape[] {
  const [c, s] = [Math.cos(ang), Math.sin(ang)];
  const o = (k: number): Pt => [x + c * len * k, y + s * len * k];
  return [
    ...(lit ? [light(...o(0.55), len * 0.85, '255,214,130', 0.6 * lit)] : []),
    { d: budPath(x, y, len, ang), fill: { center: [o(0.6)[0] - len * 0.1, o(0.6)[1] - len * 0.1], radius: len * 0.6, colors: lit ? ['#FFF3CC', '#F4CB72', '#C98F35'] : ['#9CC7AC', '#5E9478', '#3D6B56'] } },
    { d: `M${o(0.12).map(f).join(' ')} Q${f(o(0.5)[0] - s * len * 0.12)} ${f(o(0.5)[1] + c * len * 0.12)} ${o(0.92).map(f).join(' ')}`, stroke: lit ? 'rgba(150,92,24,0.45)' : 'rgba(20,50,38,0.45)', width: len * 0.035 },
    ...leafArt(x, y, len * 0.52, ang + 0.62, { color: '#4C8A5C' }),
    ...leafArt(x, y, len * 0.52, ang - 0.62, { color: '#5FB08A' }),
  ];
}
/** A leaf made up later: green again, with its gold vein. */
const golden = (x: number, y: number, size: number, ang: number) => leafArt(x, y, size, ang, { color: '#8FD3AE', vein: true, glow: true });

/** 366 × 118. The branch over every prayer card. `kind` 0 as usual, 1 warm (the way back), 2 with the new lit leaf. */
export function cardBranch(kind = 0): Shape[] {
  const main = wayOf([[374, 22], [312, 28], [262, 40], [206, 35], [152, 50], [102, 60], [60, 60]], 7.5, 1.5);
  const low = wayOf([[264, 40], [251, 51], [236, 61]], 3.2, 1, true);
  const high = wayOf([[178, 43], [172, 26], [186, 12]], 2.6, 0.9, true);
  return [
    light(262, 20, 110, kind === 1 ? '255,205,120' : '155,227,184', 0.2),
    ...leafOn(main, 0.12, -1, 23, 0, 0.7), ...leafOn(main, 0.3, 1, 24, 0, 0.6), ...leafOn(main, 0.55, -1, 22, 0, 0.5), ...leafOn(main, 0.78, 1, 20, 0, 0.7),
    ...leafOn(low, 0.5, 1, 17, 1, 0.9), ...leafOn(high, 0.45, -1, 15, 1, 0.9),
    ...wood(low), ...wood(high), ...wood(main),
    ...leafOn(main, 0.07, 1, 21, 1), ...leafOn(main, 0.2, 1, 17, 2, 1), ...leafOn(main, 0.26, -1, 20, 3, 0.9), ...leafOn(main, 0.46, 1, 20, 2, 0.9),
    ...leafOn(main, 0.66, -1, 18, 2, 0.8), ...leafOn(main, 0.72, 1, 15, 3, 1), ...leafOn(main, 0.88, -1, 16, 3, 0.7), ...leafOn(main, 0.92, 1, 14, 1, 0.7), ...leafOn(main, 1, 1, 15, 3, 0.1),
    ...leafOn(low, 0.75, -1, 14, 3, 0.8), ...leafOn(low, 1, 1, 14, 2, 0.5), ...leafOn(high, 0.7, 1, 13, 3, 0.9), ...leafOn(high, 1, -1, 14, 4, 0.1),
    ...blossomOn(286, 52, 1, [292, 33]), ...blossomOn(150, 57, 0.7, [156, 49]),
    ...dewArt(322, 20, 1.7), ...spark(120, 34), ...spark(306, 74, 1.1),
    ...(kind === 2 ? [light(108, 40, 34, '190,255,220', 0.55), ...golden(120, 60, 34, -2.45)] : []),
  ];
}

/** 260 × 68. The make-up list's own branch: one leaf for each missed prayer. `lives` 0 = wilted → 1 = green again. */
export function qadaBranch(lives: number[]): Shape[] {
  const main = wayOf([[266, 24], [210, 22], [150, 31], [88, 26], [24, 38]], 7, 1.6);
  const n = Math.min(6, lives.length);
  const at = (i: number) => 0.17 + (0.7 * (i + 0.5)) / Math.max(1, n);
  const out: Shape[] = [
    ...leafOn(main, 0.06, -1, 15, 1, 0.7), ...leafOn(main, 0.4, -1, 13, 1, 0.8), ...leafOn(main, 0.9, -1, 13, 2, 0.8),
    ...wood(main),
    ...leafOn(main, 0.1, 1, 13, 2, 0.8), ...leafOn(main, 0.66, -1, 13, 2, 0.8), ...leafOn(main, 1, 1, 14, 3, 0.1),
  ];
  for (let i = 0; i < n; i++) {
    const p = spot(main, at(i));
    const y = p.y + p.w * 0.35;
    if (lives[i] >= 1) out.push(light(p.x - 9, y + 13, 24, '255,226,150', 0.32), ...golden(p.x, y, 28, 2.2));
    else out.push(...wiltedArt(p.x, y, 26, 2.2, lives[i]));
  }
  return out;
}

export type Mark = 'wilted' | 'golden' | 'bud' | 'back' | 'new' | 'sunnah';
/** 48 × 48. One leaf for a row, a card's round picture or a notification. */
export function mark(kind: Mark): Shape[] {
  const twig = wayOf([[46, 13], [32, 10], [15, 13]], 3.6, 1.3);
  const stem = wayOf([[23, 47], [24, 36], [25, 25]], 3.4, 1.6);
  if (kind === 'wilted') return [...wood(twig), ...leafOn(twig, 1, -1, 9, 2, 0.1), ...wiltedArt(29, 12, 22, 2, 0)];
  if (kind === 'golden') return [...wood(twig), light(24, 26, 20, '255,226,150', 0.35), ...leafOn(twig, 1, -1, 9, 2, 0.1), ...golden(31, 12, 32, 2.05)];
  if (kind === 'bud') return [...wood(stem), ...leafOn(stem, 0.3, -1, 13, 2, 0.9), ...budArt(25, 29, 22, -1.5)];
  if (kind === 'back')
    return [light(24, 22, 22, '255,214,130', 0.42), ...wood(stem), ...wiltedArt(24, 34, 12, -2.6, 0), ...leafOn(stem, 0.7, 1, 17, 2, 1), ...golden(25, 27, 25, -1.9)];
  if (kind === 'new') return [light(24, 24, 24, '190,255,220', 0.5), ...golden(6, 35, 39, -0.55), ...dewArt(27, 18, 2)];
  return [...wood(stem), ...leafOn(stem, 0.3, -1, 13, 1, 0.9), ...leafOn(stem, 0.55, 1, 15, 2, 0.9), ...leafOn(stem, 1, -1, 19, 3, 0.35), ...leafOn(stem, 1, 1, 14, 4, 0.6)];
}

/** 340 × 150. The end of a story: a blossom for every part read, and a bud while parts remain. */
export function storyBranch(blooms: number, bud: boolean): Shape[] {
  const main = wayOf([[-6, 128], [70, 121], [150, 99], [220, 86], [312, 58]], 9, 1.8);
  const all = blooms + (bud ? 1 : 0);
  const at = (i: number) => (all === 1 ? 0.52 : 0.2 + (0.72 * i) / (all - 1));
  const s = all === 1 ? 2.5 : all > 5 ? 1.05 : 1.5;
  const out: Shape[] = [
    ...[[0.1, -1, 24, 0], [0.34, 1, 26, 0], [0.6, 1, 24, 0], [0.84, 1, 20, 1]].flatMap(([t, side, size, tone]) => leafOn(main, t, side, size, tone, 0.7)),
    ...wood(main),
    ...[[0.07, -1, 19, 2], [0.22, 1, 19, 3], [0.46, 1, 18, 2], [0.72, 1, 19, 3], [0.8, -1, 17, 2], [0.93, 1, 16, 3], [1, -1, 18, 3]].flatMap(([t, side, size, tone]) => leafOn(main, t, side, size, tone, t === 1 ? 0.15 : 0.85)),
  ];
  for (let i = 0; i < all; i++) {
    const p = spot(main, at(i));
    const h = all === 1 ? 32 : 24;
    if (i < blooms) out.push(...blossomOn(p.x + 6, p.y - h, s, [p.x, p.y - p.w * 0.3]));
    else {
      const twig = wayOf([[p.x, p.y], [p.x + 2, p.y - 8], [p.x + 5, p.y - 15]], 2.2, 1.2, true);
      out.push(...wood(twig), ...budArt(p.x + 5, p.y - 14, 17, -1.3, 0));
    }
  }
  return [...out, ...spark(250, 26), ...spark(110, 40, 1), ...spark(302, 104, 1)];
}

/** 30 × `h`. The branch beside the story's cards; pieces join because each starts and ends in the middle. */
export function rail(h: number, flip: boolean): Shape[] {
  const k = flip ? -1 : 1;
  const main = wayOf([[15, -4], [15, 0], [15 + 2.2, h * 0.25], [15, h * 0.5], [15 - 2.2, h * 0.75], [15, h], [15, h + 4]], 3.6, 3.6);
  const twig = wayOf([[16, 29], [15 + 4 * k, 25], [15 + 7 * k, 21]], 1.8, 1, true);
  return [...leafArt(16, 50, 14, k > 0 ? -2.5 : -0.64, { color: GREENS[1] }), ...wood(twig), ...wood(main, ['#8A7048', '#9C8054', '#8A7048']), ...budArt(15 + 7 * k, 22, 11, -Math.PI / 2 + 0.5 * k), ...leafArt(15, 57, 10, k > 0 ? 0.5 : 2.64, { color: GREENS[3] })];
}

/** 110 × 110. The fruit of an achievement; `khatma` its own pomegranate. */
export function memoryFruit(khatma = false): Shape[] {
  const twig = wayOf([[108, 12], [80, 13], [46, 20]], 5, 2);
  const s = 2.3;
  const big = (list: Shape[]) => list.map((q) => zoom(q, s));
  return [
    light(55, 62, 46, khatma ? '255,150,120' : '255,205,120', 0.4),
    ...leafOn(twig, 0.25, 1, 20, 0, 0.7), ...leafOn(twig, 0.9, 1, 20, 1, 0.5), ...big(khatma ? khatmaOn(55 / s, 67 / s, 10, [57 / s, 18 / s]) : fruitOn(55 / s, 68 / s, 10.5, [57 / s, 18 / s])),
    ...wood(twig), ...leafOn(twig, 0.55, -1, 15, 2, 0.8), ...leafOn(twig, 1, -1, 20, 3, 0.1),
  ];
}
/** Any drawing, larger. Only absolute commands. */
function zoom(q: Shape, k: number): Shape {
  const pt = ([x, y]: Pt): Pt => [x * k, y * k];
  const paint = (p: Shape['fill']) => (!p || typeof p === 'string' ? p : 'radius' in p ? { ...p, center: pt(p.center), radius: p.radius * k } : { ...p, from: pt(p.from), to: pt(p.to) });
  return { ...q, d: q.d.replace(/-?\d+(\.\d+)?/g, (n) => (Number(n) * k).toFixed(2)), fill: paint(q.fill), stroke: paint(q.stroke), width: q.width && q.width * k, glow: q.glow && { ...q.glow, blur: q.glow.blur * k } };
}
/** 44 × 44. */
export const memoryBlossom = (): Shape[] => blossomArt(22, 22, 1.75);

/** `w` × 40. A surah or the khatma: bare wood, green and in leaf as far as it was read. It blossoms at the end. */
export function vine(w: number, share: number): Shape[] {
  const wave = (from: number, to: number): Pt[] => {
    const n = Math.max(2, Math.ceil((to - from) / 24));
    return Array.from({ length: n + 1 }, (_, i): Pt => {
      const x = from + ((to - from) * i) / n;
      return [x, 22 + 4 * Math.sin(x / 26)];
    });
  };
  const end = w - 14;
  const to = 4 + (end - 4) * Math.max(0, Math.min(1, share));
  const out = wood(wayOf(wave(4, end), 3, 1.6, false, 5), ['#5D5040', '#5D5040', '#4D4438']);
  if (share <= 0) return [...out, ...budArt(6, 21, 10, -1.1, 0)];
  const green = wayOf(wave(4, Math.max(12, to)), 4.4, 2.2, false, 5);
  const n = Math.min(18, Math.floor((to - 8) / 17));
  const leaves = Array.from({ length: n }, (_, i) => leafOn(green, (i + 0.4) / n, i % 2 ? 1 : -1, 11 + ((i * 7) % 4), 1 + ((i * 5) % 3), 0.75)).flat();
  const tip = green[green.length - 1];
  return [...out, ...wood(green, ['#7B6A45', '#7FA05E', '#86C48C']), ...leaves, ...(share >= 1 ? blossomArt(tip.x + 2, tip.y - 1, 1.05) : budArt(tip.x - 1, tip.y, 13, tip.ang - 0.35))];
}

/** The story path: `points` in screen places, `done` of them reached. The rest waits as a thin bare shoot. */
export function journeyVine(points: Pt[], done: number): Shape[] {
  // From one stop to the next it leaves and arrives straight down, as a climbing stem does, with no corner.
  const swing = (list: Pt[]) =>
    list.flatMap((p, i): Pt[] => {
      if (!i) return [p];
      const q = list[i - 1];
      const mid = (q[1] + p[1]) / 2;
      return Array.from({ length: 24 }, (_, k): Pt => {
        const t = (k + 1) / 24;
        const u = 1 - t;
        return [u * u * u * q[0] + 3 * u * u * t * q[0] + 3 * u * t * t * p[0] + t * t * t * p[0], u * u * u * q[1] + 3 * u * u * t * mid + 3 * u * t * t * mid + t * t * t * p[1]];
      });
    });
  const out: Shape[] = [];
  if (points.length > done) out.push(...wood(wayOf(swing(points.slice(Math.max(0, done - 1))), 2.4, 1, false, 1), ['#5D5040', '#4D4438', '#3E4A44']));
  if (done < 2) return out;
  const way = wayOf(swing(points.slice(0, done)), 6.5, 3.4, false, 1);
  const n = (done - 1) * 5;
  const leaves = (front: boolean) => Array.from({ length: n }, (_, i) => (i % 2 === (front ? 1 : 0) ? leafOn(way, (i + 0.5) / n, i % 4 < 2 ? 1 : -1, 15 + ((i * 5) % 5), front ? 2 + (i % 2) : 1, 0.8) : [])).flat();
  return [...out, ...leaves(false), ...wood(way), ...leaves(true)];
}

/** 200 × 150. «قصة كل ليلة»: a bud, half open, then a blossom, over the open book, under the moon. */
export function nightStory(): Shape[] {
  const main = wayOf([[206, 60], [160, 50], [112, 58], [60, 50], [22, 62]], 6, 1.6);
  const page = (k: number) => `M100 118 C${100 + 14 * k} 108 ${100 + 36 * k} 107 ${100 + 50 * k} 112 L${100 + 50 * k} 138 C${100 + 36 * k} 133 ${100 + 14 * k} 134 100 143 Z`;
  const lines = [0, 1, 2].flatMap((i) => [-1, 1].map((k) => `M${100 + 11 * k} ${118.5 + i * 6} C${100 + 20 * k} ${115 + i * 6} ${100 + 32 * k} ${114 + i * 6} ${100 + (i === 2 ? 34 : 43) * k} ${115.5 + i * 6}`)).join(' ');
  const twig = wayOf([[60, 50], [55, 42], [52, 35]], 2, 1.1, true);
  return [
    light(178, 23, 21, '240,220,160', 0.45),
    { d: 'M184 10 C172 9 164 17 165 26 C166 35 175 40 184 36 C177 34 173 29 173 23 C173 17 177 12 184 10 Z', fill: { from: [166, 10], to: [182, 36], colors: ['#F7DE9A', '#D59A3C'] } },
    light(100, 104, 45, '255,214,130', 0.5),
    { d: 'M46 115 L100 122 L154 115 L154 142 C138 137 114 138 100 147 C86 138 62 137 46 142 Z', fill: '#6E4A2A' },
    { d: `${page(-1)} ${page(1)}`, fill: { from: [100, 106], to: [100, 143], colors: ['#FFFAEC', '#EAD9B0'] }, stroke: '#C99B48', width: 0.6 },
    { d: lines, stroke: 'rgba(120,88,44,0.5)', width: 1 },
    { d: 'M100 118 L100 143', stroke: 'rgba(110,74,42,0.6)', width: 1 },
    ...[[0.08, 1, 17, 0], [0.4, 1, 17, 0], [0.62, -1, 15, 1]].flatMap(([t, side, size, tone]) => leafOn(main, t, side, size, tone, 0.7)),
    ...wood(main), ...wood(twig),
    ...[[0.14, -1, 15, 2], [0.3, 1, 14, 3], [0.55, 1, 13, 2], [0.86, 1, 13, 3], [0.94, -1, 12, 2], [1, -1, 14, 3]].flatMap(([t, side, size, tone]) => leafOn(main, t, side, size, tone, t === 1 ? 0.1 : 0.9)),
    ...budArt(52, 36, 13, -1.8, 0.8), ...blossomOn(90, 35, 0.95, [93, 55], 1, 0.4), ...blossomOn(134, 25, 1.4, [137, 52]),
    ...spark(34, 26, 1), ...spark(84, 88, 0.9), ...spark(182, 86, 1),
  ];
}

/** 342 × 250. The place you pray from: a pin that grows out of the ground, with the first shoot in its window. */
export function placePin(): Shape[] {
  const shoot = wayOf([[171, 128], [170, 116], [171, 104]], 3.4, 1.8);
  const [l, r] = [wayOf([[170, 206], [130, 212], [84, 206], [46, 212]], 5, 0.8), wayOf([[172, 206], [214, 213], [262, 206], [298, 213]], 5, 0.8)];
  return [
    { d: ellipsePath(171, 206, 128, 22), fill: { center: [171, 200], radius: 128, colors: ['rgba(120,170,120,0.4)', 'rgba(70,120,90,0.16)', 'rgba(70,120,90,0)'] } },
    light(171, 106, 100, '255,214,130', 0.36),
    ...wood(l), ...wood(r),
    ...[[0.35, 26, 0], [0.62, 22, 1], [0.86, 17, 2]].flatMap(([t, size, tone]) => [...leafOn(l, t, -1, size, tone, 0.9), ...leafOn(r, t + 0.04, -1, size - 2, tone, 0.8), ...leafOn(r, t - 0.09, -1, size - 6, 3, 1.2), ...leafOn(l, t - 0.1, -1, size - 7, 3, 1.3)]),
    ...leafOn(l, 1, -1, 14, 3, 0.2), ...leafOn(r, 1, -1, 14, 3, 0.2),
    {
      d: 'M171 46 C138 46 114 70 114 102 C114 146 171 206 171 206 C171 206 228 146 228 102 C228 70 204 46 171 46 Z',
      fill: { center: [152, 76], radius: 120, colors: ['#3F7D62', '#24503E', '#123026'] },
      stroke: { from: [171, 46], to: [171, 206], colors: ['#FBE3A6', '#F0CF85', '#A87A34'] },
      width: 3,
      glow: { color: 'rgba(240,207,133,0.45)', blur: 9 },
    },
    { d: 'M128 84 C132 68 146 58 162 56', stroke: 'rgba(255,255,255,0.35)', width: 3 },
    { d: circlePath(171, 102, 34), fill: { center: [171, 110], radius: 36, colors: ['#2E5C6A', '#173A44', '#0C2024'] }, stroke: 'rgba(240,207,133,0.75)', width: 1.4 },
    { d: 'M141 118 Q171 108 201 118 A34 34 0 0 1 141 118 Z', fill: { from: [171, 112], to: [171, 136], colors: ['#4C7A50', '#24422E'] } },
    light(171, 96, 26, '255,226,150', 0.5),
    ...wood(shoot), ...leafArt(171, 106, 22, -2.5, { color: GREENS[2] }), ...golden(171, 105, 26, -0.75),
    ...blossomOn(92, 176, 0.9, [96, 207]), ...spark(60, 96, 1.6), ...spark(284, 118, 1.8), ...spark(246, 48, 1.4),
  ];
}

export type Prayed = 'on' | 'now' | 'qada' | 'up';
const dayWay = () => wayOf([[-6, 50], [60, 42], [120, 53], [180, 46], [240, 38], [306, 45]], 6.5, 6.5);
/** Where prayer `i` (Fajr first) sits across the 300 wide branch. */
export const daySlot = (i: number, rtl = true) => 30 + 60 * (rtl ? 4 - i : i);
/** 300 × 74. The widget's branch without its prayers. */
export const dayWood = (): Shape[] => wood(dayWay(), ['#6E5638', '#B0915F', '#6E5638']);
/** One prayer of the day on that branch. */
export function dayMark(i: number, state: Prayed, rtl = true): Shape[] {
  const p = spot(dayWay(), (6 + daySlot(i, rtl)) / 312);
  const y = p.y - 2.5;
  if (state === 'on') return [light(p.x + 2, y - 15, 21, '190,255,220', 0.4), ...leafArt(p.x, y, 15, -2.4, { color: GREENS[1] }), ...leafArt(p.x, y, 30, -1.2, { color: GREENS[3], line: { color: 'rgba(240,255,244,0.5)', width: 0.8 } })];
  if (state === 'now') return budArt(p.x, y + 1, 29, -Math.PI / 2);
  if (state === 'qada') return wiltedArt(p.x, p.y + 2, 17, 1.9, 0);
  return budArt(p.x, y + 1, 17, -Math.PI / 2, 0);
}
/** 300 × 74. The day's five prayers on the branch, first to last from the side it grows from (right in Arabic). */
export function dayBranch(states: Prayed[], rtl = true): Shape[] {
  return [...dayWood(), ...states.flatMap((s, i) => dayMark(i, s, rtl))];
}
