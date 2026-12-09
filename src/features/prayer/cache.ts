/**
 * Keeps the fetched months on the phone (D51) so times and the adhan keep working through
 * short outages. Months are refetched only when missing or when the settings change.
 */
import { getSetting, setSetting } from '@/db/settingsRepo';
import { addDays } from '@/lib/dates';

import { fetchMonth } from './aladhan';
import type { CalcSettings, DayTimes } from './types';

const KEY = 'prayerCache';

type Cache = { key: string; months: Record<string, DayTimes[]> };

export const cacheKey = (s: CalcSettings) =>
  JSON.stringify([s.lat.toFixed(4), s.lng.toFixed(4), s.method, s.school, s.tune]);

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Months needed around `now`: yesterday (for the last prayer), today and 3 days ahead (the schedule). */
export function neededMonths(now: Date): string[] {
  return [...new Set([ym(addDays(now, -1)), ym(now), ym(addDays(now, 3))])];
}

const flatten = (months: Record<string, DayTimes[]>) =>
  Object.values(months)
    .flat()
    .sort((a, b) => a.fajr - b.fajr);

export function cachedDays(s: CalcSettings): DayTimes[] {
  const c = getSetting<Cache | null>(KEY, null);
  return c && c.key === cacheKey(s) ? flatten(c.months) : [];
}

/**
 * Make sure the needed months are cached, fetching what is missing.
 * Returns the days available (cached or fresh) and whether a fetch failed.
 */
export async function ensureDays(
  s: CalcSettings,
  now: Date,
  fetcher: typeof fetchMonth = fetchMonth,
): Promise<{ days: DayTimes[]; failed: boolean }> {
  const key = cacheKey(s);
  const stored = getSetting<Cache | null>(KEY, null);
  const months = stored && stored.key === key ? { ...stored.months } : {};
  const needed = neededMonths(now);
  let failed = false;
  for (const m of needed.filter((m) => !months[m])) {
    const [y, mo] = m.split('-').map(Number);
    try {
      months[m] = await fetcher(s, y, mo);
    } catch {
      failed = true;
    }
  }
  // Keep only what is still useful (the needed months).
  const kept = Object.fromEntries(Object.entries(months).filter(([m]) => needed.includes(m)));
  setSetting<Cache>(KEY, { key, months: kept });
  return { days: flatten(kept), failed };
}
