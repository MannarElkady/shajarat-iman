import { getSetting, setSetting } from '@/db/settingsRepo';

import type { RamadanCtx } from './ramadan';

export const loadRamadanCtx = (): RamadanCtx => ({
  shift: getSetting<number>('ramadanShift', 0),
  years: getSetting<RamadanCtx['years']>('ramadanYears', {}),
});
export const saveRamadanYears = (years: RamadanCtx['years']) => setSetting('ramadanYears', years);

/** The days fasted (a lantern each), as 'YYYY-MM-DD'. Private: never leaves the phone. */
export const getFasts = () => getSetting<string[]>('fasts', []);
export function setFast(date: string, on: boolean) {
  const cur = getFasts().filter((d) => d !== date);
  setSetting('fasts', on ? [...cur, date].sort() : cur);
}

/** Minutes before Fajr for the suhoor reminder (default 30). */
export const getSuhoorMin = () => getSetting<number>('suhoorMin', 30);

/** How many of the paused-Ramadan days were made up since (a count; the days themselves are not tracked). */
export const getFastsMadeUp = () => getSetting<number>('fastsMadeUp', 0);
export const setFastsMadeUp = (n: number) => setSetting('fastsMadeUp', n);
