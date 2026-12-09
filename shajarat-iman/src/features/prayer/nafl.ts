/**
 * Voluntary prayers with no fard host: Duha (morning) and Qiyam al-Layl (night). Pure.
 * Duha: from 20 min after sunrise until 10 min before Dhuhr. Qiyam: the last third of the night
 * (Maghrib → next Fajr), key-dated to the day of Isha.
 */
import type { DayTimes } from './types';

export const NAFL = ['sunnah_duha', 'sunnah_qiyam'] as const;
export type NaflKey = (typeof NAFL)[number];
export const isNafl = (k: string): k is NaflKey => (NAFL as readonly string[]).includes(k);

const MIN = 60_000;
const DAY = 24 * 3_600_000;

export type NaflWindow = { key: NaflKey; start: number; end: number; remindAt: number };

export function duhaWindow(day: DayTimes): NaflWindow {
  const start = day.sunrise + 20 * MIN;
  return { key: 'sunnah_duha', start, end: day.dhuhr - 10 * MIN, remindAt: start };
}

/** `nextFajr` is tomorrow's Fajr when known; else today's + 24 h. */
export function qiyamWindow(day: DayTimes, nextFajr?: number): NaflWindow {
  const end = nextFajr ?? day.fajr + DAY;
  const lastThird = end - (end - day.maghrib) / 3;
  return { key: 'sunnah_qiyam', start: day.isha, end, remindAt: Math.round(lastThird) };
}

export function naflWindow(key: NaflKey, day: DayTimes, nextFajr?: number): NaflWindow {
  return key === 'sunnah_duha' ? duhaWindow(day) : qiyamWindow(day, nextFajr);
}

/** The pill state on the ring: 'open' inside the window, 'soon' before it, 'over' after. */
export function naflPhase(w: NaflWindow, now: number): 'soon' | 'open' | 'over' {
  if (now < w.start) return 'soon';
  return now <= w.end ? 'open' : 'over';
}
