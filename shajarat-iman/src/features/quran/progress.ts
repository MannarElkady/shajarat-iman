/** Per-surah progress and the reading-position rule (M3). Pure. */
import { ayahKey, type AyahRef } from './mushaf';

export type Position = AyahRef & { source: 'scroll' | 'tafsir' };

/** How many ayat of the surah are recorded in the open khatma. */
export function surahSeen(seen: Set<string>, surah: number, ayahs: number): number {
  let n = 0;
  for (let a = 1; a <= ayahs; a++) if (seen.has(ayahKey(surah, a))) n++;
  return n;
}

/** 0–1 */
export const surahFraction = (seen: Set<string>, surah: number, ayahs: number) => (ayahs ? surahSeen(seen, surah, ayahs) / ayahs : 0);

/**
 * Scrolling saves «where I stopped» unless the stored place is a tafsir the reader opened in this same
 * surah: «تابع من حيث توقفت» = the last ayah whose tafsir was read (owner, D104).
 */
export function scrollMaySave(stored: Position | null, surah: number): boolean {
  return !(stored && stored.source === 'tafsir' && stored.surah === surah);
}
