/**
 * «صمت الصلاة» (design §٤٢): the phone is turned to vibrate or silent for a while after the adhan and given back before
 * the next prayer. Pure: which alarms to hand to the native side. The adhan is never muted: the start comes a minute
 * after the adhan time (and the native side waits further while the adhan still plays), and the window always ends
 * 90 seconds before the prayer's own window does.
 */
import { getSetting, setSetting } from '@/db/settingsRepo';
import { PRAYERS, type DayTimes, type Prayer } from '@/features/prayer/types';
import { timeline, windowEnd } from '@/features/prayer/times';
import type { OverlayEntry } from '../../../modules/prayer-overlay';

export const MUTE_MINUTES = [10, 20, 30, 45] as const;
export type MuteMinutes = (typeof MUTE_MINUTES)[number];
export type MuteMode = 'vibrate' | 'silent';
export type MuteSettings = { on: boolean; minutes: MuteMinutes; mode: MuteMode; prayers: Prayer[] };

export const DEFAULT_MUTE: MuteSettings = { on: false, minutes: 20, mode: 'vibrate', prayers: [...PRAYERS] };

export const getMute = (): MuteSettings => ({ ...DEFAULT_MUTE, ...getSetting<Partial<MuteSettings>>('mute', {}) });
export const setMute = (m: MuteSettings) => setSetting('mute', m);

const MIN = 60_000;
/** The start comes this long after the adhan time; the native side waits more while the adhan is still playing. */
export const START_AFTER_MS = 60_000;
/** The silence always ends this long before the prayer's window does. */
export const END_BEFORE_MS = 90_000;

/** The start alarms for the next days (3 by default). One per prayer; nothing when off or in the past. */
export function muteEntries(now: number, days: DayTimes[], s: MuteSettings, horizonDays = 3, rtl = true): OverlayEntry[] {
  if (!s.on || s.prayers.length === 0) return [];
  const horizon = now + horizonDays * 24 * 60 * MIN;
  const out: OverlayEntry[] = [];
  for (const e of timeline(days)) {
    if (e.at > horizon) break;
    if (!s.prayers.includes(e.prayer)) continue;
    const day = days.find((d) => d.date === e.date);
    if (!day) continue;
    const hardEnd = windowEnd(day, e.prayer) - END_BEFORE_MS;
    const start = e.at + START_AFTER_MS;
    if (start <= now || hardEnd <= start) continue;
    out.push({
      id: `mute|${e.date}|${e.prayer}`,
      key: `mute|${e.date}|${e.prayer}`,
      date: e.date,
      prayer: e.prayer,
      kind: 'mute',
      atMs: start,
      windowEndMs: hardEnd,
      rtl,
      prayedStatus: 'prayed',
      s: { minutes: String(s.minutes), mode: s.mode },
    });
  }
  return out;
}
