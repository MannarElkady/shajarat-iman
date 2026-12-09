/** The pause question's time (D104). Pure. */
export const DEFAULT_PAUSE_ASK = '08:00';

/** «HH:MM» → hour and minute (a bad value falls back to 08:00). */
export function parseHM(hhmm: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  const hour = m ? Number(m[1]) : 8;
  const minute = m ? Number(m[2]) : 0;
  return hour <= 23 && minute <= 59 ? { hour, minute } : { hour: 8, minute: 0 };
}
