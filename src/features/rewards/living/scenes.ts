/**
 * The pictures of «ما ينتظرك»: every card has its own object (box 120 × 100, standing on y 88) and its own sky.
 * Objects only: no people. Made of the tree's own leaves, wood and flowers where they fit. Pure.
 */
import { circlePath, ellipsePath, sparklePath, type Paint, type Pt, type Shape } from '../shapes';
import { blossomArt, blossomOn, dropArt, fireflyArt, fruitOn, leafArt, wiltedArt } from './art';
import { leafOn, light, spark, spot, wayOf, wood } from './pictures';

export type SceneKind =
  | 'iftar' | 'eid' | 'suhoor' | 'fridayHour' | 'duha' | 'qiyam'
  | 'travel' | 'excused' | 'spell' | 'fast' | 'fastYesterday' | 'ramadanAsk' | 'qada'
  | 'azkarMorning' | 'azkarEvening' | 'hadith' | 'jumuah' | 'tomorrowFast' | 'occasion'
  | 'fastQada' | 'fastReview' | 'weekly' | 'invite' | 'season' | 'backup';

const GOLD = ['#FBE3A6', '#E0AE57', '#A87A34'];
const g = (x0: number, y0: number, x1: number, y1: number, ...colors: string[]) => ({ from: [x0, y0] as Pt, to: [x1, y1] as Pt, colors });
const r = (x: number, y: number, radius: number, ...colors: string[]) => ({ center: [x, y] as Pt, radius, colors });
const shade = (x: number, w: number, y = 89): Shape => ({ d: ellipsePath(x, y, w, 3.4), fill: 'rgba(10,16,12,0.32)' });

/** A crescent open to the right, `s` its radius. */
const crescentPath = (x: number, y: number, s: number) =>
  `M${x + s * 0.55} ${y - s * 0.84} C${x - s * 0.5} ${y - s * 1.3} ${x - s * 1.15} ${y - s * 0.4} ${x - s} ${y + s * 0.2} C${x - s * 0.8} ${y + s * 1.05} ${x + s * 0.2} ${y + s * 1.25} ${x + s * 0.72} ${y + s * 0.7} C${x - s * 0.1} ${y + s * 0.8} ${x - s * 0.55} ${y + s * 0.3} ${x - s * 0.5} ${y - s * 0.1} C${x - s * 0.45} ${y - s * 0.55} ${x} ${y - s * 0.85} ${x + s * 0.55} ${y - s * 0.84} Z`;
const crescent = (x: number, y: number, s: number): Shape[] => [light(x, y, s * 2.4, '255,226,150', 0.35), { d: crescentPath(x, y, s), fill: g(x - s, y - s, x + s, y + s, '#FFF0C0', '#E3B45F') }];
const stars = (list: [number, number, number][]): Shape[] => list.map(([x, y, s]) => ({ d: sparklePath(x, y, s), fill: '#FFF1C9' }));

/** A hanging or standing brass lantern: `s` 1 is 34 wide and 56 high, its ring at (x, y). `lit` 0–1. */
function lamp(x: number, y: number, s: number, lit: number): Shape[] {
  const p = (px: number, py: number) => `${(x + px * s).toFixed(1)} ${(y + py * s).toFixed(1)}`;
  const glass = lit > 0 ? r(x, y + 33 * s, 20 * s, '#FFF6D2', '#FFD37A', '#D98E32') : g(x - 12 * s, y, x + 12 * s, y + 50 * s, '#6F8A86', '#33504C');
  return [
    ...(lit ? [light(x, y + 33 * s, 46 * s, '255,206,110', 0.62 * lit)] : []),
    { d: circlePath(x, y + 3 * s, 3 * s), stroke: '#C9A25E', width: 1.5 * s },
    { d: `M${p(-3, 6)} C${p(-4, 11)} ${p(-13, 12)} ${p(-15, 19)} L${p(15, 19)} C${p(13, 12)} ${p(4, 11)} ${p(3, 6)} Z`, fill: g(x - 15 * s, y, x + 15 * s, y, ...GOLD) },
    { d: `M${p(-13, 20)} L${p(-10, 47)} L${p(10, 47)} L${p(13, 20)} Z`, fill: glass },
    ...(lit ? [{ d: `M${p(0, 25)} C${p(6, 32)} ${p(5, 40)} ${p(0, 41)} C${p(-5, 40)} ${p(-6, 32)} ${p(0, 25)} Z`, fill: 'rgba(255,255,255,0.85)' }] : []),
    { d: `M${p(-13, 20)} L${p(-10, 47)} M${p(-4.5, 20)} L${p(-3.5, 47)} M${p(4.5, 20)} L${p(3.5, 47)} M${p(13, 20)} L${p(10, 47)}`, stroke: '#A87A34', width: 1.4 * s },
    { d: `M${p(-15, 18)} L${p(15, 18)} L${p(15, 21)} L${p(-15, 21)} Z M${p(-12, 46)} L${p(12, 46)} L${p(14, 53)} L${p(-14, 53)} Z`, fill: g(x - 15 * s, y, x + 15 * s, y, ...GOLD) },
  ];
}

