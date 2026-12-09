/**
 * Weekend days (F04, D62): any 1–3 days of the week, chosen in Settings → More. On a weekend day the
 * Journey offers the long story automatically (D63). A change applies from the next day, so the track
 * of a day that has already started never changes. Pure.
 */
import { addDays, localDayKey } from '@/lib/dates';

/** Days are JS `Date.getDay()` numbers: 0 = Sunday … 5 = Friday, 6 = Saturday. */
export type WeekendSetting = { days: number[]; prev?: number[]; from?: string };

export const DEFAULT_WEEKEND: WeekendSetting = { days: [5, 6] };
export const WEEKEND_MIN = 1;
export const WEEKEND_MAX = 3;
/** The day chips in Settings: Saturday first, Friday last (D-More). */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];
/** Reading order in sentences («الجمعة والسبت», «السبت والأحد»): Monday first. */
const LABEL_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** The weekday number of a 'YYYY-MM-DD' key, in local time. */
export function weekdayOf(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/** The weekend days in force on that date: the previous choice until a change takes effect. */
export function daysOn(dateKey: string, s: WeekendSetting): number[] {
  if (s.prev && s.from && dateKey < s.from) return s.prev;
  return s.days;
}

export function isWeekendDay(dateKey: string, s: WeekendSetting): boolean {
  return daysOn(dateKey, s).includes(weekdayOf(dateKey));
}

/** Toggle one day, keeping 1–3 days. Returns null when the tap is not allowed (none left, or a 4th day). */
export function toggleDay(days: number[], day: number): number[] | null {
  const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
  if (next.length < WEEKEND_MIN || next.length > WEEKEND_MAX) return null;
  return LABEL_ORDER.filter((d) => next.includes(d));
}

/** The setting after the user picks `days` on `today`: today keeps what it had; tomorrow uses the new days. */
export function changeWeekend(s: WeekendSetting, days: number[], today: Date): WeekendSetting {
  return { days, prev: daysOn(localDayKey(today), s), from: localDayKey(addDays(today, 1)) };
}

/** «الجمعة والسبت» / «Fri, Sat and Sun»: names in reading order, joined with the language's separators. */
export function joinDays(days: number[], name: (d: number) => string, sep: string, and: string): string {
  const names = LABEL_ORDER.filter((d) => days.includes(d)).map(name);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(sep)}${and}${names[names.length - 1]}`;
}
