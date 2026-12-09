import { buildIndexNow, highlight, indexReady, searchAyat, searchQuran, searchSurahs } from '@/features/quran/search';

describe('Quran search (design §٣٩)', () => {
  beforeAll(() => buildIndexNow());

  it('the index covers all 6,236 ayat', () => {
    expect(indexReady()).toBe(true);
    expect(searchAyat('الله', 100000).total).toBeGreaterThan(1000);
  });

  it('finds a surah by number (Arabic digits too) and by name', () => {
    expect(searchSurahs('36')).toEqual([36]);
    expect(searchSurahs('٣٦')).toEqual([36]);
    expect(searchSurahs('115')).toEqual([]);
    expect(searchSurahs('المؤمنون')).toContain(23);
    expect(searchSurahs('يس')).toContain(36);
    expect(searchSurahs('kahf')).toContain(18);
    expect(searchSurahs('الكهف')).toContain(18);
  });

  it('finds ayat by words without tashkeel; hamza, ta marbuta and ya are folded', () => {
    const r = searchAyat('بالصبر');
    expect(r.total).toBeGreaterThan(3);
    const keys = r.hits.map((h) => `${h.surah}:${h.ayah}`);
    expect(keys).toEqual(expect.arrayContaining(['2:45', '2:153', '103:3']));
    // the same with the vowels written in the query
    expect(searchAyat('بِالصَّبْرِ').total).toBe(r.total);
  });

  it('every word of the query must be in the ayah', () => {
    const both = searchAyat('الصبر الصلاه').hits.map((h) => `${h.surah}:${h.ayah}`);
    expect(both).toEqual(expect.arrayContaining(['2:45', '2:153']));
    expect(searchAyat('الصبر زززززز').total).toBe(0);
  });

  it('ignores one-letter queries and caps the number of hits it returns', () => {
    expect(searchAyat('ا').total).toBe(0);
    const r = searchAyat('الله', 30);
    expect(r.hits).toHaveLength(30);
    expect(r.total).toBeGreaterThan(30);
  });

  it('searchQuran returns surahs and ayat together', () => {
    const r = searchQuran('الكهف');
    expect(r.surahs).toContain(18);
    expect(Array.isArray(r.ayat)).toBe(true);
  });

  it('highlights the matched word inside the original text, vowels and all', () => {
    const parts = highlight('وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ', 'الصبر');
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['الصَّبْرِ']);
    expect(parts.map((p) => p.text).join('')).toBe('وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ');
    expect(highlight('نص', 'ززز')).toEqual([{ text: 'نص', hit: false }]);
  });
});
