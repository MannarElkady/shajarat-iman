/**
 * The way a spark travels (design §٤١ب): roots → up the trunk → along the limb of whoever did the deed → to the new
 * element. A prayer's leaf follows its own limb (toward its name on the ring); anything else follows the nearest limb
 * or story branch. Pure; coordinates are the picture's (design pixels), given by `toScreen`.
 */
import { LIMBS, STORY_LIMBS } from './growth';
import { at, type Curve } from './shapes';

export type Pt = [number, number];
export type Route = { points: Pt[]; story: boolean };

const SAMPLES = 12;
/** Tree space: the trunk's foot and where the limbs fork. */
const FOOT: Pt = [196, 396];
const FORK: Pt = [196, 262];

const PRAYER_OF = /^leaf:[^:]+:(fajr|dhuhr|asr|maghrib|isha)$/;

export function routeFor(el: { id: string; x: number; y: number }, toScreen: (x: number, y: number) => Pt): Route {
  const own = PRAYER_OF.exec(el.id)?.[1] as keyof typeof LIMBS | undefined;
  const candidates: { c: Curve; story: boolean }[] = own
    ? [{ c: LIMBS[own], story: false }]
    : [...Object.values(LIMBS).map((c) => ({ c, story: false })), ...STORY_LIMBS.map((c) => ({ c, story: true }))];
  let best: { pts: Pt[]; story: boolean; d: number } | null = null;
  for (const { c, story } of candidates) {
    const pts = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const p = at(c, i / SAMPLES);
      return toScreen(p.x, p.y);
    });
    pts.forEach((p, i) => {
      const d = Math.hypot(p[0] - el.x, p[1] - el.y);
      if (!best || d < best.d) best = { pts: pts.slice(0, i + 1), story, d };
    });
  }
  const chosen = best as { pts: Pt[]; story: boolean } | null;
  const raw: Pt[] = [toScreen(...FOOT), toScreen(...FORK), ...(chosen?.pts ?? []), [el.x, el.y]];
  // Drop points that do not move the spark (it would stall for no reason).
  const points = raw.filter((p, i) => i === 0 || Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]) > 2);
  return { points: points.length > 1 ? points : [...points, [el.x, el.y + 1]], story: chosen?.story ?? false };
}
