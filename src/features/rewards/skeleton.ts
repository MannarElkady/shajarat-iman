/**
 * The tree's skeleton (design §٤١): the whole grown tree, computed once offline (`skeletonGen.ts`) and shipped as
 * `skeleton.json`. On any day a limb shows its own nodes up to its prayers' (or stories') share, so the same tree
 * fills out from day 0 to a full crown that follows the prayer ring by ~day 400, and nothing ever moves.
 * Nothing is computed on the phone beyond picking the first part of each limb. Pure.
 */
import { PRAYERS, type Prayer } from '@/features/prayer/types';

import { CURVE_STEPS, underPill, type Node, type Owner, type PackedNode } from './crown';
import { LIMBS, limbGrowth, STORY_LIMBS, type Branch } from './growth';
import { at, partCurve, type Curve } from './shapes';
import packed from './skeleton.json';

let cache: Node[] | null = null;

function grow(): Node[] {
  if (cache) return cache;
  cache = (packed as PackedNode[]).map(([x, y, parent, owner, birth, curve]) => ({
    x,
    y,
    parent,
    prayer: (owner < 5 ? PRAYERS[owner] : `s${owner - 5}`) as Owner,
    birth,
    curve: curve === 1,
  }));
  return cache;
}

/**
 * `count`: how many of the owner's nodes show (its first `count` in birth order); `node` on the tips, the side wood and
 * the limb (its last shown curve node) say which skeleton node they are, for the growth motion. Drawing uses neither.
 */
export type Grown = { limb: Branch; segs: Branch[]; tips: { x: number; y: number; ang: number; tip: boolean; node: number }[]; count: number };

/** One prayer limb on a given day: its limb curve, the side wood shown so far, and where leaves sit. */
export function growLimb(p: Prayer, n: number, awake: boolean, w0: number): Grown {
  const reveal = Math.min(awake ? 1 : 0.22, n < 1 ? 0 : 0.04 + 0.96 * limbGrowth(n));
  return growOwner(p, LIMBS[p], reveal, w0);
}

/** Story branch k (a gap between the prayer limbs), grown to `share` (0–1) by the stories read. */
export function growStory(k: number, share: number, w0: number): Grown | null {
  if (k >= STORY_LIMBS.length || share <= 0) return null;
  return growOwner(`s${k}`, STORY_LIMBS[k], share, w0);
}

/** The owner's nodes in birth order (the order they show in). */
const orders = new Map<Owner, { node: Node; i: number }[]>();
function orderOf(p: Owner) {
  let mine = orders.get(p);
  if (!mine) {
    const all = grow();
    mine = all.map((node, i) => ({ node, i })).filter(({ node }) => node.prayer === p);
    mine.sort((a, b) => a.node.birth - b.node.birth || a.i - b.i);
    orders.set(p, mine);
  }
  return mine;
}
/** How far along its design curve the limb is painted when `count` of its nodes show. */
export const limbT = (p: Owner, count: number) => Math.max(0.12, (orderOf(p).slice(0, count).filter((m) => m.node.curve).length - 1) / CURVE_STEPS);
const curveOf = (p: Owner): Curve => (p.startsWith('s') ? STORY_LIMBS[Number(p.slice(1))] : LIMBS[p as Prayer]);

function growOwner(p: Owner, curve: Curve, reveal: number, w0: number): Grown {
  const all = grow();
  const mine = orderOf(p);
  const count = Math.max(2, Math.round(mine.length * reveal));
  const shown = new Set(mine.slice(0, count).map((m) => m.i));
  const curveShown = mine.slice(0, count).filter((m) => m.node.curve).length;
  const lastCurve = mine.slice(0, count).filter((m) => m.node.curve).pop();
  const limb: Branch = { c: partCurve(curve, Math.max(0.12, (curveShown - 1) / CURVE_STEPS)), w0, w1: w0 * 0.4, level: 0, node: lastCurve?.i };

  // Pipe model: a branch is as thick as the wood it carries.
  const carry = new Map<number, number>();
  const kids = new Map<number, number>();
  const order = [...shown].sort((a, b) => all[b].birth - all[a].birth || b - a);
  for (const i of order) {
    const c = (carry.get(i) ?? 0) + 1;
    carry.set(i, c);
    const par = all[i].parent;
    if (par >= 0 && shown.has(par)) {
      carry.set(par, (carry.get(par) ?? 0) + c);
      kids.set(par, (kids.get(par) ?? 0) + 1);
    }
  }
  const segs: Branch[] = [];
  const tips: Grown['tips'] = [];
  for (const i of shown) {
    const node = all[i];
    const par = node.parent;
    if (par < 0 || !shown.has(par)) continue;
    const a = all[par];
    const ang = Math.atan2(node.y - a.y, node.x - a.x);
    const isTip = !kids.get(i);
    if (!node.curve) {
      const w = Math.min(w0 * 0.62, 0.55 + 0.34 * Math.sqrt(carry.get(i) ?? 1));
      segs.push({ c: [[a.x, a.y], [(a.x + node.x) / 2, (a.y + node.y) / 2], [node.x, node.y]], w0: w, w1: w, level: isTip ? 3 : 2, node: i });
    }
    // Leaves: thick at the growing tips, thinner along the inner wood, so the crown is full, not hollow.
    if (isTip || (carry.get(i) ?? 0) <= 18) tips.push({ x: node.x, y: node.y, ang, tip: isTip || (carry.get(i) ?? 0) <= 3, node: i });
  }
  return { limb, segs, tips, count };
}

