import { asbabFor } from '@/features/story/asbab';
import { beatGroups, tafsirBeats } from '@/features/story/beats';

describe('story cards', () => {
  it('makes 3 to 8 even groups', () => {
    expect(beatGroups(1, 5)).toEqual([[1, 2], [3, 4], [5, 5]]);
    expect(beatGroups(1, 3)).toHaveLength(3);
    const big = beatGroups(24, 48);
    expect(big).toHaveLength(8);
    expect(big[0][0]).toBe(24);
    expect(big[7][1]).toBe(48);
  });

  it('shows a repeated entry once', () => {
    expect(tafsirBeats(['x', 'x', 'y', 'z', 'w'], 1, 5)).toEqual([
      { from: 1, to: 2, text: 'x' },
      { from: 3, to: 4, text: 'y z' },
      { from: 5, to: 5, text: 'w' },
    ]);
    expect(tafsirBeats(['x', 'x', 'x'], 1, 3)).toEqual([{ from: 1, to: 3, text: 'x' }]);
  });

  it('has asbab for Abu Lahab and ad-Duha part 1 only', () => {
    expect(asbabFor(111, 1, 5)).toHaveLength(1);
    expect(asbabFor(93, 1, 5)).toHaveLength(1);
    expect(asbabFor(93, 6, 11)).toHaveLength(0);
    expect(asbabFor(105, 1, 5)).toHaveLength(0);
  });

  it('keeps only narrations that name al-Bukhari or Muslim', () => {
    for (const a of [...asbabFor(111, 1, 5), ...asbabFor(93, 1, 5)]) {
      expect(a.narration).toMatch(/البخاري|مسلم/);
    }
  });
});
