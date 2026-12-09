import { getSetting, setSetting } from '@/db/settingsRepo';

/**
 * Reciters offered for ayah-by-ayah recitation (M11). `folder` = the reciter's folder on everyayah.com (128 kbps).
 */
export const RECITERS = [
  { key: 'alafasy', folder: 'Alafasy_128kbps', ar: 'مشاري العفاسي', en: 'Mishary Alafasy' },
  { key: 'husary', folder: 'Husary_128kbps', ar: 'محمود خليل الحصري', en: 'Mahmoud Khalil Al-Husary' },
  { key: 'minshawi', folder: 'Minshawy_Murattal_128kbps', ar: 'محمد صديق المنشاوي', en: 'Mohamed Siddiq Al-Minshawi' },
] as const;

export type Reciter = (typeof RECITERS)[number];

const KEY = 'reciter';

export function getReciter(): Reciter {
  const k = getSetting<string>(KEY, RECITERS[0].key);
  return RECITERS.find((r) => r.key === k) ?? RECITERS[0];
}

export function setReciter(key: string): Reciter {
  const r = RECITERS.find((x) => x.key === key) ?? RECITERS[0];
  setSetting(KEY, r.key);
  return r;
}

/** The next reciter in the list (the chip in the ayah sheet cycles through them). */
export function nextReciter(current: Reciter): Reciter {
  return RECITERS[(RECITERS.findIndex((r) => r.key === current.key) + 1) % RECITERS.length];
}
