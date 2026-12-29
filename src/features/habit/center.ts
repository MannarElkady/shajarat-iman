/**
 * «ما ينتظرك» (design «ثمار الغصن»): every card of Today and every notification of the day, except the prayer times (they
 * are on the ring). Only the story stays under the tree. A timed card comes when its notification is due and leaves when
 * done, when its time ends, or when put away for that day; a notification switched off has no card. Pure.
 */
import { azkarAt, type AzkarSettings } from '@/features/azkar/azkar';
import { fastReminders, occasionReminders, type FastId, type FastReminders, type OccKind } from '@/features/calendar/events';
import type { DailyHadith } from '@/features/hadith/dailySettings';
import { fridayHour, isFriday, jumuahEnds, reminderAt } from '@/features/prayer/jumuah';
import type { NaflKey } from '@/features/prayer/nafl';
import type { DayTimes } from '@/features/prayer/types';
import { suhoorAt } from '@/features/ramadan/ramadan';
import type { SceneKind } from '@/features/rewards/living/scenes';
import { addDays, localDayKey } from '@/lib/dates';
import { parseHM } from './pauseTime';

/** The order of the drawer: what passes soon, what waits for an answer, today's, then what has no hurry. */
export const CENTER_ORDER: readonly SceneKind[] = [
  'iftar', 'eid', 'suhoor', 'fridayHour', 'duha', 'qiyam',
  'travel', 'excused', 'spell', 'fast', 'fastYesterday', 'ramadanAsk', 'qada',
  'azkarMorning', 'azkarEvening', 'hadith', 'jumuah', 'tomorrowFast', 'occasion',
  'fastQada', 'fastReview', 'weekly', 'invite', 'season', 'backup',
];
/** These pass soon: their rim is gold, and the arch glows while one waits. */
const NOW: ReadonlySet<SceneKind> = new Set(['iftar', 'eid', 'suhoor', 'fridayHour', 'duha', 'qiyam']);
export const isNow = (k: SceneKind) => NOW.has(k);

export const centerOrder = (due: Partial<Record<SceneKind, boolean>>): SceneKind[] => CENTER_ORDER.filter((k) => due[k]);

export type TimedInput = {
  now: number;
  /** Today's date key and times; without the times only what follows the clock is known. */
  today: string;
  day: DayTimes | undefined;
  /** «أيام العذر»: only the daily question remains of these. */
  paused: boolean;
  azkar: AzkarSettings;
  /** 'date|morning' / 'date|evening' of the finished lists. */
  azkarDone: string[];
  hadith: DailyHadith;
  /** The time of the «أيام العذر» question ('HH:MM'). */
  askTime: string;
  /** The voluntary prayers that are switched on, with their windows. */
  nafl: { key: NaflKey; from: number; to: number; done: boolean }[];
  ramadan: boolean;
  suhoorMin: number;
  /** The mosque's Jumu'ah time; whether Friday's Dhuhr is answered. */
  mosque: string | null;
  jumuahAnswered: boolean;
  reminders: FastReminders;
  shift: number;
  /** Days chosen with «ذكّرني». */
  myDays: string[];
  /** What was put away (or opened) today. */
  removed: string[];
};

export type Timed = {
  due: Partial<Record<SceneKind, boolean>>;
  /** Tomorrow's fast: the calendar's ids, or empty for a day chosen with «ذكّرني». */
  tomorrow: { date: string; ids: FastId[] } | null;
  occasion: OccKind | null;
};

const at = (now: number, hhmm: string) => {
  const { hour, minute } = parseHM(hhmm);
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0).getTime();
};

export function timedCards(i: TimedInput): Timed {
  const due: Timed['due'] = {};
  const here = (k: SceneKind) => !i.removed.includes(k);
  if (i.paused) {
    due.excused = here('excused') && i.now >= at(i.now, i.askTime);
    return { due, tomorrow: null, occasion: null };
  }
  const { day, now, today } = i;
  if (day) {
    if (i.ramadan) due.suhoor = now >= suhoorAt(day.fajr, i.suhoorMin) && now < day.fajr;
    const friday = isFriday(day.date);
    if (friday && i.reminders.fridayHour) due.fridayHour = now >= fridayHour(day).from && now < fridayHour(day).to;
    const from = friday ? reminderAt(day, i.mosque) : null;
    if (from !== null) due.jumuah = !i.jumuahAnswered && now >= from && now < jumuahEnds(day, i.mosque);
    for (const time of ['morning', 'evening'] as const) {
      due[time === 'morning' ? 'azkarMorning' : 'azkarEvening'] = i.azkar[time].on && now >= azkarAt(day, time, i.azkar) && !i.azkarDone.includes(`${day.date}|${time}`);
    }
  }
  for (const n of i.nafl) due[n.key === 'sunnah_duha' ? 'duha' : 'qiyam'] = !n.done && now >= n.from && now <= n.to;
  due.hadith = i.hadith.on && now >= at(now, i.hadith.time);

  // The calendar's evening reminders, the same rule as their notifications: asked from the start of time, so that one
  // whose hour has passed today is still listed.
  const evening = at(now, i.reminders.time);
  const next = localDayKey(addDays(new Date(`${today}T12:00:00`), 1));
  const fast = fastReminders(today, 0, i.reminders, i.shift, 1).find((r) => r.date === today);
  const tomorrow = now >= evening && (fast || i.myDays.includes(next)) ? { date: next, ids: fast?.ids ?? [] } : null;
  const occasion = now >= evening ? (occasionReminders(today, 0, i.reminders, i.shift, 0)[0]?.kind ?? null) : null;
  due.tomorrowFast = !!tomorrow;
  due.occasion = !!occasion;

  for (const k of Object.keys(due) as SceneKind[]) if (!here(k)) due[k] = false;
  return { due, tomorrow, occasion };
}
