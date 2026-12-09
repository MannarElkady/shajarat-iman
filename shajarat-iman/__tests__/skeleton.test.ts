import { PRAYERS } from '@/features/prayer/types';
import { growthOf, limbWidth, STORY_LIMBS } from '@/features/rewards/growth';
import { growLimb, growStory } from '@/features/rewards/skeleton';
import { generateSkeleton, packSkeleton } from '@/features/rewards/skeletonGen';
import packed from '@/features/rewards/skeleton.json';

const FILE = `${process.cwd()}/src/features/rewards/skeleton.json`;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const writeFileSync = (path: string, data: string) => require('fs').writeFileSync(path, data);

describe('the shipped skeleton (design §٤١)', () => {
  it('is exactly what the generator makes (regenerate with WRITE_SKELETON=1 when you change the shape)', () => {
    const fresh = packSkeleton(generateSkeleton());
    if (process.env.WRITE_SKELETON === '1') writeFileSync(FILE, JSON.stringify(fresh));
    else expect(packed).toEqual(fresh);
  });

  it('stays small enough to ship and to read at once', () => {
    expect(JSON.stringify(packed).length).toBeLessThan(60_000);
  });

  it('every part of the tree grows only upward in count: more deeds never remove wood', () => {
    for (const p of PRAYERS) {
      let before = 0;
      for (const n of [0, 1, 5, 20, 60, 150, 400, 800]) {
        const g = growLimb(p, n, true, limbWidth(n, true));
        expect(g.segs.length).toBeGreaterThanOrEqual(before);
        before = g.segs.length;
      }
    }
  });

  it('what is shown on one day is a prefix of the next (nothing moves)', () => {
    const a = growLimb('fajr', 40, true, 6);
    const b = growLimb('fajr', 41, true, 6);
    const keys = new Set(b.segs.map((s) => s.c[2].join()));
    for (const s of a.segs) expect(keys.has(s.c[2].join())).toBe(true);
  });

  it('story branches exist for every slot and grow with their share', () => {
    for (let k = 0; k < STORY_LIMBS.length; k++) {
      const small = growStory(k, 0.3, 4)!;
      const big = growStory(k, 1, 6)!;
      expect(big.segs.length).toBeGreaterThan(small.segs.length);
    }
    expect(growStory(STORY_LIMBS.length, 1, 6)).toBeNull();
    expect(growStory(0, 0, 4)).toBeNull();
  });

  it('a full year of prayer fills the crown', () => {
    const { g } = growthOf(5 * 400);
    expect(g).toBeGreaterThan(0.7);
    const wood = PRAYERS.reduce((n, p) => n + growLimb(p, 400, true, 9).segs.length, 0);
    expect(wood).toBeGreaterThan(100);
    expect(packed.length).toBeGreaterThan(300);
  });
});
