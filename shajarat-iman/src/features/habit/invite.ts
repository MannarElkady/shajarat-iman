/**
 * Ladder invitations (F03): wake the next limb, then add the sunnah one at a time. Pure.
 */
import { addDays, localDayKey } from '@/lib/dates';

import { PRAYERS, type Prayer } from '../prayer/types';
import { completedOn, isSteady, recKey, suggestNextPrayer, type Records } from './ladder';

/** In invitation order. Duha and Qiyam have no fard host: they get their own card (M2). */
export const SUNNAH = [
  'sunnah_fajr',
  'sunnah_maghrib',
  'sunnah_isha',
  'sunnah_dhuhr_after',
  'sunnah_dhuhr_before',
  'sunnah_witr',
  'sunnah_duha',
  'sunnah_qiyam',
] as const;
export type SunnahKey = (typeof SUNNAH)[number];

/** The fard prayer whose card carries each sunnah's chip. */
export const SUNNAH_HOST: Record<SunnahKey, Prayer | null> = {
  sunnah_fajr: 'fajr',
  sunnah_maghrib: 'maghrib',
  sunnah_isha: 'isha',
  sunnah_dhuhr_after: 'dhuhr',
  sunnah_dhuhr_before: 'dhuhr',
  sunnah_witr: 'isha',
  sunnah_duha: null,
  sunnah_qiyam: null,
};

export const INVITE_WAIT_MS = 7 * 24 * 3_600_000;

export type Invitation = { kind: 'fard'; prayer: Prayer } | { kind: 'sunnah'; key: SunnahKey };

const back = (today: string, n: number) => localDayKey(addDays(new Date(`${today}T12:00:00`), -n));

/** On how many of the last `days` days (today included) the prayer was completed. */
export function daysDone(records: Records, prayer: Prayer, today: string, days: number): number {
  let n = 0;
  for (let i = 0; i < days; i++) {
    const d = back(today, i);
    if (completedOn(records.get(recKey(d, prayer)), d)) n++;
  }
  return n;
}

/** A sunnah is steady like a fard limb: ≥5 of 7 days, 2 weeks running. `done` holds 'date|key'. */
export function sunnahSteady(done: Set<string>, key: string, today: string): boolean {
  const week = (from: number) => {
    let n = 0;
    for (let i = from; i < from + 7; i++) if (done.has(`${back(today, i)}|${key}`)) n++;
    return n;
  };
  return week(0) >= 5 && week(7) >= 5;
}

export type InviteInput = {
  records: Records;
  sunnahDone: Set<string>;
  awake: Prayer[];
  unlocked: string[];
  today: string;
  now: number;
  lastInviteAt: number | null;
  paused: boolean;
};

export function nextInvitation(i: InviteInput): Invitation | null {
  if (i.paused || !i.awake.length) return null;
  if (i.lastInviteAt && i.now - i.lastInviteAt < INVITE_WAIT_MS) return null;

  if (i.awake.length < PRAYERS.length) {
    if (!i.awake.every((p) => isSteady(i.records, p, i.today))) return null;
    const prayer = suggestNextPrayer(i.records, i.awake, i.today);
    return prayer ? { kind: 'fard', prayer } : null;
  }

  const key = SUNNAH.find((k) => !i.unlocked.includes(k));
  if (!key) return null;
  const last = i.unlocked[i.unlocked.length - 1];
  const ready = last
    ? sunnahSteady(i.sunnahDone, last, i.today)
    : PRAYERS.every((p) => daysDone(i.records, p, i.today, 21) >= 18); // 85% of 3 weeks
  return ready ? { kind: 'sunnah', key } : null;
}
