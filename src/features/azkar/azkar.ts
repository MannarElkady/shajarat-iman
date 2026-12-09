/**
 * Morning / evening azkar cards and the tasbeeh whisper (M12). Pure planning: no expo, no i18n.
 * Standalone by design (owner): nothing is recorded, no tree element, no counting.
 */
import { PRAYERS, type DayTimes } from '@/features/prayer/types';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export type AzkarTime = 'morning' | 'evening';
export type AzkarSound = 'silent' | 'chime' | 'vibrate';
export type AzkarSettings = {
  morning: { on: boolean; offsetMin: number };
  evening: { on: boolean; offsetMin: number };
  sound: AzkarSound;
};
export type EveryMin = 5 | 10 | 15 | 30 | 60 | 120 | 180 | 240;
/** How long the whisper stays on screen (D136), seconds. */
export type HoldSec = 5 | 10 | 15 | 20 | 30;
export type TasbeehSettings = { on: boolean; everyMin: EveryMin; from: string; to: string; phrases: string[]; holdSec: HoldSec };

export const DEFAULT_AZKAR: AzkarSettings = { morning: { on: true, offsetMin: 30 }, evening: { on: true, offsetMin: 30 }, sound: 'silent' };
export const DEFAULT_TASBEEH: TasbeehSettings = { on: false, everyMin: 120, from: '08:00', to: '22:00', phrases: [], holdSec: 10 };
export const HOLD_CHOICES: HoldSec[] = [5, 10, 15, 20, 30];
export const EVERY_CHOICES: EveryMin[] = [5, 10, 15, 30, 60, 120, 180, 240];
/** At most this many whispers are scheduled ahead (the plan is rebuilt whenever the app opens). */
export const MAX_WHISPERS = 150;
export const OFFSET_CHOICES = [0, 10, 15, 20, 30, 45, 60, 90, 120];

export type AzkarSlot = { id: string; key: string; date: string; time: AzkarTime; atMs: number; windowEndMs: number };
export type TasbeehSlot = { id: string; key: string; date: string; atMs: number; windowEndMs: number; phraseId: string };

/** Morning = Fajr + offset, evening = Asr + offset. */
export const azkarAt = (day: DayTimes, time: AzkarTime, s: AzkarSettings) => (time === 'morning' ? day.fajr + s.morning.offsetMin * MIN : day.asr + s.evening.offsetMin * MIN);

/** The cards for the next 3 days, each open for 3 hours. */
export function azkarSlots(now: number, days: DayTimes[], s: AzkarSettings): AzkarSlot[] {
  const out: AzkarSlot[] = [];
  for (const d of days) {
    for (const time of ['morning', 'evening'] as const) {
      if (!s[time].on) continue;
      const atMs = azkarAt(d, time, s);
      if (atMs <= now || atMs > now + 3 * DAY) continue;
      const key = `${d.date}|azkar_${time}`;
      out.push({ id: key, key, date: d.date, time, atMs, windowEndMs: atMs + 3 * 60 * MIN });
    }
  }
  return out;
}

const clock = (date: string, hhmm: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).getTime();
};

/** Tasbeeh whispers: every N minutes between the chosen hours, skipping ±15 min around each prayer, at most 150. */
export function tasbeehSlots(now: number, days: DayTimes[], t: TasbeehSettings, allPhrases: string[]): TasbeehSlot[] {
  if (!t.on) return [];
  const list = t.phrases.length ? t.phrases : allPhrases;
  if (!list.length) return [];
  const out: TasbeehSlot[] = [];
  days.forEach((d, di) => {
    const end = clock(d.date, t.to);
    let n = 0;
    for (let at = clock(d.date, t.from); at < end; at += t.everyMin * MIN, n++) {
      if (at <= now || at > now + 3 * DAY) continue;
      if (PRAYERS.some((p) => Math.abs(at - d[p]) <= 15 * MIN)) continue;
      const hhmm = new Date(at);
      const key = `${d.date}|tasbeeh|${String(hhmm.getHours()).padStart(2, '0')}${String(hhmm.getMinutes()).padStart(2, '0')}`;
      out.push({ id: key, key, date: d.date, atMs: at, windowEndMs: at + 10 * MIN, phraseId: list[(di * 1000 + n) % list.length] });
    }
  });
  return out.sort((a, b) => a.atMs - b.atMs).slice(0, MAX_WHISPERS);
}

/** The azkar screen opens on the morning list before noon and on the evening list after (D138). */
export const defaultAzkarTime = (d: Date): AzkarTime => (d.getHours() < 12 ? 'morning' : 'evening');
