import { loadSurah, SURAHS } from '@/features/quran/content';
import { partAyat, partOfAyah, storyBreaks, UNITS, unitsInSurah, unitsOf } from '@/features/story/units';

describe('story units', () => {
  it('has 30 weekday and 11 weekend units with unique ids', () => {
    expect(unitsOf('weekday')).toHaveLength(30);
    expect(unitsOf('weekend')).toHaveLength(11);
    expect(new Set(UNITS.map((u) => u.id)).size).toBe(41);
  });

  it('keeps parts in order, inside the surah and within the track limits', () => {
    for (const unit of UNITS) {
      unit.parts.forEach(([from, to], i) => {
        expect(to).toBeLessThanOrEqual(SURAHS[unit.surah - 1].ayahs);
        if (i > 0) expect(from).toBe(unit.parts[i - 1][1] + 1);
        const [min, max] = unit.track === 'weekday' ? [3, 10] : [10, 25];
        expect(to - from + 1).toBeGreaterThanOrEqual(min);
        expect(to - from + 1).toBeLessThanOrEqual(max);
      });
    }
  });

  it('never uses an ayah twice, and every story ayah has both tafsirs', () => {
    const keys: string[] = [];
    for (const unit of UNITS) {
      const content = loadSurah(unit.surah);
      unit.parts.forEach((_, i) => {
        for (const a of partAyat(unit, i + 1)) {
          keys.push(`${unit.surah}:${a}`);
          expect(content.tafsirAr[a - 1] && content.tafsirEn[a - 1]).toBeTruthy();
        }
      });
    }
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('finds the story of an ayah and the stories of a surah', () => {
    expect(partOfAyah(18, 9)?.unit.id).toBe('kahf-cave');
    expect(partOfAyah(18, 71)).toMatchObject({ part: 2 });
    expect(partOfAyah(18, 1)).toBeNull();
    expect(unitsInSurah(18)).toHaveLength(4);
  });

  it('breaks the mushaf where a story starts and ends', () => {
    const breaks = storyBreaks(18);
    expect([9, 27, 32, 45, 60, 83, 99].every((a) => breaks.has(a))).toBe(true);
    expect(breaks.has(10)).toBe(false);
  });
});
