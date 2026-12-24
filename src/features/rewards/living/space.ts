/** Where things are: tree space, the 390 × 790 picture, and the prayer names lying over it. Pure. */
import type { Prayer } from '@/features/prayer/types';

export type Pt = [number, number];

/** The mockup's frame: translate(195, groundY) · scale(unit) · translate(-195, -base). */
export const TREE = { cx: 195, groundY: 519, base: 376, unit: 1.25 };

/** Tree space → the picture, before the camera's zoom. */
export const toDesign = (x: number, y: number): Pt => [195 + (x - 195) * 1.25, 519 + (y - 376) * 1.25];

/** Where each prayer's name sits on the ring (`PrayerRing` CENTRES), on the screen. */
export const NAMES: Record<Prayer, Pt> = { fajr: [327, 358], dhuhr: [195, 130], asr: [74, 215], maghrib: [60, 344], isha: [136, 454] };

/** Is this place of the tree hidden behind a prayer's name at this zoom? `pad`: how far from a name's edge counts too. */
export function behindName(x: number, y: number, zoom: number, pad = 4) {
  const [dx, dy] = toDesign(x, y);
  const sx = 195 + (dx - 195) * zoom;
  const sy = 519 + (dy - 519) * zoom;
  return Object.values(NAMES).some(([cx, cy]) => {
    // A name is a pill: 100 × 46 with round ends.
    const ex = Math.max(0, Math.abs(sx - cx) - 27);
    return Math.hypot(ex, sy - cy) < 23 + pad;
  });
}

/** The grown trunk's half thickness at each height (tree space), foot to top. */
const TRUNK: Pt[] = [[395, 24], [383, 24], [374, 23], [360, 21], [340, 18.6], [318, 16.6], [296, 14.6], [274, 12.2], [256, 9.4], [240, 6.6], [228, 4.2], [214, 1.4]];
function trunkHalf(y: number) {
  const one = (q: number) => {
    const i = TRUNK.findIndex(([ty]) => ty <= q);
    if (i <= 0) return i === 0 ? TRUNK[0][1] : TRUNK[TRUNK.length - 1][1];
    const [[y0, a], [y1, b]] = [TRUNK[i - 1], TRUNK[i]];
    return a + ((b - a) * (y0 - q)) / (y0 - y1);
  };
  return (one(y - 5) + one(y) * 2 + one(y + 5)) / 4;
}
/** How far from x = 196 the grown trunk's surface is: `v` −1 left edge … 1 right edge. It leans and swells a little. */
export function trunkAt(v: number, y: number) {
  const lean = y > 262 ? 3.2 * Math.sin((Math.PI * (394 - y)) / 132) : 0;
  const lump = 1 + 0.055 * Math.sin(y * (v < 0 ? 0.085 : 0.066) + (v < 0 ? 0.6 : 2.4));
  return lean + v * trunkHalf(y) * lump;
}
/** The colour both the trunk's foot and the start of its roots have. */
export const FOOT_WOOD = '66,51,36';
