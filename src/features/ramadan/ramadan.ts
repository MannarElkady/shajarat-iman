/**
 * Ramadan (M7). Pure: dates come in as 'YYYY-MM-DD' and the app's Umm al-Qura calendar (`hijriOf`).
 * The calendar can differ from the local sighting by a day, so two things correct it (owner, D104):
 * `shift` (−1/0/+1 days, a setting) and, each year, the answers to «هل رُئي الهلال؟» on 29 Sha'ban
 * and 29 Ramadan after Maghrib, which fix the first day and Eid.
 */
import { addDays, localDayKey } from '@/lib/dates';
import { hijriOf } from '@/lib/hijri';

export type RamadanYear = { start?: string; eid?: string };
export type RamadanCtx = { shift: number; years: Record<string, RamadanYear> };

export type RamadanState = { phase: 'none' } | { phase: 'ramadan'; day: number; lastTen: boolean } | { phase: 'eid' };

const NONE: RamadanState = { phase: 'none' };
const key = (d: string) => new Date(`${d}T12:00:00`).getTime();
const between = (a: string, b: string) => Math.round((key(b) - key(a)) / 86_400_000);
export const next = (d: string, n = 1) => localDayKey(addDays(new Date(`${d}T12:00:00`), n));

/** The calendar's date for `d`, moved by the shift setting. */
function hijriShifted(d: string, shift: number) {
  return hijriOf(next(d, -shift));
}

export function ramadanState(d: string, ctx: RamadanCtx): RamadanState {
  const h = hijriShifted(d, ctx.shift);
  if (!h) return NONE;
  // Answers are stored under the Hijri year (Sha'ban 29, Ramadan and Shawwal 1 share it).
  const y = String(h.year);
  const a = ctx.years[y];
  if (a?.eid && d >= a.eid) return d === a.eid ? { phase: 'eid' } : NONE;
  if (a?.start) {
    if (d < a.start) return NONE;
    const day = between(a.start, d) + 1;
    return day <= 30 ? { phase: 'ramadan', day, lastTen: day >= 21 } : NONE;
  }
  if (h.month === 9) return { phase: 'ramadan', day: h.day, lastTen: h.day >= 21 };
  if (h.month === 10 && h.day === 1) return { phase: 'eid' };
  return NONE;
}

export type Question = { kind: 'start' | 'end'; year: string };

/** The yearly question: 29 Sha'ban → is Ramadan tomorrow? 29 Ramadan → is Eid tomorrow? Only after Maghrib, once a year. */
export function pendingQuestion(d: string, afterMaghrib: boolean, ctx: RamadanCtx): Question | null {
  if (!afterMaghrib) return null;
  const h = hijriShifted(d, ctx.shift);
  if (!h) return null;
  const y = String(h.year);
  const a = ctx.years[y] ?? {};
  if (h.month === 8 && h.day === 29 && !a.start) return { kind: 'start', year: y };
  const s = ramadanState(d, ctx);
  if (s.phase === 'ramadan' && s.day === 29 && !a.eid) return { kind: 'end', year: y };
  return null;
}

/** The answer: seen → tomorrow is the first day / Eid; not seen → the day after tomorrow. */
export function answerQuestion(q: Question, d: string, seen: boolean, ctx: RamadanCtx): RamadanCtx {
  const at = next(d, seen ? 1 : 2);
  const cur = ctx.years[q.year] ?? {};
  return { ...ctx, years: { ...ctx.years, [q.year]: q.kind === 'start' ? { ...cur, start: at } : { ...cur, eid: at } } };
}

/** Which night is the coming one (after Maghrib of day D it is night D+1; night N is the eve of day N). */
export function tonightNumber(day: number, afterMaghrib: boolean) {
  return afterMaghrib ? day + 1 : day;
}
export const isOddNight = (n: number) => [21, 23, 25, 27, 29].includes(n);

/** The days of the most recent Ramadan (looking back up to 75 days from `today`, today excluded). */
export function ramadanDays(today: string, ctx: RamadanCtx): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 75; i++) {
    const d = next(today, -i);
    if (ramadanState(d, ctx).phase === 'ramadan') out.push(d);
    else if (out.length) break; // went past the start of that Ramadan
  }
  return out.reverse();
}

/** Ramadan days spent in a pause and not fasted: the make-up fasts (owner: the pause costs nothing, the days stay recordable). */
export function missedFastDays(days: string[], pauses: { startDate: string; endDate: string | null }[], fasts: string[]): string[] {
  const paused = (d: string) => pauses.some((p) => d >= p.startDate && (p.endDate === null || d <= p.endDate));
  return days.filter((d) => paused(d) && !fasts.includes(d));
}

/** When the suhoor reminder is due: `min` minutes before Fajr. */
export const suhoorAt = (fajr: number, min: number) => fajr - min * 60_000;
