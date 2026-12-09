/** When a new story part opens (F04 "Unlock gating"). Pure: `now` and the stored rows are passed in. */
import { completedOn, recKey, type Records } from '@/features/habit/ladder';
import { findDay, windowEnd } from '@/features/prayer/times';
import type { DayTimes, Prayer } from '@/features/prayer/types';
import { isWeekendDay, type WeekendSetting } from '@/features/quran/weekend';
import { localDayKey, prayerDayKey } from '@/lib/dates';

import { currentPart, type Current } from './journey';
import { partId, unitsOf, type StoryUnit, type Track } from './units';

export type ProgressRow = { unitId: string; part: number; status: string; availableOn: string | null };

export const trackOn = (day: string, weekend: WeekendSetting): Track => (isWeekendDay(day, weekend) ? 'weekend' : 'weekday');

/** The story day (until the next Fajr it is still yesterday) and whether its Isha has come. */
export function storyClock(now: number, days: DayTimes[]) {
  const calendar = localDayKey(new Date(now));
  const times = findDay(days, calendar);
  const day = times ? prayerDayKey(new Date(now), new Date(times.fajr)) : calendar;
  const isha = findDay(days, day)?.isha;
  return { day, afterIsha: isha !== undefined && now >= isha };
}

/**
 * The focus prayers not completed on `day`. A prayer that began before the app started tracking
 * can never be recorded, so it is not asked for.
 */
export function unmetPrayers(
  records: Records,
  awake: Prayer[],
  day: string,
  times: DayTimes | undefined,
  startMs: number,
): Prayer[] {
  return awake.filter((p) => {
    const record = records.get(recKey(day, p));
    if (completedOn(record, day)) return false;
    return !(times && times[p] < startMs && !record);
  });
}

export type Missing = { prayer: Prayer; kind: 'makeUp' | 'answer' };

/** What stands between the user and tonight's new part. Make-ups (possible now) come first. */
export function missingPrayers(input: {
  records: Records;
  awake: Prayer[];
  day: string;
  times: DayTimes | undefined;
  now: number;
  startMs: number;
  paused: boolean;
}): Missing[] {
  const { records, awake, day, times, now, startMs, paused } = input;
  if (paused) return [];
  const list: Missing[] = unmetPrayers(records, awake, day, times, startMs).map((prayer) => {
    const over = records.get(recKey(day, prayer))?.status === 'qada_pending' || (!!times && windowEnd(times, prayer) <= now);
    return { prayer, kind: over ? 'makeUp' : 'answer' };
  });
  return [...list.filter((m) => m.kind === 'makeUp'), ...list.filter((m) => m.kind === 'answer')];
}

export type StoryState =
  | { kind: 'open' | 'waiting' | 'done' | 'unlock'; unit: StoryUnit; part: number }
  | { kind: 'gated'; unit: StoryUnit; part: number; missing: Missing[] }
  | { kind: 'finished' };

const isOpen = (r: ProgressRow) => r.status === 'available' || r.status === 'reading';
const revealedSet = (rows: ProgressRow[]) =>
  new Set(rows.filter((r) => r.status === 'revealed').map((r) => partId(r.unitId, r.part)));
const rowOf = (rows: ProgressRow[], c: Current) => rows.find((r) => r.unitId === c.unit.id && r.part === c.part);

/** Today's state on one track. 'unlock' = every condition is met and the part must now be opened. */
export function decideStory(input: {
  units: StoryUnit[];
  rows: ProgressRow[];
  day: string;
  afterIsha: boolean;
  missing: Missing[];
}): StoryState {
  const { units, rows, day, afterIsha, missing } = input;
  const current = currentPart(units, revealedSet(rows));
  if (!current) return { kind: 'finished' };
  const row = rowOf(rows, current);
  // An open part stays open until it is finished, even on later days.
  if (row && isOpen(row)) return { kind: 'open', ...current };
  // One new part per day.
  if (rows.some((r) => r.availableOn === day)) return { kind: 'done', ...current };
  if (!afterIsha) return { kind: 'waiting', ...current };
  if (missing.length) return { kind: 'gated', ...current, missing };
  return { kind: 'unlock', ...current };
}

/** What the evening of `date` will offer, as far as we know now (for cards scheduled ahead). */
export function offerFor(date: string, rows: ProgressRow[], weekend: WeekendSetting): (Current & { carried: boolean }) | null {
  const current = currentPart(unitsOf(trackOn(date, weekend)), revealedSet(rows));
  if (!current) return null;
  const row = rowOf(rows, current);
  if (row && isOpen(row)) return { ...current, carried: true };
  if (rows.some((r) => r.availableOn === date)) return null;
  return { ...current, carried: false };
}
