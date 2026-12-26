import { childrenOf, countOf, getCategory, getItem, ITEMS, itemsOf, META, searchTitles } from '@/features/hadith/heenIndex';
import { DAILY_ITEMS, hadithOfDay } from '@/features/hadith/today';

// No Node typings in this project: the helpers the test needs, typed here.
declare const __dirname: string;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readFileSync, existsSync } = require('fs') as { readFileSync: (path: string, enc: 'utf8') => string; existsSync: (p: string) => boolean };
const dir = `${__dirname}/../content/hadith/heen`;
type Rec = { i: string; t: string; x: string; e: string; b: string[]; w: string[]; g: string; k: string; u: string; en?: { t: string; x: string } };
const chunk = (n: number) => JSON.parse(readFileSync(`${dir}/h${n}.heen`, 'utf8')) as Rec[];

describe('bundled hadith library (HadeethEnc)', () => {
  it('keeps the source and version info HadeethEnc asks for', () => {
    expect(META.source).toBe('https://hadeethenc.com');
    expect(META.ar.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(META.en.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('every item points to its data file, and each carries its own source and grade', () => {
    expect(ITEMS.length).toBe(3582);
    const files = [...new Set(ITEMS.map((i) => i.c))];
    const seen = new Set<string>();
    for (const c of files) {
      expect(existsSync(`${dir}/h${c}.heen`)).toBe(true);
      for (const r of chunk(c)) {
        expect(r.k).toBeTruthy();
        expect(r.g).toBeTruthy();
        expect(r.x.length).toBeGreaterThan(10);
        expect(r.u).toMatch(/^https:\/\/hadeethenc\.com\//);
        seen.add(r.i);
      }
    }
    for (const i of ITEMS) expect(seen.has(i.id) && i.k && i.g).toBeTruthy();
    expect(seen.size).toBe(ITEMS.length);
  });
  it('some hadith carry an English translation, shown only when present', () => {
    const withEnglish = ITEMS.filter((i) => i.en).length;
    expect(withEnglish).toBeGreaterThan(500);
    expect(withEnglish).toBeLessThan(ITEMS.length);
  });
  it('topics (when the data has them) are consistent', () => {
    for (const i of ITEMS) for (const c of i.cats) expect(getCategory(c)).toBeDefined();
    for (const c of childrenOf(null)) expect(countOf(c.id)).toBeGreaterThan(0);
    for (const c of childrenOf(null)) {
      const ids = itemsOf(c.id).map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it('searches titles in Arabic (with or without vowels) and English', () => {
    const first = ITEMS[0];
    const word = first.ar.split(' ')[1] ?? first.ar;
    expect(searchTitles(word).some((i) => i.id === first.id)).toBe(true);
    expect(searchTitles('')).toEqual([]);
    expect(getItem(first.id)).toBe(first);
  });
  it('every story pairing points to a hadith in the library and a real story unit', () => {
    const links = (JSON.parse(readFileSync(`${__dirname}/../content/hadith/heen/story-links.json`, 'utf8')) as { links: Record<string, string> }).links;
    const units = (JSON.parse(readFileSync(`${__dirname}/../content/story-units.json`, 'utf8')) as { id: string }[]).map((u) => u.id);
    for (const [unit, id] of Object.entries(links)) {
      expect(units).toContain(unit);
      expect(getItem(id)).toBeDefined();
    }
  });
  it('never offers a weak narration or an intimate matter as «حديث اليوم»', () => {
    const days = Array.from({ length: DAILY_ITEMS.length }, (_, i) => hadithOfDay(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)));
    expect(new Set(days.map((d) => d.id)).size).toBe(DAILY_ITEMS.length);
    expect(days.filter((d) => d.d || /ضعيف|موضوع|منكر/.test(d.g) || /جماع|الزنا|حيض/.test(d.ar))).toEqual([]);
    expect(DAILY_ITEMS.length).toBeGreaterThan(3000);
  });
  it('names HadeethEnc.com on no screen: only the sources page credits it', () => {
    for (const lang of ['ar', 'en']) expect(readFileSync(`${__dirname}/../src/i18n/${lang}.json`, 'utf8')).not.toContain('HadeethEnc');
  });
  it('every hadith is in at least one topic and every topic has hadith', () => {
    expect(childrenOf(null).length).toBeGreaterThan(5);
    for (const i of ITEMS) expect(i.cats.length).toBeGreaterThan(0);
    for (const c of childrenOf(null)) expect(itemsOf(c.id).length).toBe(countOf(c.id));
  });
});
