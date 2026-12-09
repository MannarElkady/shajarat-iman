/**
 * «الأدعية» (design §٤٢): the duas grouped by occasion. The index holds ids only; every text is one the app already has
 * (azkar, the prayer duas, or the bundled HadeethEnc hadith) and keeps its own source. An occasion with no resolvable
 * text is not shown.
 */
import data from '../../../content/dua-occasions.json';
import { getItem, type HeenItem } from '@/features/hadith/heenIndex';
import { AFTER_ADHAN, PRAYER_DUAS, WUDU, type Dua } from '@/features/habit/duas';

export type OccasionIcon = 'leaf' | 'hands' | 'plane' | 'moon';
export type Occasion = { id: string; ar: string; en: string; icon: OccasionIcon; azkar?: boolean; prayer?: string[]; heen?: string[] };

const RAW = data.occasions as Occasion[];

const PRAYER_BY_ID = new Map<string, Dua>([[AFTER_ADHAN.id, AFTER_ADHAN as unknown as Dua], [WUDU.id, WUDU as unknown as Dua], ...PRAYER_DUAS.map((d): [string, Dua] => [d.id, d])]);

export type OccasionItem = { kind: 'prayer'; dua: Dua } | { kind: 'heen'; item: HeenItem };

/** The texts of one occasion, in the order of the index; ids that do not resolve are dropped. */
export function itemsOf(o: Occasion): OccasionItem[] {
  const out: OccasionItem[] = [];
  for (const id of o.prayer ?? []) {
    const dua = PRAYER_BY_ID.get(id);
    if (dua) out.push({ kind: 'prayer', dua });
  }
  for (const id of o.heen ?? []) {
    const item = getItem(id);
    if (item) out.push({ kind: 'heen', item });
  }
  return out;
}

/** The occasions that have something to show (the azkar one always does: it opens the Azkar screen). */
export const OCCASIONS: Occasion[] = RAW.filter((o) => o.azkar || itemsOf(o).length > 0);
export const getOccasion = (id: string) => OCCASIONS.find((o) => o.id === id);
/** The occasions listed in «الحديث والأدعية» (design §٤٣): morning and evening azkar have their own card, so they are not repeated here. */
export const LIBRARY_OCCASIONS: Occasion[] = OCCASIONS.filter((o) => !o.azkar);
export const getPrayerDua = (id: string) => PRAYER_BY_ID.get(id);