/** An open mushaf or book lying at (x, y), `s` 1 is 84 wide. */
function book(x: number, y: number, s: number, cover = '#2F6B52'): Shape[] {
  const p = (px: number, py: number) => `${(x + px * s).toFixed(1)} ${(y + py * s).toFixed(1)}`;
  const page = (k: number) => `M${p(0, 0)} C${p(10 * k, -9)} ${p(28 * k, -10)} ${p(39 * k, -5)} L${p(39 * k, 17)} C${p(28 * k, 12)} ${p(10 * k, 13)} ${p(0, 22)} Z`;
  const rows = [0, 1, 2].flatMap((i) => [-1, 1].map((k) => `M${p(8 * k, -1 + i * 5)} C${p(16 * k, -4 + i * 5)} ${p(26 * k, -5 + i * 5)} ${p((i === 2 ? 26 : 33) * k, -3.5 + i * 5)}`)).join(' ');
  return [
    { d: `M${p(-43, -3)} L${p(0, 4)} L${p(43, -3)} L${p(43, 21)} C${p(28, 16)} ${p(12, 17)} ${p(0, 26)} C${p(-12, 17)} ${p(-28, 16)} ${p(-43, 21)} Z`, fill: cover },
    { d: `${page(-1)} ${page(1)}`, fill: g(x, y - 10 * s, x, y + 22 * s, '#FFFBEF', '#EAD9B0'), stroke: '#C99B48', width: 0.6 },
    { d: rows, stroke: 'rgba(110,80,40,0.5)', width: 0.9 },
    { d: `M${p(0, 0)} L${p(0, 22)}`, stroke: 'rgba(110,74,42,0.6)', width: 1 },
  ];
}

/** A dome and its minaret standing on `y`; `wall` its colours, `lit` its windows. */
function mosque(x: number, y: number, s: number, wall: [string, string], lit: boolean): Shape[] {
  const p = (px: number, py: number) => `${(x + px * s).toFixed(1)} ${(y + py * s).toFixed(1)}`;
  const door = (px: number, w: number, h: number) => `M${p(px - w, 0)} L${p(px - w, -h * 0.6)} Q${p(px - w, -h * 0.85)} ${p(px, -h)} Q${p(px + w, -h * 0.85)} ${p(px + w, -h * 0.6)} L${p(px + w, 0)} Z`;
  const fill = g(x - 30 * s, y - 50 * s, x + 30 * s, y, wall[0], wall[1]);
  return [
    { d: `M${p(-26, 0)} L${p(-26, -24)} L${p(20, -24)} L${p(20, 0)} Z`, fill },
    { d: `M${p(-20, -24)} C${p(-27, -40)} ${p(-10, -48)} ${p(-3, -57)} C${p(4, -48)} ${p(21, -40)} ${p(14, -24)} Z`, fill },
    { d: `M${p(26, 0)} L${p(26, -56)} L${p(24.5, -56)} L${p(24.5, -60)} L${p(26.5, -60)} L${p(26.5, -68)} L${p(30, -77)} L${p(33.5, -68)} L${p(33.5, -60)} L${p(35.5, -60)} L${p(35.5, -56)} L${p(34, -56)} L${p(34, 0)} Z`, fill },
    { d: `M${p(-3, -57)} L${p(-3, -63)} M${p(30, -77)} L${p(30, -82)}`, stroke: '#E0AE57', width: 1.2 * s },
    { d: crescentPath(x - 3 * s, y - 66 * s, 3 * s), fill: '#E0AE57' },
    { d: `${door(-3, 6, 17)} ${door(-17, 3, 11)} ${door(11, 3, 11)}`, fill: lit ? '#FFD37A' : 'rgba(20,30,28,0.55)' },
    { d: `M${p(-26, -24)} L${p(20, -24)}`, stroke: 'rgba(255,236,185,0.5)', width: 1 * s },
  ];
}

const sun = (x: number, y: number, s: number, glow = 1): Shape[] => [light(x, y, s * 2.8, '255,206,110', 0.55 * glow), { d: circlePath(x, y, s), fill: r(x - s * 0.3, y - s * 0.3, s * 1.5, '#FFF6D2', '#FFD37A', '#E59A3C') }];

