import type { DayRecord } from '@/features/habit/ladder';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { CURVE_STEPS, type PackedNode } from '@/features/rewards/crown';
import { LIMBS } from '@/features/rewards/growth';
import { buildHistory, type Blossom } from '@/features/rewards/history';
import { routeFor } from '@/features/rewards/route';
import { at } from '@/features/rewards/shapes';
import { ownerOf } from '@/features/rewards/skeleton';
import packed from '@/features/rewards/skeleton.json';
import { buildTree } from '@/features/rewards/tree';

const toScreen = (x: number, y: number): [number, number] => [x * 2, y * 2];
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nodes = packed as PackedNode[];

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
function tree(days: number, blossoms: Blossom[] = [], fruits: { id: string; attachedTo: string | null; large: boolean }[] = []) {
  const records: DayRecord[] = PRAYERS.flatMap((prayer: Prayer) => Array.from({ length: days }, (_, i) => ({ date: date(i), prayer, status: 'prayed' as const })));
  const input = buildHistory({ records, awake: [...PRAYERS], sunnahDone: new Set(), blossoms, fruits, day: undefined, dayKey: '2027-06-01', now: 0, current: null, paused: false });
  return buildTree(input);
}
const blossom: Blossom = { id: 'blossom:fil:1', unitId: 'fil', part: 1, date: '2026-01-01', large: false };
const big = tree(60, [blossom], [{ id: 'juz_1', attachedTo: null, large: false }]);
const withLook = big.elements.filter((e) => e.look);

/** Is p on the painted wood of `owner`: on its limb curve, or a skeleton node of it? (screen space) */
function onWood(p: [number, number], owner: string) {
  const c = LIMBS[owner as Prayer];
  if (c) for (let s = 0; s <= 400; s++) if (dist(p, toScreen(at(c, s / 400).x, at(c, s / 400).y)) < 0.6) return true;
  return nodes.some((n, i) => ownerOf(i) === owner && dist(p, toScreen(n[0], n[1])) < 0.01);
}

describe('the way a spark travels (design §٤٩)', () => {
  it('starts at the trunk foot, climbs straight up, and ends exactly where the thing is painted', () => {
    expect(withLook.length).toBeGreaterThan(20);
    for (const e of withLook) {
      const r = routeFor(e, toScreen);
      expect(r.points[0]).toEqual(toScreen(196, 396));
      expect(r.points[1][0]).toBe(r.points[0][0]);
      expect(r.points[1][1]).toBeLessThan(r.points[0][1]);
      expect(r.points[r.points.length - 1]).toEqual(toScreen(e.look!.x, e.look!.y));
      expect(r.end).toEqual(toScreen(e.look!.x, e.look!.y));
    }
  });

  it('runs only on the wood the picture paints: the limb curve, then the side branches node by node', () => {
    for (const e of withLook.filter((x) => x.kind === 'leaf' || x.kind === 'dew' || x.kind === 'firefly').slice(0, 25)) {
      const owner = ownerOf(e.look!.node);
      const r = routeFor(e, toScreen);
      // Between the trunk and the painted spot itself, every point is painted wood.
      r.points.slice(2, -1).forEach((p) => expect(onWood(p, owner)).toBe(true));
    }
  });

  it('a prayer leaf climbs only to where its own limb starts (Isha never climbs past it)', () => {
    for (const p of PRAYERS) {
      const leaf = withLook.find((e) => e.kind === 'leaf' && e.id.endsWith(`:${p}`))!;
      const r = routeFor(leaf, toScreen);
      expect(r.points[1][1]).toBeCloseTo(toScreen(LIMBS[p][0][0], LIMBS[p][0][1])[1], 5);
      expect(r.story).toBe(false);
    }
  });

  it('a blossom runs along its story branch (rose spark)', () => {
    const b = big.elements.find((e) => e.id === 'blossom:fil:1')!;
    expect(routeFor(b, toScreen).story).toBe(true);
  });

  it('marks the wood grown since the last picture, and draws it only when asked', () => {
    const leaf = withLook.find((e) => e.kind === 'leaf' && e.id.endsWith(':maghrib'))!;
    const owner = ownerOf(leaf.look!.node);
    const now = big.reveal;
    const before = { ...now, [owner]: Math.max(2, now[owner] - 12) };
    const r = routeFor(leaf, toScreen, before, now);
    expect(r.fresh.length).toBeGreaterThan(0);
    expect(r.split).toBeLessThan(r.points.length);
    expect(routeFor(leaf, toScreen, before, now, false).fresh).toEqual([]);
    // Nothing grew: no new wood, the whole way is old.
    const same = routeFor(leaf, toScreen, now, now);
    expect(same.fresh).toEqual([]);
    expect(same.split).toBe(same.points.length - 1);
  });

  it('never has a stalled step (two equal points in a row)', () => {
    for (const e of withLook) {
      const r = routeFor(e, toScreen);
      r.points.slice(1).forEach((p, i) => expect(dist(p, r.points[i])).toBeGreaterThan(0));
    }
  });

  it('keeps the old way for an element without a painted look', () => {
    const r = routeFor({ id: 'leaf:2026-01-01:fajr', x: 500, y: 480 }, toScreen);
    expect(r.points[0]).toEqual(toScreen(196, 396));
    expect(r.points[r.points.length - 1]).toEqual([500, 480]);
    expect(routeFor({ id: 'blossom:fil:1', x: 2 * 256, y: 2 * 162 }, toScreen).story).toBe(true);
  });
});

describe('the skeleton the wood is drawn from', () => {
  it('limb node j sits on its design curve at j / CURVE_STEPS', () => {
    for (const p of PRAYERS) {
      const owner = PRAYERS.indexOf(p);
      const curve = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n[3] === owner && n[5] === 1).sort((a, b) => a.n[4] - b.n[4] || a.i - b.i);
      curve.forEach(({ n }, j) => {
        const q = at(LIMBS[p], j / CURVE_STEPS);
        expect(Math.hypot(n[0] - q.x, n[1] - q.y)).toBeLessThan(0.6);
      });
    }
  });
});
