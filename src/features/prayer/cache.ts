/**
 * Keeps the fetched months on the phone (D51) so times and the adhan keep working through
 * short outages. Months are refetched only when missing or when the settings change.
 */
import { getSetting, setSetting } from '@/db/settingsRepo';
import { addDays } from '@/lib/dates';

import { fetchMonth } from './aladhan';
import { PRAYERS, type CalcSettings, type DayTimes, type Tune } from './types';

const KEY = 'prayerCache';

type Cache = { key: string; months: Record<string, DayTimes[]> };

export const cacheKey = (s: CalcSettings) => JSON.stringify([s.lat.toFixed(4), s.lng.toFixed(4), s.method, s.school]);

/** Each prayer moved by its minutes (`sign` -1 takes them away again). */
const shifted = (days: DayTimes[], tune: Tune, sign: 1 | -1 = 1): DayTimes[] =>
  days.map((d) => {
    const out = { ...d };
    for (const p of PRAYERS) out[p] = d[p] + sign * tune[p] * 60_000;
    return out;
  });

/**
 * The saved months for these settings, without minute adjustments. Versions before this one saved them
 * with the adjustments already in and named in the key: those are taken out, so nothing is lost offline.
 */
function savedCache(s: CalcSettings): Cache | null {
  const c = getSetting<Cache | null>(KEY, null);
  if (!c) return null;
  const key = JSON.parse(c.key) as [string, string, number, number, Tune?];
  const tune = key[4];
  if (!tune || JSON.stringify(key.slice(0, 4)) !== cacheKey(s)) return c;
  return { key: cacheKey(s), months: Object.fromEntries(Object.entries(c.months).map(([m, d]) => [m, shifted(d, tune, -1)])) };
}

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** The months to keep around `now`: last month, this one and the next two, so weeks without network lose nothing. */
export function neededMonths(now: Date): string[] {
  return [-1, 0, 1, 2].map((k) => ym(new Date(now.getFullYear(), now.getMonth() + k, 1)));
}

const flatten = (months: Record<string, DayTimes[]>) =>
  Object.values(months)
    .flat()
    .sort((a, b) => a.fajr - b.fajr);

export function cachedDays(s: CalcSettings): DayTimes[] {
  const c = savedCache(s);
  return c && c.key === cacheKey(s) ? shifted(flatten(c.months), s.tune) : [];
}

/**
 * Make sure the needed months are cached, fetching what is missing.
 * Returns the days available (cached or fresh) and whether a fetch failed for a month needed now
 * (yesterday to 3 days ahead); a later month that fails is fetched another time.
 */
export async function ensureDays(
  s: CalcSettings,
  now: Date,
  fetcher: typeof fetchMonth = fetchMonth,
): Promise<{ days: DayTimes[]; failed: boolean }> {
  const key = cacheKey(s);
  const stored = savedCache(s);
  const months = stored && stored.key === key ? { ...stored.months } : {};
  const needed = neededMonths(now);
  const soon = [ym(addDays(now, -1)), ym(now), ym(addDays(now, 3))];
  let failed = false;
  // Together: on a bad network they would otherwise wait out their time limits one after another.
  await Promise.all(
    needed
      .filter((m) => !months[m])
      .map(async (m) => {
        const [y, mo] = m.split('-').map(Number);
        try {
          months[m] = await fetcher(s, y, mo);
        } catch {
          if (soon.includes(m)) failed = true;
        }
      }),
  );
  // Keep only what is still useful (the needed months).
  const kept = Object.fromEntries(Object.entries(months).filter(([m]) => needed.includes(m)));
  // Times saved for other settings stay until the new ones are really here.
  if (!(failed && stored && stored.key !== key)) setSetting<Cache>(KEY, { key, months: kept });
  return { days: shifted(flatten(kept), s.tune), failed };
}
