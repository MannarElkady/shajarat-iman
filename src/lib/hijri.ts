import type { HijriDate } from '@/features/prayer/types';

// One formatter and one memo for the whole app (D149): building an Intl formatter per call made the calendar slow
// (a month view asked for ~100 dates, the «coming up» list for ~400).
let fmt: Intl.DateTimeFormat | null | undefined;
const memo = new Map<string, HijriDate | null>();

/** The Umm al-Qura date of a local 'YYYY-MM-DD', from the device's Intl; null when the device cannot. */
export function hijriOf(dateKey: string): HijriDate | null {
  const hit = memo.get(dateKey);
  if (hit !== undefined) return hit;
  let out: HijriDate | null = null;
  try {
    if (fmt === undefined) fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
    if (fmt) {
      const [y, m, d] = dateKey.split('-').map(Number);
      const parts = fmt.formatToParts(new Date(y, m - 1, d, 12));
      const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
      const r = { day: get('day'), month: get('month'), year: get('year') };
      out = r.day > 0 && r.month > 0 && r.year > 0 ? r : null;
    }
  } catch {
    fmt = null;
    out = null;
  }
  if (memo.size > 4000) memo.clear();
  memo.set(dateKey, out);
  return out;
}
