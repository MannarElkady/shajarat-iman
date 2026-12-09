import { getSetting, setSetting } from '@/db/settingsRepo';

import { DEFAULT_REMINDERS, pruneDays, type FastReminders } from './events';

export const loadReminders = (): FastReminders => ({ ...DEFAULT_REMINDERS, ...getSetting<Partial<FastReminders>>('fastRemind', {}) });
export const saveReminders = (s: FastReminders) => setSetting('fastRemind', s);
export const calendarShift = () => getSetting<number>('ramadanShift', 0);

/** Single days the owner asked to be reminded of (the «ذكّرني» button of the day sheet, D150): 'YYYY-MM-DD', never past ones. */
const DAYS_KEY = 'dayRemind';
export const loadDayReminders = (today: string): string[] => pruneDays(getSetting<string[]>(DAYS_KEY, []), today);
export const saveDayReminders = (days: string[]) => setSetting(DAYS_KEY, days);
/** Adds or removes `date`; returns the new list. */
export function toggleDayReminder(date: string, today: string): string[] {
  const cur = loadDayReminders(today);
  const next = cur.includes(date) ? cur.filter((d) => d !== date) : pruneDays([...cur, date], today);
  saveDayReminders(next);
  return next;
}
