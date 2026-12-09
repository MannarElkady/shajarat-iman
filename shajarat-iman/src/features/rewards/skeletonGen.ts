/**
 * The tree's skeleton generator (design §٤١): space colonisation toward a crown the shape of the prayer ring,
 * each node stamped with the order it grew in. Deterministic and pure. It is NOT run on the phone: the result is
 * shipped as `skeleton.json`. Regenerate with `WRITE_SKELETON=1 npx jest __tests__/skeleton.test.ts`; the test fails when the file is stale.
 */
import { PRAYERS, type Prayer } from '@/features/prayer/types';

import { LIMBS, STORY_LIMBS } from './growth';
import { seeded } from './rng';
import { CURVE_STEPS, underPill, type Node, type Owner, type PackedNode } from './crown';
import { at, type Curve } from './shapes';


/** The grown crown fills the prayer ring (tree space of the grown tree). */
const CROWN = { cx: 196, cy: 200, rx: 114, ry: 140, floor: 292, top: 62 };


export function generateSkeleton(): Node[] {
  const rnd = seeded(400);
  const nodes: Node[] = [];
  const seeds: [Owner, Curve][] = [...PRAYERS.map((p): [Owner, Curve] => [p, LIMBS[p]]), ...STORY_LIMBS.map((c, k): [Owner, Curve] => [`s${k}`, c])];
  for (const [p, c] of seeds) {
    let parent = -1;
    for (let i = 0; i <= CURVE_STEPS; i++) {
      const q = at(c, i / CURVE_STEPS);
      nodes.push({ x: q.x, y: q.y, parent, prayer: p, birth: i * 2, curve: true });
      parent = nodes.length - 1;
    }
  }
  const attr: [number, number][] = [];
  while (attr.length < 560) {
    const a = rnd() * Math.PI * 2;
    const d = Math.pow(rnd(), 0.75); // denser toward the middle: a soft, round edge
    const x = CROWN.cx + Math.cos(a) * CROWN.rx * d;
    const y = CROWN.cy + Math.sin(a) * CROWN.ry * d;
    if (y > CROWN.floor || y < CROWN.top || underPill(x, y) || (y > 236 && Math.abs(x - 196) < 30)) continue;
    attr.push([x, y]);
  }
  const alive = attr.map(() => true);
  const R2 = 58 * 58;
  const KILL2 = 9 * 9;
  const STEP = 7;
  for (let it = 0; it < 120; it++) {
    const pull = new Map<number, [number, number]>();
    attr.forEach(([ax, ay], k) => {
      if (!alive[k]) return;
      let best = -1;
      let bd = R2;
      for (let i = 0; i < nodes.length; i++) {
        const dx = ax - nodes[i].x;
        const dy = ay - nodes[i].y;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best < 0) return;
      const l = Math.sqrt(bd) || 1;
      const v = pull.get(best) ?? [0, 0];
      v[0] += (ax - nodes[best].x) / l;
      v[1] += (ay - nodes[best].y) / l;
      pull.set(best, v);
    });
    if (!pull.size) break;
    const fresh: number[] = [];
    for (const [i, [vx, vy]] of pull) {
      const l = Math.hypot(vx, vy) || 1;
      let dx = vx / l;
      let dy = vy / l - 0.22; // a little upward: branches reach for the light
      const m = Math.hypot(dx, dy) || 1;
      dx /= m;
      dy /= m;
      const n = nodes[i];
      nodes.push({ x: n.x + dx * STEP, y: n.y + dy * STEP, parent: i, prayer: n.prayer, birth: 22 + it, curve: false });
      fresh.push(nodes.length - 1);
    }
    attr.forEach(([ax, ay], k) => {
      if (!alive[k]) return;
      for (const i of fresh) {
        const dx = ax - nodes[i].x;
        const dy = ay - nodes[i].y;
        if (dx * dx + dy * dy < KILL2) {
          alive[k] = false;
          return;
        }
      }
    });
  }
  return nodes;
}


const ownerIndex = (o: Owner) => (o.startsWith('s') ? 5 + Number(o.slice(1)) : PRAYERS.indexOf(o as Prayer));
export const packSkeleton = (nodes: Node[]): PackedNode[] =>
  nodes.map((n) => [Math.round(n.x * 10) / 10, Math.round(n.y * 10) / 10, n.parent, ownerIndex(n.prayer), n.birth, n.curve ? 1 : 0]);
