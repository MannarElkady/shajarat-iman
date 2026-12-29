/**
 * Jumu'ah on Friday (D92–D94). Pure. On Friday the Dhuhr limb is named «الجمعة»; its record stays
 * `dhuhr`. Jumu'ah has no qada of its own: whoever does not catch it prays Dhuhr, and only Dhuhr
 * can become qada.
 */
import { anchorInstant } from '../habit/anchors';
import { windowEnd } from './times';
import type { DayTimes, Prayer } from './types';

const MIN = 60_000;
/** How long Jumu'ah (khutbah + prayer) is taken to last after its time. */
export const JUMUAH_LENGTH_MIN = 60;
/** The reminder comes this long before Jumu'ah (D93). */
export const REMINDER_BEFORE_MIN = 60;

/** 'YYYY-MM-DD' is a Friday (local calendar). */
export const isFriday = (date: string) => new Date(`${date}T12:00:00`).getDay() === 5;

/** Is the mosque time ('HH:mm') inside that day's Dhuhr window? */
export function mosqueTimeValid(day: DayTimes, hhmm: string): boolean {
  const at = anchorInstant(day, 'dhuhr', hhmm);
  return at >= day.dhuhr && at < windowEnd(day, 'dhuhr');
}

/** When Jumu'ah is on that Friday: the mosque time if set and valid (D94), else the Dhuhr time. */
export function jumuahAt(day: DayTimes, mosque: string | null): number {
  return mosque && mosqueTimeValid(day, mosque) ? anchorInstant(day, 'dhuhr', mosque) : day.dhuhr;
}

/** The moment Jumu'ah is over: after it, an unanswered Friday Dhuhr is named «الظهر» again. */
export const jumuahEnds = (day: DayTimes, mosque: string | null) => jumuahAt(day, mosque) + JUMUAH_LENGTH_MIN * MIN;

const HOUR = 60 * MIN;

/** «ساعة الإجابة»: the last hour before Maghrib of a Friday. */
export const fridayHour = (day: DayTimes) => ({ from: day.maghrib - HOUR, to: day.maghrib });

/** The Friday reminder time (D93), or null when it would fall before Fajr. */
export function reminderAt(day: DayTimes, mosque: string | null): number | null {
  const at = jumuahAt(day, mosque) - REMINDER_BEFORE_MIN * MIN;
  return at > day.fajr ? at : null;
}

export type NameKey = Prayer | 'jumuah';

/**
 * The i18n key under `prayers.` for a prayer on a date.
 * - Not a Friday Dhuhr → the prayer itself.
 * - A qada → 'dhuhr' (no qada for Jumu'ah).
 * - Answered → 'jumuah'.
 * - Unanswered → 'jumuah' until Jumu'ah is over (`now >= endsAt`), then 'dhuhr'.
 */
export function nameKey(
  prayer: Prayer,
  date: string,
  o: { status?: 'prayed' | 'late' | 'qada_pending'; now?: number; endsAt?: number } = {},
): NameKey {
  if (prayer !== 'dhuhr' || !isFriday(date)) return prayer;
  if (o.status === 'qada_pending') return 'dhuhr';
  if (o.status) return 'jumuah';
  if (o.now !== undefined && o.endsAt !== undefined && o.now >= o.endsAt) return 'dhuhr';
  return 'jumuah';
}
