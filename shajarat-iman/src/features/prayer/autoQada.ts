import { windowEnd } from './times';
import { PRAYERS, type DayTimes, type Prayer } from './types';

/**
 * Prayers whose time has ended with no answer (they become qada, source `auto`, F03): only from
 * `since` (the day tracking started), never for a prayer whose time began before tracking started
 * (`startMs`, the moment onboarding finished: a Fajr missed before install is not the user's
 * qada), and never on paused days.
 */
export function planAutoQada(
  now: number,
  days: DayTimes[],
  answered: Set<string>,
  since: string,
  isPaused: (date: string) => boolean = () => false,
  startMs = 0,
): { date: string; prayer: Prayer }[] {
  const out: { date: string; prayer: Prayer }[] = [];
  for (const d of days) {
    if (d.date < since || isPaused(d.date)) continue;
    for (const p of PRAYERS) {
      if (d[p] >= startMs && windowEnd(d, p) <= now && !answered.has(`${d.date}|${p}`)) out.push({ date: d.date, prayer: p });
    }
  }
  return out;
}
