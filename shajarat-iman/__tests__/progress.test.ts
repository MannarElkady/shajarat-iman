import { scrollMaySave, surahFraction, surahSeen } from '@/features/quran/progress';

describe('surah progress', () => {
  const seen = new Set(['112:1', '112:2', '112:4', '2:5']);
  it('counts only this surah', () => {
    expect(surahSeen(seen, 112, 4)).toBe(3);
    expect(surahFraction(seen, 112, 4)).toBeCloseTo(0.75);
    expect(surahFraction(seen, 113, 5)).toBe(0);
  });
  it('a tafsir position holds against scrolling in the same surah only', () => {
    const p = { surah: 18, ayah: 24, source: 'tafsir' as const };
    expect(scrollMaySave(p, 18)).toBe(false);
    expect(scrollMaySave(p, 19)).toBe(true);
    expect(scrollMaySave({ ...p, source: 'scroll' }, 18)).toBe(true);
    expect(scrollMaySave(null, 18)).toBe(true);
  });
});
