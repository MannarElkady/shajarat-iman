/** The bundled Quran content (tools/build-content.mts). Surah files load on first use. */
import meta from '../../../content/quran/meta.json';
import { SURAH_LOADERS } from '../../../content/quran';

export type SurahContent = {
  n: number;
  /** Shown above the surah; null for al-Fatiha (it is ayah 1) and at-Tawbah. */
  basmala: string | null;
  ar: string[];
  en: string[];
  enNotes: string[];
  tafsirAr: string[];
  /** '' where the published English Al-Mukhtasar has no entry. */
  tafsirEn: string[];
};

export type SurahInfo = { n: number; ar: string; en: string; meaning: string; ayahs: number; type: 'meccan' | 'medinan' };

export const SURAHS = meta.surahs as SurahInfo[];
export const JUZ_STARTS = meta.juz as { surah: number; ayah: number }[];

export function loadSurah(n: number): SurahContent {
  return SURAH_LOADERS[n - 1]();
}