/** A glass bell with the person's tree in it. */
function bell(): Shape[] {
  const trunk = wayOf([[60, 78], [59, 66], [61, 54], [60, 44]], 5, 1.8);
  const [a, b] = [wayOf([[60, 62], [51, 55], [44, 50]], 2.6, 0.9, true), wayOf([[60, 56], [69, 49], [77, 46]], 2.6, 0.9, true)];
  return [
    shade(60, 38), light(60, 48, 42, '160,235,190', 0.3),
    ...wood(a), ...wood(b), ...wood(trunk),
    ...[[a, 1, -1, 15, 3], [a, 0.6, -1, 13, 2], [a, 0.7, 1, 12, 1], [b, 1, -1, 15, 3], [b, 0.6, -1, 13, 2], [b, 0.7, 1, 12, 1], [trunk, 1, -1, 16, 4], [trunk, 0.9, 1, 14, 2]].flatMap(([w, t, sd, size, tone]) => leafOn(w as typeof a, t as number, sd as number, size as number, tone as number, 0.7)),
    ...blossomArt(60, 41, 0.75),
    { d: 'M30 80 L30 46 C30 24 44 12 60 12 C76 12 90 24 90 46 L90 80 Z', fill: 'rgba(214,240,235,0.13)', stroke: 'rgba(226,246,240,0.7)', width: 1.4 },
    { d: 'M37 66 L37 46 C37 33 43 25 50 21', stroke: 'rgba(255,255,255,0.65)', width: 2.4 },
    { d: circlePath(60, 9.5, 3.4), fill: g(57, 6, 63, 13, ...GOLD) },
    { d: 'M24 80 L96 80 L93 89 L27 89 Z', fill: g(24, 80, 96, 80, '#8A6540', '#5C4028') },
    { d: 'M24 80 L96 80', stroke: 'rgba(255,226,170,0.6)', width: 1.2 },
  ];
}

/** On a day sky the pale lights turn to a deeper gold, and the glass gets an edge. */
const BY_DAY: Record<string, string> = {
  '#FFF0C0': '#EDB74E', '#E3B45F': '#B07A22', '#FFF1C9': '#CF942F', '#FFFFFF': '#F7D27A', '#F0CF85': '#C9912F',
  'rgba(226,246,240,0.7)': 'rgba(62,116,120,0.75)', 'rgba(255,255,255,0.65)': 'rgba(255,255,255,0.95)', 'rgba(214,240,235,0.13)': 'rgba(150,205,205,0.28)', 'rgba(200,214,226,0.16)': 'rgba(90,110,130,0.2)', 'rgba(255,224,150,0.75)': 'rgba(214,150,46,0.75)',
};
const byDay = (p: Paint | undefined): Paint | undefined => (typeof p === 'string' ? (BY_DAY[p] ?? p) : p && { ...p, colors: p.colors.map((c) => BY_DAY[c] ?? c) });

/** The object of a card, on its night or its day sky. */
export const motif = (kind: SceneKind, day = false): Shape[] => (day ? drawn(kind).map((s) => ({ ...s, fill: byDay(s.fill), stroke: byDay(s.stroke) })) : drawn(kind));

