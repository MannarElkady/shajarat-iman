/**
 * Pure prayer-time logic over fetched days (F02). `now` is always passed in.
 */
import { PRAYERS, type DayTimes, type Prayer } from './types';

export type PrayerEvent = { prayer: Prayer; at: number; date: string };

/** Each prayer's window end (F02 rule 5). */
export function windowEnd(day: DayTimes, prayer: Prayer): number {
  switch (prayer) {
    case 'fajr':
      return day.sunrise;
    case 'dhuhr':
      return day.asr;
    case 'asr':
      return day.maghrib;
    case 'maghrib':
      return day.isha;
    case 'isha':
      return day.midnight;
  }
}

/** All prayer instants in time order. */
export function timeline(days: DayTimes[]): PrayerEvent[] {
  return days
    .flatMap((d) => PRAYERS.map((p) => ({ prayer: p, at: d[p], date: d.date })))
    .sort((a, b) => a.at - b.at);
}

export type PrayerState = {
  /** The last prayer whose time has come (null if none in the data). */
  prev: PrayerEvent | null;
  /** The next prayer to come (null if the data runs out). */
  next: PrayerEvent | null;
  /** The prayer whose window is open right now, if any. */
  current: Prayer | null;
  /** 0–1 progress from prev to next (for the ring arc). */
  progress: number;
};

export function prayerState(now: number, days: DayTimes[]): PrayerState {
  const events = timeline(days);
  let i = events.findIndex((e) => e.at > now);
  if (i === -1) i = events.length;
  const prev = i > 0 ? events[i - 1] : null;
  const next = i < events.length ? events[i] : null;

  let current: Prayer | null = null;
  if (prev) {
    const day = days.find((d) => d.date === prev.date);
    if (day && now < windowEnd(day, prev.prayer)) current = prev.prayer;
  }
  const progress = prev && next ? Math.min(1, Math.max(0, (now - prev.at) / (next.at - prev.at))) : 0;
  return { prev, next, current, progress };
}

export function findDay(days: DayTimes[], date: string): DayTimes | undefined {
  return days.find((d) => d.date === date);
}
