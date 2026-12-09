import { displayScale, zoomOf } from '@/features/rewards/camera';
import { growthOf } from '@/features/rewards/growth';
import type { Prayer } from '@/features/prayer/types';
import { buildHistory } from '@/features/rewards/history';
import { buildTree, TREE } from '@/features/rewards/tree';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const prayed = (n: number, prayer: Prayer) => Array.from({ length: n }, (_, i) => ({ date: date(i), prayer, status: 'prayed' as const }));

describe('camera', () => {
  it('is close when small and 1× when full, and never zooms in as the tree grows', () => {
    expect(displayScale(1)).toBe(1);
    expect(zoomOf(1)).toBe(1);
    expect(zoomOf(0.3)).toBeCloseTo(2.4, 5);
    let last = 0;
    for (let total = 0; total <= 1200; total += 20) {
      const d = displayScale(growthOf(total).scale);
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
    expect(zoomOf(growthOf(0).scale)).toBeGreaterThan(zoomOf(growthOf(300).scale));
  });

  it('keeps every element inside the 390 × 790 picture and above the cards, small or full', () => {
    for (const n of [0, 20, 400]) {
      const input = buildHistory({
        records: [...prayed(n, 'maghrib'), ...prayed(n, 'isha'), ...prayed(Math.floor(n / 2), 'dhuhr')],
        awake: ['maghrib', 'isha'],
        sunnahDone: new Set(),
        blossoms: [],
        day: undefined,
        dayKey: '2027-06-01',
        now: 0,
        current: 'isha',
        paused: false,
      });
      const model = buildTree(input);
      const k = TREE.unit * displayScale(model.scale);
      for (const e of model.elements) {
        const x = TREE.cx + (e.x - TREE.cx) * k;
        const y = TREE.groundY + (e.y - TREE.base) * k;
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(390);
        expect(y).toBeGreaterThan(40);
        expect(y).toBeLessThan(590);
      }
    }
  });
});
