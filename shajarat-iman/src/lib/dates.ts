/**
 * Day keys (03-architecture "Day-key note"): we use the local calendar date, except that
 * an answer given after midnight but before that day's Fajr belongs to the previous day
 * (Isha after midnight). Engines never call `new Date()` themselves — `now` is passed in.
 */

/** 'YYYY-MM-DD' for the local calendar date of `d`. */
export function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** The date `days` days before/after `d` (local calendar, DST-safe). */
export function addDays(d: Date, days: number): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes(), d.getSeconds());
  return out;
}

/**
 * The prayer-day key for an event at `at`.
 * `fajrOfThatDate` is the Fajr time on the local calendar date of `at`.
 * Anything before that Fajr belongs to the previous day.
 */
export function prayerDayKey(at: Date, fajrOfThatDate: Date): string {
  if (at.getTime() < fajrOfThatDate.getTime()) return localDayKey(addDays(at, -1));
  return localDayKey(at);
}
