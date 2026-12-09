import { LIMBS } from '@/features/rewards/growth';
import { routeFor } from '@/features/rewards/route';

const toScreen = (x: number, y: number): [number, number] => [x * 2, y * 2];
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('the way a spark travels (design §٤١ب)', () => {
  it('starts at the trunk foot and ends exactly on the new element', () => {
    const r = routeFor({ id: 'leaf:2026-01-01:fajr', x: 500, y: 480 }, toScreen);
    expect(r.points[0]).toEqual(toScreen(196, 396));
    expect(r.points[r.points.length - 1]).toEqual([500, 480]);
    expect(r.points.length).toBeGreaterThanOrEqual(3);
  });

  it('a prayer leaf runs along its own limb, toward that prayer', () => {
    for (const p of Object.keys(LIMBS) as (keyof typeof LIMBS)[]) {
      const tip = toScreen(LIMBS[p][2][0], LIMBS[p][2][1]);
      const r = routeFor({ id: `leaf:2026-01-01:${p}`, x: tip[0], y: tip[1] }, toScreen);
      const near = r.points[r.points.length - 2];
      expect(dist(near, tip)).toBeLessThan(40);
      expect(r.story).toBe(false);
    }
  });

  it('a blossom in a story gap runs along the story branch (rose spark)', () => {
    const r = routeFor({ id: 'blossom:fil:1', x: 2 * 256, y: 2 * 162 }, toScreen);
    expect(r.story).toBe(true);
  });

  it('never has a stalled step (two equal points in a row)', () => {
    const r = routeFor({ id: 'fruit:first_leaf', x: 392, y: 600 }, toScreen);
    r.points.slice(1).forEach((p, i) => expect(dist(p, r.points[i])).toBeGreaterThan(2));
  });

  it('works for an element right at the foot', () => {
    const r = routeFor({ id: 'dew:2026-01-01', x: 392, y: 792 }, toScreen);
    expect(r.points.length).toBeGreaterThanOrEqual(2);
  });
});