function drawn(kind: SceneKind): Shape[] {
  switch (kind) {
    case 'iftar':
      return [
        shade(58, 48), light(60, 60, 44, '255,196,110', 0.4),
        // The glass of water.
        { d: 'M80 42 L104 42 L100 88 L84 88 Z', fill: 'rgba(214,240,246,0.24)', stroke: 'rgba(232,250,255,0.75)', width: 1.2 },
        { d: 'M81.5 54 L102.5 54 L99.6 86.5 L84.4 86.5 Z', fill: g(82, 54, 100, 88, '#BDE9F4', '#5FB3C9') },
        { d: 'M85 58 L87.2 80', stroke: 'rgba(255,255,255,0.75)', width: 1.8 },
        // Dates in their bowl.
        ...([[24, 62, -0.4], [37, 60, 0.3], [50, 61, -0.2], [62, 63, 0.5], [31, 53, 0.4], [44, 51, -0.4], [56, 54, 0.2], [43, 43, 0.15]] as const).flatMap(([x, y, a]): Shape[] => [
          { d: ellipsePath(x, y, 8.6, 5.4, a), fill: r(x - 3, y - 3, 11, '#C57A3E', '#7C3F1C', '#4B230F') },
          { d: `M${x - 4} ${y - 2} Q${x} ${y - 4} ${x + 4} ${y - 2.4}`, stroke: 'rgba(255,220,170,0.6)', width: 1 },
        ]),
        { d: 'M11 63 L75 63 C74 78 62 86 54 88 L32 88 C24 86 12 78 11 63 Z', fill: g(11, 63, 75, 88, '#3F8A78', '#1E4F49') },
        { d: 'M11 63 L75 63 L74.4 67 L11.6 67 Z', fill: g(11, 63, 75, 63, ...GOLD) },
        { d: 'M20 74 L26 69.5 L32 74 L38 69.5 L44 74 L50 69.5 L56 74 L62 69.5 L67 73.5', stroke: '#F0CF85', width: 1.3 },
      ];
    case 'eid':
      return [
        ...crescent(60, 50, 22), ...stars([[72, 38, 6], [96, 22, 4], [22, 30, 4], [30, 66, 3], [100, 66, 3.4]]),
        { d: 'M2 10 Q30 26 60 12 Q90 26 118 10', stroke: '#C9A25E', width: 1.3 },
        ...([[14, 15.4, '#E58E7C'], [30, 18.4, '#F0CF85'], [46, 16, '#7CC9A0'], [74, 16, '#E58E7C'], [90, 18.4, '#F0CF85'], [106, 15.4, '#7CC9A0']] as const).map(([x, y, c]): Shape => ({ d: `M${x - 5} ${y - 1} L${x + 5} ${y - 1} L${x} ${y + 10} Z`, fill: c })),
        ...lamp(18, 34, 0.62, 1), ...lamp(103, 36, 0.62, 1), ...blossomArt(52, 86, 0.8), ...blossomArt(68, 88, 0.65),
      ];
    case 'suhoor':
      return [
        shade(60, 46), ...lamp(34, 34, 1, 1), ...stars([[96, 14, 4], [74, 24, 2.6], [108, 34, 2.6]]),
        { d: 'M66 66 L98 66 C98 80 92 88 82 88 C72 88 66 80 66 66 Z', fill: g(66, 66, 98, 88, '#F2E9D4', '#B9A27A') },
        { d: 'M98 69 C108 68 108 80 96 80', stroke: '#D9C49A', width: 3 },
        { d: ellipsePath(82, 66, 16, 3.4), fill: '#7A4A24', stroke: '#F7EED9', width: 1.2 },
        { d: 'M76 58 C72 52 80 48 76 41 M87 58 C83 52 91 48 87 41', stroke: 'rgba(255,250,235,0.6)', width: 1.8 },
        { d: 'M67 75 L97 75', stroke: '#3F8A78', width: 2 },
      ];
    case 'fridayHour':
      return [...sun(88, 58, 17, 1.2), ...mosque(48, 89, 0.98, ['#6E5A4C', '#3A2F33'], true), { d: 'M0 89 L120 89', stroke: 'rgba(255,206,130,0.6)', width: 1.4 }];
    case 'duha': {
      const twig = wayOf([[4, 84], [34, 76], [64, 80], [100, 70]], 5, 1.4);
      const rays = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; const at = (k: number) => `${(62 + Math.cos(a) * k).toFixed(1)} ${(36 + Math.sin(a) * k).toFixed(1)}`; return `M${at(24)} L${at(i % 2 ? 29 : 33)}`; }).join(' ');
      return [...sun(62, 36, 18, 1.1), { d: rays, stroke: '#FFDC8F', width: 2.4 }, ...leafOn(twig, 0.25, -1, 19, 1), ...leafOn(twig, 0.7, 1, 16, 1), ...wood(twig), ...leafOn(twig, 0.45, -1, 17, 3), ...leafOn(twig, 0.85, -1, 16, 2), ...leafOn(twig, 1, -1, 17, 4, 0.1), ...blossomArt(40, 72, 0.9)];
    }
    case 'qiyam':
      return [
        { d: 'M28 89 L28 42 C28 24 48 18 60 5 C72 18 92 24 92 42 L92 89 Z', fill: g(60, 5, 60, 89, '#132A52', '#2C5078'), stroke: g(28, 5, 92, 89, ...GOLD), width: 3 },
        ...crescent(66, 38, 9), ...stars([[46, 44, 3.6], [80, 56, 3], [50, 62, 2.4], [60, 24, 2.6]]),
        // The prayer rug under the window.
        { d: 'M32 76 L88 76 L104 94 L16 94 Z', fill: g(32, 76, 88, 94, '#9A3F3A', '#6E2A30') },
        { d: 'M37 79 L83 79 L95 91.5 L25 91.5 Z', stroke: '#F0CF85', width: 1.2 },
        { d: 'M50 91 L54 83 Q60 79 66 83 L70 91', stroke: '#F0CF85', width: 1.3 },
      ];
    case 'travel':
      return [
        { d: 'M4 84 L26 50 L43 66 L70 34 L95 64 L103 58 L116 84 Z', fill: g(60, 34, 60, 90, '#6F8F88', '#38564E') },
        { d: 'M70 34 L62 43.5 L68 46 L73 43 L79 45 Z M26 50 L22 56 L27 57 L31.5 55 Z', fill: 'rgba(255,250,235,0.8)' },
        { d: 'M0 86 C22 72 92 70 120 85 C112 99 14 100 0 86 Z', fill: g(0, 74, 0, 98, '#5C8C5C', '#2A4A38') },
        { d: 'M44 96 C44 90 74 88 70 82 C67 78 80 77 86 75.6 L89 76.4 C84 79 80 80 82 84 C86 90 74 91 74 96 Z', fill: '#E4CF9C' },
        { d: 'M88 28 C79 28 73 34.5 73 43 C73 55 88 73 88 73 C88 73 103 55 103 43 C103 34.5 97 28 88 28 Z', fill: g(73, 28, 103, 73, '#F2A48F', '#C75B4A'), stroke: '#FFE8D6', width: 1.4 },
        { d: circlePath(88, 43, 6), fill: '#FFF6E6' },
      ];
    case 'excused': {
      const a = wayOf([[60, 96], [58, 80], [61, 62], [60, 50]], 3.6, 1.8);
      return [light(60, 42, 46, '247,190,176', 0.4), ...leafOn(a, 0.2, -1, 24, 1, 1), ...leafOn(a, 0.35, 1, 24, 2, 1), ...wood(a), ...blossomArt(60, 38, 2.7), ...blossomOn(28, 66, 1, [58, 80]), ...blossomOn(93, 64, 1.1, [59, 76]), ...spark(18, 34, 1), ...spark(104, 28, 1.2)];
    }
    case 'spell': {
      const vine = wayOf([[12, 14], [46, 20], [80, 12], [116, 18]], 4.6, 1.8);
      return [...wood(vine), ...leafOn(vine, 0.2, 1, 17, 2), ...leafOn(vine, 0.8, 1, 18, 3), ...leafOn(vine, 0.35, -1, 13, 1), ...lamp(60, 19, 1.18, 0), ...leafArt(64, 74, 15, -0.7, { color: '#8FD3AE' })];
    }
    case 'fast':
      return [...lamp(60, 6, 1.5, 1), ...spark(20, 34, 1.3), ...spark(101, 52, 1.5), ...spark(28, 76, 1), ...spark(96, 20, 1)];
    case 'fastYesterday':
      return [...crescent(26, 26, 11), { d: 'M44 8 L116 8', stroke: '#8A7048', width: 3 }, ...lamp(60, 8, 1.05, 1), ...lamp(98, 8, 1.05, 0)];
    case 'ramadanAsk':
      return [
        ...crescent(68, 36, 20), ...stars([[24, 20, 4.4], [104, 22, 3], [38, 48, 2.6], [100, 54, 3.6]]),
        { d: 'M2 88 C24 66 48 70 66 79 C84 87 100 76 118 88 C98 97 22 98 2 88 Z', fill: g(0, 68, 0, 98, '#B98D55', '#6B4C2E') },
        { d: 'M8 82 C28 67 48 70 66 79', stroke: 'rgba(255,232,180,0.7)', width: 1.4 },
      ];
    case 'qada': {
      const main = wayOf([[118, 26], [84, 22], [48, 30], [8, 24]], 6, 1.8);
      const [a, b] = [spot(main, 0.3), spot(main, 0.7)];
      return [...leafOn(main, 0.12, -1, 15, 1), ...leafOn(main, 0.5, -1, 15, 2), ...wood(main), ...leafOn(main, 0.95, -1, 14, 3), ...wiltedArt(a.x, a.y + 2, 31, 1.75), light(b.x, b.y + 24, 30, '255,226,150', 0.42), ...leafArt(b.x, b.y + 2, 44, 1.45, { color: '#8FD3AE', vein: true, glow: true })];
    }
    case 'azkarMorning': {
      const twig = wayOf([[118, 88], [86, 78], [52, 80], [22, 68]], 4.6, 1.4);
      return [...sun(48, 54, 21, 1.2), ...leafOn(twig, 0.2, -1, 24, 1), ...leafOn(twig, 0.55, 1, 18, 1), ...wood(twig), ...leafOn(twig, 0.42, -1, 25, 3), ...leafOn(twig, 0.75, -1, 21, 2), ...leafOn(twig, 1, -1, 20, 4, 0.1), ...dropArt(80, 59, 3.6), ...dropArt(98, 66, 2.8), ...dropArt(32, 78, 3)];
    }
    case 'azkarEvening': {
      // Prayer beads laid in a loop, among fireflies.
      const n = 25;
      const beads = Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + 0.2 + ((Math.PI * 2 - 0.4) * i) / (n - 1); return [60 + Math.cos(a) * 35, 46 + Math.sin(a) * 29] as Pt; });
      return [
        light(60, 48, 46, '255,190,120', 0.28), { d: ellipsePath(60, 46, 35, 29), stroke: '#8A6540', width: 1 },
        ...beads.map(([x, y]): Shape => ({ d: circlePath(x, y, 4.3), fill: r(x - 1.3, y - 1.5, 5.6, '#FFE3AE', '#C9803F', '#6E3A1C') })),
        { d: circlePath(60, 77, 5), fill: r(58, 75, 7, ...GOLD) }, { d: 'M57.6 81 L62.4 81 L61.6 87 L58.4 87 Z', fill: '#E0AE57' },
        { d: 'M58 87 L54 98 M59.4 87 L58 99 M60.6 87 L62 99 M62 87 L66 98', stroke: '#C75B4A', width: 1.6 },
        ...fireflyArt(50, 42, 0.8, 1), ...fireflyArt(76, 54, 0.8, 1, -1), ...spark(104, 18, 1.4), ...spark(14, 78, 1.2),
      ];
    }
    case 'hadith':
      return [
        shade(58, 48), light(60, 54, 46, '255,224,160', 0.4), ...book(58, 62, 1.12, '#7A3B32'),
        // The reed pen and its ink.
        { d: 'M103 20 L107 22 L84 66 L80.5 69 L81 64 Z', fill: g(103, 20, 82, 68, '#D9B36C', '#7A5630') },
        { d: 'M84.4 60 L80.5 69 L87.6 62 Z', fill: '#2A1C12' },
        ...leafArt(20, 48, 18, -0.9, { color: '#6DBD92' }), ...leafArt(20, 48, 15, -2.1, { color: '#8FD3AE' }),
      ];
    case 'jumuah': {
      const rays = [-0.62, -0.3, 0, 0.3, 0.62].map((a) => `M${(60 + Math.sin(a) * 18).toFixed(1)} ${(52 - Math.cos(a) * 18).toFixed(1)} L${(60 + Math.sin(a) * 40).toFixed(1)} ${(52 - Math.cos(a) * 40).toFixed(1)}`).join(' ');
      return [
        shade(60, 40), light(60, 44, 50, '255,226,150', 0.55), { d: rays, stroke: 'rgba(255,224,150,0.75)', width: 2.4 },
        // The mushaf on its stand.
        { d: 'M28 91 L78 60 L83 66 L36 93 Z', fill: g(28, 60, 83, 93, '#A87A4A', '#5C3E22') },
        { d: 'M92 91 L42 60 L37 66 L84 93 Z', fill: g(92, 60, 37, 93, '#C2945C', '#6E4A2A') },
        ...book(60, 50, 1.02),
      ];
    }
    case 'tomorrowFast':
      return [
        shade(62, 40), ...crescent(24, 24, 11), ...stars([[104, 18, 3.4], [92, 34, 2.4]]),
        // The water jug, waiting for the evening.
        { d: 'M53 40 L75 40 L72 50 C88 56 92 70 84 82 C80 88 74 89 64 89 C54 89 48 88 44 82 C36 70 40 56 56 50 Z', fill: r(56, 60, 42, '#E8B184', '#B5683F', '#6E3821') },
        { d: ellipsePath(64, 40, 11.4, 3), fill: '#5C2E1B', stroke: '#F0C39C', width: 1.6 },
        { d: 'M74 45 C92 42 96 56 85 62', stroke: '#C27A4C', width: 4 },
        { d: 'M42.5 66 L52 61 L62 66 L72 61 L85.6 66', stroke: 'rgba(255,236,205,0.85)', width: 1.7 },
        { d: 'M50 58 C46 64 46 72 49 78', stroke: 'rgba(255,240,220,0.55)', width: 2.4 },
        ...leafArt(28, 88, 17, -0.5, { color: '#6DBD92' }), ...leafArt(28, 88, 14, -1.3, { color: '#8FD3AE' }),
      ];
    case 'occasion':
      return [
        light(60, 30, 58, '214,232,255', 0.42), { d: `${sparklePath(60, 28, 23)} ${sparklePath(60, 28, 10)}`, fill: r(60, 28, 22, '#FFFFFF', '#FFF0C0', '#F0CF85') },
        ...stars([[18, 18, 4], [30, 44, 3], [100, 16, 4.4], [92, 44, 3], [110, 58, 2.6], [10, 60, 2.6]]),
        { d: 'M4 92 L4 85 Q4 82 8 82 L14 82 L14 76 C14 68 22 66 25 61 C28 66 36 68 36 76 L36 82 L46 82 L46 72 C46 60 56 58 60 51 C64 58 74 60 74 72 L74 82 L84 82 L84 76 C84 68 92 66 95 61 C98 66 106 68 106 76 L106 82 L112 82 Q116 82 116 85 L116 92 Z', fill: g(0, 52, 0, 92, '#4A5F92', '#1E2C4E') },
        { d: circlePath(60, 74, 3), fill: '#FFD37A' }, { d: circlePath(25, 78, 2), fill: '#FFD37A' }, { d: circlePath(95, 78, 2), fill: '#FFD37A' },
      ];
    case 'fastQada': {
      const vine = wayOf([[2, 18], [38, 24], [82, 14], [118, 20]], 4.8, 1.8);
      return [...leafOn(vine, 0.1, -1, 13, 1), ...wood(vine), ...leafOn(vine, 0.36, -1, 14, 3), ...leafOn(vine, 0.88, -1, 14, 2), ...lamp(24, 21, 0.92, 1), ...lamp(60, 20, 0.92, 0), ...lamp(96, 16, 0.92, 0)];
    }
    case 'fastReview':
      return [
        // The month, from its first crescent to the full moon and back.
        ...[0, 1, 2, 3, 4].flatMap((i): Shape[] => {
          const a = Math.PI * (1.12 + i * 0.19), x = 60 + Math.cos(a) * 46, y = 78 + Math.sin(a) * 46, s = i === 2 ? 13 : i % 2 ? 9.5 : 7.5;
          if (i === 2) return [light(x, y, 30, '255,226,150', 0.45), { d: circlePath(x, y, s), fill: r(x - 4, y - 4, 18, '#FFF8DE', '#F0CF85', '#C99845') }, { d: `${circlePath(x + 4, y + 3, 2.4)} ${circlePath(x - 4, y + 4, 1.7)} ${circlePath(x + 1, y - 5, 1.5)}`, fill: 'rgba(150,104,40,0.32)' }];
          const k = i < 2 ? 1 : -1, w = i % 2 ? 0.1 : -0.55;
          return [{ d: circlePath(x, y, s), fill: 'rgba(200,214,226,0.16)' }, { d: `M${x} ${y - s} C${x + 1.33 * s * k} ${y - s} ${x + 1.33 * s * k} ${y + s} ${x} ${y + s} C${x - 1.33 * s * k * w} ${y + s} ${x - 1.33 * s * k * w} ${y - s} ${x} ${y - s} Z`, fill: '#F0CF85' }];
        }),
        shade(60, 26), ...lamp(60, 50, 0.72, 1),
      ];
    case 'weekly': {
      const arc = wayOf([[20, 84], [32, 52], [60, 38], [88, 52], [100, 84]], 4.4, 2);
      return [...wood(arc), ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => leafOn(arc, 0.04 + i * 0.153, -1, 21, i % 2 ? 3 : 2, 1.45, i === 6 ? { color: '#A6F0C6', glow: true } : {})), ...blossomArt(48, 76, 1), ...blossomArt(72, 78, 0.85), ...spark(60, 58, 1.2)];
    }
    case 'invite': {
      const stem = wayOf([[60, 86], [58, 70], [62, 54], [60, 42]], 4.6, 2.2);
      return [
        light(60, 46, 46, '180,245,205', 0.42),
        { d: 'M14 90 C26 78 42 82 60 79 C80 82 96 78 106 90 Z', fill: g(0, 78, 0, 92, '#7A5636', '#3E2A1A') },
        { d: 'M22 87 C34 80 46 84 58 81', stroke: 'rgba(255,220,165,0.45)', width: 1.4 },
        ...wood(stem), ...leafArt(60, 58, 36, -2.65, { color: '#6DBD92', vein: true }), ...leafArt(60, 52, 38, -0.5, { color: '#8FD3AE', vein: true }), ...leafArt(60, 44, 24, -1.6, { color: '#B9E8CB', glow: true }),
        ...spark(20, 44, 1.3), ...spark(102, 30, 1.4),
      ];
    }
    case 'season': {
      const trunk = wayOf([[60, 92], [57, 74], [62, 56], [60, 38]], 8, 3);
      const arms = [wayOf([[59, 66], [42, 56], [26, 52]], 4, 1.2, true), wayOf([[61, 58], [80, 48], [96, 46]], 4, 1.2, true), wayOf([[60, 46], [48, 32], [40, 18]], 3.4, 1, true), wayOf([[61, 42], [72, 28], [82, 18]], 3.4, 1, true)];
      const tint = ['#8FD3AE', '#E0AE57', '#B9E8CB', '#F2A48F'];
      return [
        shade(60, 30, 92), light(60, 42, 52, '255,214,150', 0.32), ...arms.flatMap((a) => wood(a)), ...wood(trunk),
        // Each bough in its own season.
        ...arms.flatMap((a, i) => [0.45, 0.7, 0.85, 1].flatMap((t, j) => leafOn(a, t, j % 2 ? 1 : -1, 17 - j, 3, t === 1 ? 0.1 : 0.9, { color: tint[i] }))),
        ...blossomArt(60, 30, 0.85), ...blossomArt(50, 24, 0.7), ...fruitOn(88, 64, 5, [86, 47]), ...leafArt(24, 88, 13, 0.2, { color: '#E0AE57' }),
      ];
    }
    case 'backup':
      return bell();
  }
}

