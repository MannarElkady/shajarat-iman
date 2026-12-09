import { JUZ_STARTS, loadSurah, SURAHS } from '@/features/quran/content';

const all = SURAHS.map((s) => ({ info: s, content: loadSurah(s.n) }));

describe('bundled Quran content', () => {
  it('has 114 surahs and 6236 ayat, every list the same length', () => {
    expect(SURAHS).toHaveLength(114);
    expect(SURAHS.reduce((n, s) => n + s.ayahs, 0)).toBe(6236);
    for (const { info, content } of all) {
      for (const list of [content.ar, content.en, content.enNotes, content.tafsirAr, content.tafsirEn]) {
        expect(list).toHaveLength(info.ayahs);
      }
    }
  });

  it('keeps the basmala apart from ayah 1', () => {
    expect(loadSurah(1).basmala).toBeNull();
    expect(loadSurah(9).basmala).toBeNull();
    expect(loadSurah(2).basmala).toBe(loadSurah(1).ar[0]);
  });

  it('has 30 juz, from al-Fatiha to an-Naba', () => {
    expect(JUZ_STARTS).toHaveLength(30);
    expect(JUZ_STARTS[0]).toEqual({ surah: 1, ayah: 1 });
    expect(JUZ_STARTS[29]).toEqual({ surah: 78, ayah: 1 });
  });

  it('has Arabic text and tafsir for every ayah; only the known English gaps', () => {
    const gaps: string[] = [];
    for (const { info, content } of all) {
      expect(content.ar.every(Boolean) && content.tafsirAr.every(Boolean)).toBe(true);
      content.tafsirEn.forEach((x, i) => x || gaps.push(`${info.n}:${i + 1}`));
    }
    expect(gaps).toEqual(['2:3', '4:98', '14:49', '37:165', '42:49']);
  });
});
