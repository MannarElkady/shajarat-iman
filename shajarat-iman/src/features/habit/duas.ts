import duas from '../../../content/prayer-duas.json';

export type Dua = (typeof duas.inPrayer)[number];

export const AFTER_ADHAN = duas.afterAdhan;
/** The dua after wudu (Muslim 234; at-Tirmidhi 55): an accordion on every prayer card. */
export const WUDU = duas.wudu;
export const PRAYER_DUAS: Dua[] = duas.inPrayer;

const dayNumber = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
};

/**
 * The dua of the day (F10 "Dua rotation"): it rotates daily through the list, so with 10 duas
 * the same one never comes back within 7 days. Deterministic for a date.
 */
export function duaForDay(dateKey: string, list: Dua[] = PRAYER_DUAS): Dua {
  const n = list.length;
  return list[((dayNumber(dateKey) % n) + n) % n];
}
