/**
 * The way a spark travels (design §٤٩): from the trunk's foot straight up to where the doer's limb starts, then along
 * the wood the picture really paints — the limb's own curve, then the side branches node by node — to the very spot
 * where the new thing is painted. `split` is the first point on wood that is new since the previous picture (the spark
 * rides it as it grows), and `fresh` is that new wood, to be drawn out. Elements without a painted look (older data)
 * keep the old way along the nearest design curve. Pure; coordinates are the picture's (design pixels), via `toScreen`.
 */
import { LIMBS, STORY_LIMBS } from './growth';
import { at, type Curve } from './shapes';
import { freshWood, ownerOf, woodTo } from './skeleton';
import type { Look } from './tree';

export type Pt = [number, number];
export type Route = {
  points: Pt[];
  story: boolean;
  /** Index of the first point on new wood (the last point when no wood is new). */
  split: number;
  /** New wood, drawn out as the spark reaches it (empty when nothing new grew on this limb). */
  fresh: Pt[][];
  /** Where the new thing is painted. */
  end: Pt;
};

const SAMPLES = 12;
/** Tree space: the trunk's foot and where the limbs fork (the old way only). */
const FOOT: Pt = [196, 396];
const FORK: Pt = [196, 262];

const PRAYER_OF = /^leaf:[^:]+:(fajr|dhuhr|asr|maghrib|isha)$/;

/** Drops points that do not move the spark (it would stall), keeping `split` on the same place and the exact end. */
function tidy(raw: Pt[], split: number): { points: Pt[]; split: number } {
  const points: Pt[] = [];
  let s = -1;
  raw.forEach((p, i) => {
    const prev = points[points.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 2) points.push(p);
    else if (i === raw.length - 1 && points.length > 1) points[points.length - 1] = p;
    if (i === split) s = points.length - 1;
  });
  if (points.length < 2) points.push([points[0][0], points[0][1] + 1]);
  return { points, split: Math.max(1, s < 0 ? points.length - 1 : s) };
}

/**
 * `before` / `now`: how many skeleton nodes each owner showed on the previous picture and shows now
 * (`TreeModel.reveal`); without `before` all wood counts as old. `withFresh`: also return the new wood.
 */
export function routeFor(
  el: { id: string; x: number; y: number; look?: Look },
  toScreen: (x: number, y: number) => Pt,
  before?: Record<string, number>,
  now?: Record<string, number>,
  withFresh = true,
): Route {
  const look = el.look;
  if (!look || look.node < 0) return designRoute(el, toScreen);
  const owner = ownerOf(look.node);
  // A branch the previous picture did not have at all grows from nothing.
  const had = before ? (before[owner] ?? 0) : undefined;
  let wood: Pt[];
  let split: number;
  if (look.limbU !== undefined) {
    // It sits on the limb itself: along the limb's curve to that point.
    const c: Curve = owner.startsWith('s') ? STORY_LIMBS[Number(owner.slice(1))] : LIMBS[owner as keyof typeof LIMBS];
    const n = Math.max(1, Math.ceil(look.limbU * 40));
    wood = Array.from({ length: n + 1 }, (_, s): Pt => {
      const q = at(c, (look.limbU as number) * (s / n));
      return [q.x, q.y];
    });
    split = wood.length - 1;
  } else {
    ({ pts: wood, split } = woodTo(look.node, had ?? Infinity));
  }
  const tail: Pt[] = [...(look.hang ? [look.hang] : []), [look.x, look.y]];
  const raw: Pt[] = [FOOT, [FOOT[0], wood[0][1]], ...wood, ...tail].map(([x, y]) => toScreen(x, y));
  const { points, split: s } = tidy(raw, split + 2);
  const fresh = withFresh && had !== undefined && now?.[owner] !== undefined ? freshWood(owner, had, now[owner]).map((seg) => seg.map(([x, y]) => toScreen(x, y))) : [];
  return { points, story: owner.startsWith('s'), split: fresh.length ? s : points.length - 1, fresh, end: toScreen(look.x, look.y) };
}

/** The old way (no painted look): along the doer's limb, or the nearest limb or story branch. `el` is in screen space. */
function designRoute(el: { id: string; x: number; y: number }, toScreen: (x: number, y: number) => Pt): Route {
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
  const { points } = tidy(raw, raw.length - 1);
  return { points, story: chosen?.story ?? false, split: points.length - 1, fresh: [], end: [el.x, el.y] };
}
