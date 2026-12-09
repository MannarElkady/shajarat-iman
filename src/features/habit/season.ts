/** Fresh starts (F03): the 1st of each Hijri month (1 Ramadan included). Pure. */
import type { HijriDate } from '../prayer/types';

/** 'year-month' on a landmark day, else null. One card per key. */
export function seasonKey(hijri: HijriDate | undefined): string | null {
  return hijri && hijri.day === 1 ? `${hijri.year}-${hijri.month}` : null;
}
