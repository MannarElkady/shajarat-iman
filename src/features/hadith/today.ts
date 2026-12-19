/**
 * «حديث اليوم» (D172): one agreed-upon hadith a day, chosen by the local date, so it is the same for everyone that day and
 * the same in the library, in «البستان» and on the card over apps. Pure.
 */
import { ITEMS, type HeenItem } from './heenIndex';

/** 'YYYY-MM-DD' of a local day. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The hadith of a day ('YYYY-MM-DD', the local date; today by default). */
export function hadithOfDay(date: string = localDate()): HeenItem {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return ITEMS[((day % ITEMS.length) + ITEMS.length) % ITEMS.length];
}
