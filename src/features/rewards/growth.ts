/**
 * How the tree grows with deeds (the approved design, "نمو الشجرة"): one smooth curve for the whole
 * tree, one per prayer limb, and the branching of each limb. Every quantity never decreases as deeds
 * are added, so the tree never shrinks. Pure.
 */
import type { Prayer } from '@/features/prayer/types';

import { randomFor } from './rng';
import { at, partCurve, type Curve } from './shapes';

/** Tree space is the D2 mockup's; the renderer scales it. */
export const LIMBS: Record<Prayer, Curve> = {
  // Each prayer limb points at its own name on the ring (and stops short of it).
  fajr: [[202, 262], [240, 258], [262, 248]],
  dhuhr: [[196, 224], [206, 150], [198, 86]],
  asr: [[190, 238], [158, 192], [140, 136]],
  maghrib: [[190, 262], [156, 250], [127, 236]],
  // Higher than the mockup: a young (short) limb must not end under the Isha pill.
  isha: [[192, 292], [152, 276], [112, 292]],
};

/** Story branches grow in the gaps between the prayer limbs (design §٤١), in this order. */
export const STORY_LIMBS: Curve[] = [
  [[200, 244], [232, 214], [256, 162]], // between Fajr and Dhuhr, middle
  [[198, 232], [214, 186], [226, 116]], // beside Dhuhr, right
  [[202, 254], [244, 236], [282, 204]], // just above Fajr
  [[194, 230], [180, 180], [166, 116]], // between Dhuhr and Asr
  [[200, 238], [246, 210], [278, 168]], // between Fajr and Dhuhr, outer
  [[190, 250], [150, 226], [118, 196]], // between Asr and Maghrib
];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** The whole tree: size 30% → 100% (g over ~1000 deeds), wood green → bark (woody over ~150). */
export function growthOf(total: number) {
  const g = clamp01(Math.pow(total / 1000, 0.6));
  return { g, scale: 0.3 + 0.7 * g, woody: clamp01(Math.pow(total / 150, 0.7)), wide: 0.55 + 0.3 * clamp01(total / 500) }; // a slim trunk
}

/** One prayer's share of growth (0–1) after `n` leaves. */
export const limbGrowth = (n: number) => clamp01(Math.pow(n / 350, 0.6));
/** The share of the full limb curve that has grown. */
export const limbShare = (n: number) => 0.12 + 0.88 * limbGrowth(n);

/** Levels of branching: 0 none, 1 limb + first twigs … 4. Sleeping limbs stop at 2. */
export function levelsOf(n: number, awake: boolean): number {
  const l = n < 1 ? 0 : n < 12 ? 1 : n < 60 ? 2 : n < 200 ? 3 : 4;
  return awake ? l : Math.min(l, 2);
}

/** `node`: the skeleton node a branch ends at (for the growth motion; not used for drawing). */
export type Branch = { c: Curve; w0: number; w1: number; level: number; node?: number };

/** Limb width at the trunk: awake 4 → 9, sleeping 2.5 → 5 (slim: special by character, not thickness). */
export const limbWidth = (n: number, awake: boolean) => (awake ? 4 : 2.5) + (awake ? 5 : 2.5) * limbGrowth(n);

/** The limb itself (level 0) and its sub-branches. Presence depends on thresholds only upward. */
export function makeBranches(p: Prayer, n: number, awake: boolean): Branch[] {
  const share = limbShare(n);
  const grown = partCurve(LIMBS[p], share);
  const w0 = limbWidth(n, awake);
  const limb: Branch = { c: grown, w0, w1: w0 * 0.4, level: 0 };
  const out: Branch[] = [limb];
  const levels = levelsOf(n, awake);
  let parents = [limb];
  const widthOf = [w0, w0 * 0.3, 0, 0, 0];
  for (let lv = 1; lv <= levels; lv++) {
    widthOf[lv] = lv === 1 ? w0 * 0.3 : widthOf[lv - 1] * 0.6;
    const next: Branch[] = [];
    parents.forEach((parent, pi) => {
      const ts = lv === 1 && levels === 1 ? [0.5, 0.8] : [0.35, 0.58, 0.8];
      ts.forEach((t, k) => {
        const r = randomFor(`branch:${p}:${lv}:${pi}:${k}`);
        const a = at(parent.c, t);
        const side = r() < 0.5 ? -1 : 1;
        const ang = a.ang + side * (0.5 + r() * 0.5);
        const len = (16 + r() * 20) * Math.pow(0.78, lv - 1) * (0.55 + 0.45 * share);
        const end: [number, number] = [a.x + Math.cos(ang) * len, a.y + Math.sin(ang) * len];
        const mid: [number, number] = [a.x + Math.cos(ang - side * 0.25) * len * 0.55, a.y + Math.sin(ang - side * 0.25) * len * 0.55];
        const w = Math.max(widthOf[lv], 0.6);
        const b: Branch = { c: [[a.x, a.y], mid, end], w0: w, w1: Math.max(w * 0.3, 0.35), level: lv };
        out.push(b);
        next.push(b);
      });
    });
    parents = next;
  }
  return out;
}
