/**
 * Azkar on the tree. A dew drop and a firefly are guests of a leaf: they sit on it, dip it with their weight and move
 * with it. They are never put on wood, fruit or air. Tree space. Pure.
 */
import type { Owner } from '../crown';
import { randomFor } from '../rng';
import { LEAF_FORMS } from './art';
import type { Pt } from './space';

export type GuestKind = 'dew' | 'firefly';
/** `u`: how far along its leaf it sits, 0 stem – 1 tip. */
export type Guest = { id: string; kind: GuestKind; leaf: string; u: number };
/** `dip`: degrees the leaf hangs lower. `swell`: how much larger it is (a wet leaf stands out). */
export type LeafPose = { dip: number; swell: number };
export type Host = { key: string; owner?: Owner; x: number; y: number; size: number; ang: number; form: number };
type Round = { x: number; y: number; r: number };

/** How a leaf rests under its guest. */
export const REST: Record<GuestKind, LeafPose> = { dew: { dip: 7, swell: 1.35 }, firefly: { dip: 4, swell: 1.2 } };
/** Where guests sit; the second and third are for a sapling, whose few leaves are shared. */
export const SEATS: Record<GuestKind, number[]> = { dew: [0.56, 0.3, 0.8], firefly: [0.72, 0.42] };

/** The leaf's angle in its pose; it always dips towards the ground. */
export function hostAngle(l: { ang: number }, dip: number) {
  'worklet';
  return l.ang + ((Math.cos(l.ang) >= 0 ? 1 : -1) * dip * Math.PI) / 180;
}
/** The point at `u` along the leaf's middle. `extra`: its flutter now, in radians. */
export function onLeaf(l: { x: number; y: number; size: number; ang: number }, u: number, pose: LeafPose, extra = 0): Pt {
  'worklet';
  const a = hostAngle(l, pose.dip) + extra;
  const d = l.size * pose.swell * u;
  return [l.x + Math.cos(a) * d, l.y + Math.sin(a) * d];
}
/** A drop's radius: it fits inside the blade where it sits. */
export function beadRadius(l: { size: number; form: number }, u: number, swell = REST.dew.swell) {
  'worklet';
  const half = 2 * u * (1 - u) * l.size * swell * LEAF_FORMS[l.form];
  return Math.min(3.6, Math.max(1.7, half * 0.92));
}
/** Is the point on this leaf's blade? */
export function covers(l: Host, [x, y]: Pt, swell = 1) {
  const [c, s] = [Math.cos(l.ang), Math.sin(l.ang)];
  const [dx, dy] = [x - l.x, y - l.y];
  const len = l.size * swell;
  const u = (dx * c + dy * s) / len;
  if (u <= 0 || u >= 1) return false;
  return Math.abs(dy * c - dx * s) < 2 * u * (1 - u) * len * LEAF_FORMS[l.form];
}

/**
 * The leaves a guest may sit on; a rule is loosened only when it leaves too few.
 * Always: a leaf in sight. Then: nothing over it, wide and flat enough to hold water, at the right height.
 */
export function perchesFor(kind: GuestKind, hosts: Host[], solid: Round[], inSight: (x: number, y: number) => boolean, height: (y: number) => boolean, want = 24): Host[] {
  const spot = (h: Host) => onLeaf(h, SEATS[kind][0], REST[kind]);
  const seen = hosts.filter((h) => inSight(...spot(h)));
  const open = seen.filter((h) => {
    const [x, y] = spot(h);
    return !solid.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 3);
  });
  const top = open.filter((h) => {
    const p = spot(h);
    const mine = hosts.indexOf(h);
    return !hosts.some((o, i) => (i > mine || o.owner !== h.owner) && o !== h && covers(o, p));
  });
  const flat = top.filter((h) => h.size >= 11.5 && LEAF_FORMS[h.form] > 0.3 && Math.abs(Math.sin(h.ang)) < 0.85);
  const right = flat.filter((h) => height(spot(h)[1]));
  // Height and shape give way for the sake of room; a flower or a fruit is sat on only when there is nothing else.
  if (right.length >= want) return right;
  if (flat.length >= want) return flat;
  return [top, open, seen].find((r) => r.length > 0) ?? hosts;
}

/** Guests keep this far apart (tree space), so a firefly never stands in a drop. */
export const APART = 13;
/**
 * Each guest takes the emptiest leaf its own name likes best, so a new leaf rarely moves an old guest. `near`: where
 * others already sit; it is added to.
 */
export function seatGuests(kind: GuestKind, ids: string[], perches: Host[], taken: Map<string, number>, near: Pt[]): Guest[] {
  if (!perches.length) return [];
  return ids.map((id) => {
    let best = perches[0];
    let score = Infinity;
    for (const h of perches) {
      const n = taken.get(h.key) ?? 0;
      const [x, y] = onLeaf(h, SEATS[kind][n % SEATS[kind].length], REST[kind]);
      const gap = Math.min(APART, ...near.map((o) => Math.hypot(o[0] - x, o[1] - y)));
      // An empty leaf with room around it first; then the one with the most room.
      const s = n + (gap < APART ? 1 + (1 - gap / APART) * 3 : 0) + randomFor(`${id}:${h.key}`)() * 0.99;
      if (s < score) [best, score] = [h, s];
    }
    const n = taken.get(best.key) ?? 0;
    taken.set(best.key, n + 1);
    const u = SEATS[kind][n % SEATS[kind].length];
    near.push(onLeaf(best, u, REST[kind]));
    return { id, kind, leaf: best.key, u };
  });
}
