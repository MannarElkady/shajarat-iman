/**
 * «قضاء رمضان»: what is owed for the days of Ramadan that were not fasted. Pure.
 *
 * Nothing owed is stored: it is worked out from the answers, the lasting reasons, «أيام العذر» and the days fasted, so a
 * correction to any of them corrects the count. Only what was made up or paid is stored, and it settles the oldest first.
 * One day counts once: «أيام العذر» wins over a reason, and a day fasted owes nothing.
 */
import rulings from '../../../content/fasting-rulings.json';

import { next, ramadanState, type RamadanCtx } from './ramadan';
import { hijriOf } from '@/lib/hijri';

export type Reason = 'ill' | 'lasting' | 'travel' | 'old' | 'need' | 'ate' | 'baby' | 'excused';
export type Owed = 'qada' | 'fidya';
export const owedFor = (r: Reason) => (rulings.owed as Record<Reason, Owed>)[r];
export const sourceOf = (r: Reason) => (rulings.source as Partial<Record<Reason, { ar: string; en: string }>>)[r];
/** These are never asked about daily: they hold until the end of the month. */
export const forTheMonth = (r: Reason) => r === 'old' || r === 'lasting';

/** A reason lasting more than a day; `end` null = still going. It never reaches past its own Ramadan. */
export type Spell = { start: string; end: string | null; reason: Reason };
/** Days from before the app knew: a number per Ramadan and reason. */
export type Extra = { year: number; reason: Reason; n: number };
export type FastLog = { answers: Record<string, Reason>; spells: Spell[]; extra: Extra[]; madeUp: number; fidyaPaid: number };
export type Pause = { startDate: string; endDate: string | null };

export type Status = 'fasted' | Reason | null;
export type RamadanDay = { date: string; year: number; day: number; status: Status };

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export const paused = (date: string, pauses: Pause[]) => pauses.some((p) => date >= p.startDate && (p.endDate === null || date <= p.endDate));

export const spellOn = (date: string, spells: Spell[]) =>
  [...spells].reverse().find((s) => date >= s.start && (s.end === null || date <= s.end) && daysBetween(s.start, date) < 30);

export function statusOf(date: string, log: FastLog, fasts: ReadonlySet<string>, pauses: Pause[]): Status {
  if (fasts.has(date)) return 'fasted';
  if (paused(date, pauses)) return 'excused';
  return log.answers[date] ?? spellOn(date, log.spells)?.reason ?? null;
}

/** Every Ramadan day from `from` to `today`, both included. */
export function ramadanDaysBetween(from: string, today: string, ctx: RamadanCtx): { date: string; year: number; day: number }[] {
  const out: { date: string; year: number; day: number }[] = [];
  for (let d = from; d <= today; d = next(d)) {
    const s = ramadanState(d, ctx);
    if (s.phase === 'ramadan') out.push({ date: d, year: hijriOf(d)?.year ?? 0, day: s.day });
  }
  return out;
}

export type Summary = {
  /** Still owed. */
  qada: number;
  fidya: number;
  /** Ramadans with their days, newest first. */
  years: { year: number; days: RamadanDay[] }[];
};

export function summarise(days: { date: string; year: number; day: number }[], log: FastLog, fasts: string[], pauses: Pause[]): Summary {
  const fasted = new Set(fasts);
  const all = days.map((d) => ({ ...d, status: statusOf(d.date, log, fasted, pauses) }));
  const total = (o: Owed) =>
    all.filter((d) => d.status && d.status !== 'fasted' && owedFor(d.status) === o).length + log.extra.filter((e) => owedFor(e.reason) === o).reduce((n, e) => n + e.n, 0);
  const years = [...new Set(all.map((d) => d.year))].sort((a, b) => b - a).map((year) => ({ year, days: all.filter((d) => d.year === year) }));
  return { qada: Math.max(0, total('qada') - log.madeUp), fidya: Math.max(0, total('fidya') - log.fidyaPaid), years };
}

/** Days side by side with the same reason, as one row. */
export function runs(days: RamadanDay[]): { from: RamadanDay; to: RamadanDay; reason: Reason; dates: string[] }[] {
  const out: { from: RamadanDay; to: RamadanDay; reason: Reason; dates: string[] }[] = [];
  for (const d of days) {
    if (!d.status || d.status === 'fasted') continue;
    const last = out[out.length - 1];
    if (last && last.reason === d.status && d.day === last.to.day + 1) {
      last.to = d;
      last.dates.push(d.date);
    } else out.push({ from: d, to: d, reason: d.status, dates: [d.date] });
  }
  return out;
}

/** The spell still going on `today`, if this is still its Ramadan. */
export function openSpell(today: string, log: FastLog, ctx: RamadanCtx): { spell: Spell; day: number } | null {
  if (ramadanState(today, ctx).phase !== 'ramadan') return null;
  const spell = spellOn(today, log.spells);
  return spell && spell.end === null ? { spell, day: daysBetween(spell.start, today) + 1 } : null;
}
