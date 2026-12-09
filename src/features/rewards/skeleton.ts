/**
 * The tree's skeleton (design §٤١): the whole grown tree, computed once offline (`skeletonGen.ts`) and shipped as
 * `skeleton.json`. On any day a limb shows its own nodes up to its prayers' (or stories') share, so the same tree
 * fills out from day 0 to a full crown that follows the prayer ring by ~day 400, and nothing ever moves.
 * Nothing is computed on the phone beyond picking the first part of each limb. Pure.
 */
import { PRAYERS, type Prayer } from '@/features/prayer/types';

import { CURVE_STEPS, underPill, type Node, type Owner, type PackedNode } from './crown';
import { LIMBS, limbGrowth, STORY_LIMBS, type Branch } from './growth';
import { partCurve, type Curve } from './shapes';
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

export type Grown = { limb: Branch; segs: Branch[]; tips: { x: number; y: number; ang: number; tip: boolean }[] };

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

function growOwner(p: Owner, curve: Curve, reveal: number, w0: number): Grown {
  const all = grow();
  const mine = all.map((node, i) => ({ node, i })).filter(({ node }) => node.prayer === p);
  mine.sort((a, b) => a.node.birth - b.node.birth || a.i - b.i);
  const count = Math.max(2, Math.round(mine.length * reveal));
  const shown = new Set(mine.slice(0, count).map((m) => m.i));
  const curveShown = mine.slice(0, count).filter((m) => m.node.curve).length;
  const limb: Branch = { c: partCurve(curve, Math.max(0.12, (curveShown - 1) / CURVE_STEPS)), w0, w1: w0 * 0.4, level: 0 };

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
      segs.push({ c: [[a.x, a.y], [(a.x + node.x) / 2, (a.y + node.y) / 2], [node.x, node.y]], w0: w, w1: w, level: isTip ? 3 : 2 });
    }
    // Leaves: thick at the growing tips, thinner along the inner wood, so the crown is full, not hollow.
    if (isTip || (carry.get(i) ?? 0) <= 18) tips.push({ x: node.x, y: node.y, ang, tip: isTip || (carry.get(i) ?? 0) <= 3 });
  }
  return { limb, segs, tips };
}

/**
 * Where story branch `k` holds blossom `part` of its `story`-th story: the story gets a fixed point of the finished
 * branch (never under a prayer name) and its parts cluster around it, so a blossom never moves when more stories are
 * read. `share` is how much of the branch must have grown to reach it.
 */
export function storyAnchor(k: number, story: number, part: number): { x: number; y: number; ang: number; share: number } | null {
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
  return { x: pick.node.x, y: pick.node.y, ang: Math.atan2(pick.node.y - par.y, pick.node.x - par.x), share: Math.min(1, (pick.rank + 1) / mine.length) };
}
