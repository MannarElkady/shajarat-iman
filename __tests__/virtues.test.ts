import { VIRTUES, virtuesOf, hasVirtue } from '@/features/quran/virtues';

describe('«فضل السورة» (D172)', () => {
  it('has the 13 approved hadith, each with its source and grade (sahih or hasan only)', () => {
    expect(VIRTUES).toHaveLength(13);
    for (const v of VIRTUES) {
      expect(v.ar.length).toBeGreaterThan(20);
      expect(v.source).toBeTruthy();
      expect(v.grade).toMatch(/صحيح|حسن/);
      expect(v.surahs.every((s) => s >= 1 && s <= 114)).toBe(true);
      // A Dorar hadith carries its number, narrator and page; a library hadith opens its page in the app.
      if (v.heen) expect(v.heen).toMatch(/^\d+$/);
      else {
        expect(v.number).toMatch(/^\d+$/);
        expect(v.narrator).toBeTruthy();
        expect(v.url).toMatch(/^https:\/\/dorar\.net\/h\//);
      }
    }
  });
  it('has no duplicate texts', () => {
    expect(new Set(VIRTUES.map((v) => v.ar)).size).toBe(VIRTUES.length);
  });
  it('finds the surahs with a virtue, and nothing for the others', () => {
    expect(virtuesOf(1)).toHaveLength(1);
    expect(virtuesOf(2)).toHaveLength(4);
    expect(virtuesOf(3)).toHaveLength(1);
    expect(virtuesOf(18)).toHaveLength(2);
    expect(virtuesOf(114)).toHaveLength(1);
    expect(virtuesOf(36)).toEqual([]); // Ya-Sin: the known hadith are weak
    expect(hasVirtue(56)).toBe(false);
    expect(hasVirtue(67)).toBe(true);
  });
});
