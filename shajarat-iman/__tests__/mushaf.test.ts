import { JUZ_STARTS, SURAHS } from '@/features/quran/content';
import { buildBlocks, juzOf, juzSeen, juzSizes } from '@/features/quran/mushaf';
import { createScrollTracker } from '@/features/quran/seen';

describe('juz', () => {
  it('knows which juz an ayah is in', () => {
    expect(juzOf(2, 141, JUZ_STARTS)).toBe(1);
    expect(juzOf(2, 142, JUZ_STARTS)).toBe(2);
    expect(juzOf(114, 6, JUZ_STARTS)).toBe(30);
  });

  it('counts sizes and read ayat', () => {
    const sizes = juzSizes(SURAHS.map((s) => s.ayahs), JUZ_STARTS);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(6236);
    expect(juzSeen(['1:1', '2:1', '2:142'], JUZ_STARTS).slice(0, 3)).toEqual([2, 1, 0]);
  });
});

describe('blocks', () => {
  const texts = ['a'.repeat(200), 'b'.repeat(200), 'c'.repeat(50), 'd'.repeat(50)];

  it('cover every ayah once, break before startAt, or one per ayah', () => {
    expect(buildBlocks(texts)).toEqual([{ from: 1, to: 1 }, { from: 2, to: 4 }]);
    expect(buildBlocks(texts, { startAt: 4 })).toEqual([{ from: 1, to: 1 }, { from: 2, to: 3 }, { from: 4, to: 4 }]);
    expect(buildBlocks(texts, { perAyah: true })).toHaveLength(4);
    expect(buildBlocks(texts, { breaks: new Set([3]) })).toEqual([{ from: 1, to: 1 }, { from: 2, to: 2 }, { from: 3, to: 4 }]);
  });
});

describe('reading direction (F11)', () => {
  it('knows when the reader scrolls back', () => {
    const tracker = createScrollTracker();
    tracker.move(280);
    expect(tracker.isBackward()).toBe(false);
    tracker.move(280);
    expect(tracker.isBackward()).toBe(false);
    tracker.move(272);
    expect(tracker.isBackward()).toBe(true);
    tracker.move(275);
    expect(tracker.isBackward()).toBe(false);
  });
});
