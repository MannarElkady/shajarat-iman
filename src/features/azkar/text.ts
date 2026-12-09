import data from '../../../content/azkar.json';
import { loadSurah, SURAHS } from '@/features/quran/content';
import { localizeDigits, type DigitStyle } from '@/lib/digits';

export type AzkarItem = {
  id: string;
  /** Quran ranges [surah, from, to]: the text comes from the app's Quran content. */
  q?: number[][];
  ar?: string;
  en?: string;
  repeat: number;
  src: { ar: string; en: string };
};

export const MORNING = data.morning as AzkarItem[];
export const EVENING = data.evening as AzkarItem[];
export const TASBEEH = data.tasbeeh as { id: string; ar: string; en: string }[];
export const TASBEEH_IDS = TASBEEH.map((x) => x.id);

export const listFor = (time: 'morning' | 'evening') => (time === 'morning' ? MORNING : EVENING);

/** The text of one item: Quran ranges are read from the surah content; the rest are stored as written. */
export function itemText(item: AzkarItem, lang: 'ar' | 'en'): string {
  if (!item.q) return (lang === 'en' ? item.en : item.ar) ?? '';
  return item.q
    .map(([surah, from, to]) => {
      const c = loadSurah(surah);
      const lines = lang === 'en' ? c.en : c.ar;
      return lines.slice(from - 1, to).join(' ');
    })
    .join('\n');
}

export const tasbeehText = (id: string, lang: 'ar' | 'en') => {
  const p = TASBEEH.find((x) => x.id === id) ?? TASBEEH[0];
  return lang === 'en' ? p.en : p.ar;
};

/** One block of an item: each surah of a Quran item separately (shown with a ۞ between, D138), or the whole text. */
export function itemParts(item: AzkarItem, lang: 'ar' | 'en'): string[] {
  if (!item.q) return [itemText(item, lang)];
  return item.q.map(([surah, from, to]) => {
    const c = loadSurah(surah);
    return (lang === 'en' ? c.en : c.ar).slice(from - 1, to).join(' ');
  });
}

/** The small name above an item (D138): Quran items by surah and ayah from the mushaf data; «سيد الاستغفار»; else none. */
export function itemName(item: AzkarItem, lang: 'ar' | 'en', digits: DigitStyle, named: (key: string) => string | null): string | null {
  const own = named(item.id);
  if (!item.q) return own;
  const surahName = (n: number) => (lang === 'en' ? SURAHS[n - 1].en : SURAHS[n - 1].ar);
  if (item.q.length === 1) {
    const [n, from, to] = item.q[0];
    const where = `${surahName(n)} ${localizeDigits(from === to ? `${from}` : `${from}–${to}`, digits)}`;
    return own ? `${own} · ${where}` : where;
  }
  return item.q.map(([n]) => surahName(n)).join(' · ');
}