export type Ground = 'stars' | 'hills' | 'dunes' | 'clouds' | 'none';
/** The sky of a card: its night colours, its day colours (light mode), its accent, and what is behind the object. */
export const SCENES: Record<SceneKind, { night: [string, string]; day: [string, string]; tint: string; ground: Ground }> = {
  iftar: { night: ['#4A2B33', '#8A4F2E'], day: ['#FAD9B4', '#F6E6C6'], tint: '#F2B277', ground: 'hills' },
  eid: { night: ['#1D3350', '#3F3C6A'], day: ['#DCE4F6', '#F6E7D8'], tint: '#F0CF85', ground: 'stars' },
  suhoor: { night: ['#0F1B3A', '#3C3B66'], day: ['#D5DBF0', '#EFE3EC'], tint: '#B7B9EE', ground: 'stars' },
  fridayHour: { night: ['#3A2A4C', '#A05A35'], day: ['#F3CFB0', '#FBE7C4'], tint: '#F4AE72', ground: 'hills' },
  duha: { night: ['#23506A', '#5C7A5C'], day: ['#CBE8F3', '#F7F0CE'], tint: '#FFDC8F', ground: 'clouds' },
  qiyam: { night: ['#0B1430', '#1D2B55'], day: ['#CBD5EE', '#E6E6F4'], tint: '#A9BEF5', ground: 'stars' },
  travel: { night: ['#1F4A5C', '#4B7A78'], day: ['#C9E6EC', '#EAF1DC'], tint: '#8FD6DE', ground: 'clouds' },
  excused: { night: ['#4A2A33', '#6E4148'], day: ['#F9DCD6', '#FBECE4'], tint: '#F4B6A8', ground: 'none' },
  spell: { night: ['#20332F', '#3A5148'], day: ['#DBE7DC', '#F0F0E0'], tint: '#A9C9B4', ground: 'none' },
  fast: { night: ['#3B2A1C', '#7A5424'], day: ['#FBE3B2', '#FAF0D4'], tint: '#F0CF85', ground: 'stars' },
  fastYesterday: { night: ['#2A2438', '#5A4634'], day: ['#EADFEA', '#F9ECCF'], tint: '#E3C08A', ground: 'stars' },
  ramadanAsk: { night: ['#14233F', '#6B4A4A'], day: ['#D6DDF0', '#F7DFC4'], tint: '#F5D79A', ground: 'dunes' },
  qada: { night: ['#17352C', '#2F5A45'], day: ['#D5EADB', '#F1F2DA'], tint: '#9BE3B8', ground: 'none' },
  azkarMorning: { night: ['#2E4A5A', '#A8713F'], day: ['#FFDDB0', '#FDF0C8'], tint: '#FFD28A', ground: 'hills' },
  azkarEvening: { night: ['#2B2246', '#6B3F4C'], day: ['#E6D8EE', '#F9DFD0'], tint: '#D9A9D8', ground: 'stars' },
  hadith: { night: ['#2F261C', '#54422C'], day: ['#F3E5C6', '#FAF4E2'], tint: '#DDBB82', ground: 'none' },
  jumuah: { night: ['#0F3A36', '#2B6A52'], day: ['#CDEBDD', '#F4F3D4'], tint: '#86DDB6', ground: 'none' },
  tomorrowFast: { night: ['#1C2A44', '#4A4458'], day: ['#DCE2F0', '#F6E8DA'], tint: '#E8B184', ground: 'stars' },
  occasion: { night: ['#0A1236', '#2A2F6E'], day: ['#CFD6F2', '#EDEAF8'], tint: '#C7D2FF', ground: 'stars' },
  fastQada: { night: ['#2C2B1E', '#554A2A'], day: ['#F3EBCB', '#F6F3E0'], tint: '#E2C57E', ground: 'none' },
  fastReview: { night: ['#18263A', '#33475C'], day: ['#D8E2EC', '#F2EEDC'], tint: '#BCD0E2', ground: 'stars' },
  weekly: { night: ['#1C4034', '#4C6A3E'], day: ['#D9EDCF', '#F6F4D2'], tint: '#B4E08C', ground: 'none' },
  invite: { night: ['#143A30', '#3C6B4A'], day: ['#CFEEDB', '#EFF6D8'], tint: '#A6F0C6', ground: 'none' },
  season: { night: ['#2A3F3A', '#7A5A3A'], day: ['#F6E3CC', '#E6F0D8'], tint: '#F2B98A', ground: 'clouds' },
  backup: { night: ['#1D3A44', '#2F5A5C'], day: ['#D2E9EA', '#EFF3E4'], tint: '#9FDCDC', ground: 'none' },
};

