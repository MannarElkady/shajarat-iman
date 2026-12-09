/** The make-up list (D-QadaClock): which prayers are missed, in what order, and how they are named. Pure. */
import { addDays, localDayKey } from '@/lib/dates';

import { planAutoQada } from '../prayer/autoQada';
import type { DayTimes, Prayer } from '../prayer/types';

export type MissedPrayer = { id: number; date: string; prayer: Prayer };
export type DayName = { kind: 'today' } | { kind: 'yesterday' } | { kind: 'date'; date: string };

/** Oldest first, then prayer order inside a day. */
export function orderMissed<T extends MissedPrayer>(list: T[]): T[] {
  const order = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || order.indexOf(a.prayer) - order.indexOf(b.prayer));
}

export function dayName(date: string, today: string): DayName {
  if (date === today) return { kind: 'today' };
  const yesterday = localDayKey(addDays(new Date(`${today}T12:00:00`), -1));
  return date === yesterday ? { kind: 'yesterday' } : { kind: 'date', date };
}

/** At most 5 rows show; the rest fold into «و٣ أخرى». */
export const VISIBLE_ROWS = 5;
export function splitRows<T>(rows: T[]): { shown: T[]; hidden: number } {
  return { shown: rows.slice(0, VISIBLE_ROWS), hidden: Math.max(0, rows.length - VISIBLE_ROWS) };
}

/** The first missed prayer, for the single line of the card and the strip: the oldest. */
export const firstMissed = <T extends MissedPrayer>(list: T[]): T | null => orderMissed(list)[0] ?? null;

/**
 * The prayers (as 'date|prayer' keys, oldest first) that will be missed when a card shows at `atMs`: the
 * make-ups still open now, and prayers whose time ends before then without an answer. Pure.
 */
export function missedBy(
  atMs: number,
  days: DayTimes[],
  open: MissedPrayer[],
  logged: Set<string>,
  since: string,
  startMs: number,
  isPaused: (date: string) => boolean,
): string[] {
  const keys = new Set<string>(open.map((q) => `${q.date}|${q.prayer}`));
  for (const q of planAutoQada(atMs, days, logged, since, isPaused, startMs)) keys.add(`${q.date}|${q.prayer}`);
  const order = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const at = (k: string) => [k.slice(0, 10), order.indexOf(k.slice(11))] as const;
  return [...keys].sort((a, b) => {
    const [da, pa] = at(a);
    const [db, pb] = at(b);
    return da.localeCompare(db) || pa - pb;
  });
}
