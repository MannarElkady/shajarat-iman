/**
 * «من اليوم» in «ما ينتظرك»: today's pop-ups whose time came and are not done. Azkar stay until read, the hadith until
 * opened, Duha and the night prayer until prayed or their time ends, the «أيام العذر» question until answered. Removing
 * one takes it away for that day only. Pure.
 */
import { azkarAt, type AzkarSettings } from '@/features/azkar/azkar';
import type { DailyHadith } from '@/features/hadith/dailySettings';
import type { DayTimes } from '@/features/prayer/types';
import type { NaflKey } from '@/features/prayer/nafl';
import { parseHM } from './pauseTime';

export type PopupKey = 'azkar_morning' | 'azkar_evening' | 'hadith' | NaflKey;

export type PopupInput = {
  now: number;
  /** Today's times; without them there are no azkar. */
  day: DayTimes | undefined;
  /** «أيام العذر»: only the daily question remains. */
  paused: boolean;
  azkar: AzkarSettings;
  /** 'date|morning' / 'date|evening' of the finished lists. */
  azkarDone: string[];
  hadith: DailyHadith;
  /** The time of the «أيام العذر» question ('HH:MM'). */
  askTime: string;
  /** The voluntary prayers that are switched on, with their windows. */
  nafl: { key: NaflKey; from: number; to: number; done: boolean }[];
  /** What was removed (or opened) today. */
  removed: string[];
};

const at = (now: number, hhmm: string) => {
  const { hour, minute } = parseHM(hhmm);
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0).getTime();
};

export function todaysPopups(i: PopupInput): { excusedAsk: boolean; tiles: PopupKey[] } {
  const here = (k: string) => !i.removed.includes(k);
  if (i.paused) return { excusedAsk: here('excused') && i.now >= at(i.now, i.askTime), tiles: [] };
  const tiles: PopupKey[] = [];
  for (const time of ['morning', 'evening'] as const) {
    if (i.day && i.azkar[time].on && i.now >= azkarAt(i.day, time, i.azkar) && !i.azkarDone.includes(`${i.day.date}|${time}`)) tiles.push(`azkar_${time}`);
  }
  for (const n of i.nafl) if (!n.done && i.now >= n.from && i.now <= n.to) tiles.push(n.key);
  if (i.hadith.on && i.now >= at(i.now, i.hadith.time)) tiles.push('hadith');
  return { excusedAsk: false, tiles: tiles.filter(here) };
}