/** What lies behind the object, over the whole width of a card `w` × `h`. */
export function backdrop(ground: Ground, w: number, h: number, day = false): Shape[] {
  const ink = day ? '90,80,60' : '8,14,14';
  const hill = (y: number, swell: number, a: number): Shape => ({ d: `M0 ${y} C${w * 0.25} ${y - swell} ${w * 0.45} ${y + swell * 0.6} ${w * 0.65} ${y - swell * 0.3} S${w * 0.92} ${y - swell * 0.5} ${w} ${y} L${w} ${h} L0 ${h} Z`, fill: `rgba(${ink},${a})` });
  switch (ground) {
    case 'hills':
      return [hill(h * 0.74, h * 0.16, day ? 0.07 : 0.2), hill(h * 0.86, h * 0.1, day ? 0.09 : 0.26)];
    case 'dunes':
      return [hill(h * 0.8, h * 0.18, day ? 0.08 : 0.22)];
    case 'clouds':
      return ([[0.2, 0.28, 0.13], [0.52, 0.18, 0.1], [0.86, 0.34, 0.12]] as const).map(([x, y, s]) => ({ d: `${ellipsePath(w * x, h * y, w * s, h * 0.045)} ${ellipsePath(w * (x + 0.03), h * (y - 0.045), w * s * 0.55, h * 0.05)}`, fill: `rgba(255,255,255,${day ? 0.6 : 0.09})` }));
    case 'stars':
      return Array.from({ length: Math.round(w / 16) }, (_, i): Shape => ({ d: circlePath(((i * 61.8) % 100) * 0.01 * w, ((i * 37.3) % 88) * 0.01 * h + 3, i % 4 ? 0.7 : 1.1), fill: day ? 'rgba(120,96,48,0.35)' : `rgba(255,244,214,${i % 3 ? 0.4 : 0.7})` }));
    default:
      return [];
  }
}

/** 60 × `h`. The stem the cards of «ما ينتظرك» grow on, coming down from the branch. */
export function stem(h: number): Shape[] {
  const n = Math.max(2, Math.round(h / 90));
  const way = wayOf(Array.from({ length: n + 1 }, (_, i): Pt => [30 + (i % 2 ? 5 : -4), (h * i) / n]), 7, 3);
  const leaves = Array.from({ length: n * 2 }, (_, i) => leafOn(way, (i + 0.55) / (n * 2), i % 2 ? 1 : -1, i % 3 ? 19 : 23, 1 + (i % 3), 0.9)).flat();
  return [...leaves, ...wood(way)];
}
