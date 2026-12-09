/**
 * Anchor & Ladder rules (F03). Pure functions over day records; `today` is passed in.
 */
import { addDays, localDayKey } from '@/lib/dates';

import { PRAYERS, type Prayer } from '../prayer/types';

export type Status = 'prayed' | 'late' | 'qada_pending';

/** What is known about one prayer on one day. */
export type DayRecord = {
  date: string;
  prayer: Prayer;
  status: Status;
  /** The local day the qada was made up, if it was. */
  qadaDoneOn?: string | null;
};

export type Records = Map<string, DayRecord>;

export const recKey = (date: string, prayer: string) => `${date}|${prayer}`;

export function toRecords(list: DayRecord[]): Records {
  return new Map(list.map((r) => [recKey(r.date, r.prayer), r]));
}

/** A prayer counts on its day when prayed / late, or made up on that same day (F03 "Daily target"). */
export function completedOn(r: DayRecord | undefined, date: string): boolean {
  if (!r) return false;
  if (r.status === 'prayed' || r.status === 'late') return true;
  return r.qadaDoneOn === date;
}

const keyFor = (today: string, back: number) => localDayKey(addDays(new Date(`${today}T12:00:00`), -back));

/** «العشاء ٥ من ٧ أيام»: on how many of the last 7 days (today included) the prayer was completed. */
export function weekCount(records: Records, prayer: Prayer, today: string, offsetDays = 0): number {
  let n = 0;
  for (let i = offsetDays; i < offsetDays + 7; i++) {
    const d = keyFor(today, i);
    if (completedOn(records.get(recKey(d, prayer)), d)) n++;
  }
  return n;
}

/** Today's target (F03): every awake limb completed, or the day is paused. */
export function targetProgress(records: Records, awake: Prayer[], today: string) {
  const done = awake.filter((p) => completedOn(records.get(recKey(today, p)), today)).length;
  return { done, total: awake.length, met: done === awake.length };
}

/** The awake prayers not completed yet today, in prayer order (the «what is left» line under the tree, D139). */
export function remainingToday(records: Records, awake: Prayer[], today: string): Prayer[] {
  return awake.filter((p) => !completedOn(records.get(recKey(today, p)), today));
}

/** Steady = ≥5 of 7 days in each of the last 2 consecutive weeks (F03 "Ladder progression"). */
export function isSteady(records: Records, prayer: Prayer, today: string): boolean {
  return weekCount(records, prayer, today, 0) >= 5 && weekCount(records, prayer, today, 7) >= 5;
}

const TIE_ORDER: Prayer[] = ['maghrib', 'isha', 'dhuhr', 'asr', 'fajr'];

/** The sleeping limb to suggest next: the one logged most in the last 14 days; ties by TIE_ORDER. */
export function suggestNextPrayer(records: Records, awake: Prayer[], today: string): Prayer | null {
  const sleeping = PRAYERS.filter((p) => !awake.includes(p));
  if (!sleeping.length) return null;
  const score = (p: Prayer) => weekCount(records, p, today, 0) + weekCount(records, p, today, 7);
  return [...sleeping].sort((a, b) => score(b) - score(a) || TIE_ORDER.indexOf(a) - TIE_ORDER.indexOf(b))[0];
}

/** The default focus before «خطتك» exists (M3a, D56): Maghrib and Isha. */
export const DEFAULT_AWAKE: Prayer[] = ['maghrib', 'isha'];