export type Pt = [number, number];
export const ownerOf = (i: number): Owner => grow()[i].prayer;

/**
 * The painted wood from the owner's limb start out to node `i` (design §٤٩), in tree space: the limb's own curve,
 * finely sampled, up to the last curve node on the way, then the straight side segments node by node — exactly the
 * wood the picture shows. `shownBefore` (how many of the owner's nodes the previous picture showed) marks `split`,
 * the first point on wood that is new; without it the whole way is old wood.
 */
export function woodTo(i: number, shownBefore = Infinity): { pts: Pt[]; split: number } {
  const all = grow();
  const p = all[i].prayer;
  const rank = new Map(orderOf(p).map((m, r) => [m.i, r]));
  const chain: number[] = [];
  for (let j = i; j >= 0; j = all[j].parent) chain.unshift(j);
  const curveNodes = orderOf(p).filter((m) => m.node.curve).map((m) => m.i);
  const last = chain.filter((j) => all[j].curve).pop();
  const tEnd = last === undefined ? 0 : curveNodes.indexOf(last) / CURVE_STEPS;
  const tOld = !Number.isFinite(shownBefore) ? Infinity : shownBefore > 0 ? limbT(p, shownBefore) : 0;
  const pts: Pt[] = [];
  let split = -1;
  const n = Math.max(1, Math.ceil(tEnd * 40));
  for (let s = 0; s <= n; s++) {
    const t = (tEnd * s) / n;
    const q = at(curveOf(p), t);
    pts.push([q.x, q.y]);
    if (split < 0 && t > tOld + 1e-6) split = pts.length - 1;
  }
  for (const j of chain) {
    if (all[j].curve) continue;
    pts.push([all[j].x, all[j].y]);
    if (split < 0 && (rank.get(j) ?? 0) >= shownBefore) split = pts.length - 1;
  }
  return { pts, split: split < 0 ? pts.length - 1 : split };
}

/** The wood of owner `p` that shows with `now` nodes but not with `before`: the limb's new end, then new side segments. */
export function freshWood(p: Owner, before: number, now: number): Pt[][] {
  if (now <= before) return [];
  const all = grow();
  const mine = orderOf(p);
  const out: Pt[][] = [];
  const t0 = before > 0 ? limbT(p, before) : 0;
  const t1 = limbT(p, now);
  if (t1 > t0 + 1e-6) {
    const n = Math.max(2, Math.ceil((t1 - t0) * 40));
    out.push(Array.from({ length: n + 1 }, (_, s): Pt => {
      const q = at(curveOf(p), t0 + ((t1 - t0) * s) / n);
      return [q.x, q.y];
    }));
  }
  const shown = new Set(mine.slice(0, now).map((m) => m.i));
  for (const m of mine.slice(before, now)) {
    const par = m.node.parent;
    if (m.node.curve || par < 0 || !shown.has(par)) continue;
    out.push([[all[par].x, all[par].y], [m.node.x, m.node.y]]);
  }
  return out;
}

/**
 * Where story branch `k` holds blossom `part` of its `story`-th story: the story gets a fixed point of the finished
 * branch (never under a prayer name) and its parts cluster around it, so a blossom never moves when more stories are
 * read. `share` is how much of the branch must have grown to reach it.
 */
export function storyAnchor(k: number, story: number, part: number): { x: number; y: number; ang: number; share: number; node: number } | null {
  const all = grow();
  const mine = all.map((node, i) => ({ node, i })).filter(({ node }) => node.prayer === `s${k}`);
  mine.sort((a, b) => a.node.birth - b.node.birth || a.i - b.i);
  const outer = mine.map((m, rank) => ({ ...m, rank })).filter((m) => !m.node.curve && !underPill(m.node.x, m.node.y + 2));
  if (!outer.length) return null;
  const tail = outer.slice(Math.floor(outer.length * 0.4));
  const base = tail[(story * 7 + 2) % tail.length];
  const near = [...outer].sort((a, b) => Math.hypot(a.node.x - base.node.x, a.node.y - base.node.y) - Math.hypot(b.node.x - base.node.x, b.node.y - base.node.y));
  const pick = near[part % Math.min(near.length, 6)];
  const par = all[pick.node.parent];
  return { x: pick.node.x, y: pick.node.y, ang: Math.atan2(pick.node.y - par.y, pick.node.x - par.x), share: Math.min(1, (pick.rank + 1) / mine.length), node: pick.i };
}
