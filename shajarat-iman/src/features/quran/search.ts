/**
 * Searching the Quran (design §٣٩): surah names and numbers, and the words of any ayah (no tashkeel; hamza, ta marbuta
 * and ya folded as in `normalizeArabic`). The index of the 6,236 ayat is built once, a few surahs at a time, so the
 * first search never freezes the screen. Pure apart from reading the bundled surah files.
 */
import { asciiDigits, letters, normalizeArabic } from '@/features/hadith/text';

import { loadSurah, SURAHS } from './content';

export type AyahHit = { surah: number; ayah: number; text: string };
export type SearchResult = { surahs: number[]; ayat: AyahHit[]; total: number };

type Row = { surah: number; ayah: number; norm: string };
let index: Row[] = [];
let built = 0;
let pending: Promise<void> | null = null;

const CHUNK = 12;

/** The mushaf spells a few words with a small alef («الصلوة»); search them the way people write them («الصلاة»). */
const fold = (s: string) => s.replace(/(صل|زك|حي|من|نج|غد|مشك)وه/g, '$1اه');
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭ]/;

const addSurahs = (from: number, to: number) => {
  for (let n = from; n <= to && n <= SURAHS.length; n++) {
    loadSurah(n).ar.forEach((text, i) => index.push({ surah: n, ayah: i + 1, norm: fold(letters(text).text) }));
  }
};

/** Builds the whole index at once (tests, and when a caller can afford it). */
export function buildIndexNow() {
  if (built < SURAHS.length) {
    addSurahs(built + 1, SURAHS.length);
    built = SURAHS.length;
  }
}

/** Builds the index in slices between frames; the promise resolves when it is complete. */
export function ensureIndex(): Promise<void> {
  if (built >= SURAHS.length) return Promise.resolve();
  if (pending) return pending;
  pending = new Promise<void>((resolve) => {
    const step = () => {
      addSurahs(built + 1, built + CHUNK);
      built = Math.min(SURAHS.length, built + CHUNK);
      if (built >= SURAHS.length) {
        pending = null;
        resolve();
      } else setTimeout(step, 0);
    };
    setTimeout(step, 0);
  });
  return pending;
}

export const indexReady = () => built >= SURAHS.length;

/** Surahs whose number, Arabic name, English name or meaning matches. */
export function searchSurahs(query: string): number[] {
  const q = asciiDigits(query).trim();
  if (!q) return [];
  if (/^\d+$/.test(q)) {
    const n = Number(q);
    return n >= 1 && n <= SURAHS.length ? [n] : [];
  }
  const words = normalizeArabic(q).split(/\s+/).filter(Boolean);
  return SURAHS.filter((s) => {
    const hay = normalizeArabic(`${s.ar} ${s.en} ${s.meaning}`);
    return words.every((w) => hay.includes(w.replace(/^ال/, '')) || hay.includes(w));
  }).map((s) => s.n);
}

/** Ayat whose letters contain every word of the query (the query's own tashkeel is ignored). At most `limit` are returned; `total` counts them all. */
export function searchAyat(query: string, limit = 200): { hits: AyahHit[]; total: number } {
  const words = normalizeArabic(asciiDigits(query)).split(/\s+/)
    .map((w) => fold(letters(w).text))
    .filter((w) => w.length > 0);
  if (!words.length || words.join('').length < 2) return { hits: [], total: 0 };
  const hits: AyahHit[] = [];
  let total = 0;
  for (const row of index) {
    if (!words.every((w) => row.norm.includes(w))) continue;
    total++;
    if (hits.length < limit) hits.push({ surah: row.surah, ayah: row.ayah, text: loadSurah(row.surah).ar[row.ayah - 1] });
  }
  return { hits, total };
}

export function searchQuran(query: string, limit = 200): SearchResult {
  const { hits, total } = searchAyat(query, limit);
  return { surahs: searchSurahs(query), ayat: hits, total };
}

/** Pieces of `text` split at the first match of each query word, for highlighting: [{ text, hit }]. */
export function highlight(text: string, query: string): { text: string; hit: boolean }[] {
  const words = normalizeArabic(query).split(/\s+/).map((w) => letters(w).text).filter(Boolean);
  const m = letters(text);
  const folded = fold(m.text);
  const ranges: [number, number][] = [];
  for (const w of words) {
    const q = fold(w);
    const i = folded.indexOf(q);
    if (i < 0) continue;
    let end = m.at[i + q.length - 1] + 1;
    while (end < text.length && MARK.test(text[end])) end++; // keep the vowel marks of the last letter
    ranges.push([m.at[i], end]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [a, b] of merged) {
    if (a > at) out.push({ text: text.slice(at, a), hit: false });
    out.push({ text: text.slice(a, b), hit: true });
    at = b;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out.length ? out : [{ text, hit: false }];
}
