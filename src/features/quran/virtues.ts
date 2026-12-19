/**
 * «فضل السورة» (D172, design §٥٦): authentic hadith on the virtue of a surah for whoever recites it, word for word with the
 * narrator, source, number and grade (Dorar.net and the bundled HadeethEnc library). Only surahs with a sahih or hasan hadith
 * have entries; every other surah shows nothing. No text is written by the app.
 */
import data from '../../../content/quran/virtues.json';

export type Virtue = {
  surahs: number[];
  ar: string;
  /** The HadeethEnc translation (library hadith only). */
  en?: string;
  narrator?: string;
  source: string;
  sourceEn?: string;
  number?: string;
  grade: string;
  gradeEn?: string;
  /** The source page (Dorar.net). */
  url?: string;
  /** The hadith id in the app's library (opens its page). */
  heen?: string;
  /** The part of the surah the hadith is about («آية الكرسي»). */
  part?: string;
  partEn?: string;
};

export const VIRTUES = data as Virtue[];

const BY_SURAH = new Map<number, Virtue[]>();
for (const v of VIRTUES) for (const s of v.surahs) BY_SURAH.set(s, [...(BY_SURAH.get(s) ?? []), v]);

/** The virtues of a surah (1–114), in the approved order; [] when it has none. */
export const virtuesOf = (surah: number): Virtue[] => BY_SURAH.get(surah) ?? [];
export const hasVirtue = (surah: number) => BY_SURAH.has(surah);
