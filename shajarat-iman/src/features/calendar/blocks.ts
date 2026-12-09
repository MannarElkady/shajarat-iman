/**
 * Prayer blocks in the phone calendar (M8, D104). Pure: what events should exist, and what to
 * create or delete to get there. An event named «مشغول» of N minutes starts at each adhan; a
 * calendar that syncs to Outlook/Teams then shows the owner as busy for those minutes.
 */
import { PRAYERS, type DayTimes, type Prayer } from '@/features/prayer/types';

export type BlockSettings = {
  on: boolean;
  calendarId: string | null;
  minutes: 5 | 10 | 15;
  /** What colleagues see: «مشغول» or «الصلاة». */
  title: 'busy' | 'prayer';
  prayers: Record<Prayer, boolean>;
};

export const DEFAULT_BLOCKS: BlockSettings = {
  on: false,
  calendarId: null,
  minutes: 10,
  title: 'busy',
  prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
};

export type Block = { key: string; start: number; end: number };
/** What was written: the event id and the times it was written with. */
export type Written = Record<string, { id: string; start: number; end: number }>;

const DAYS_AHEAD = 7;

/** The blocks wanted: each enabled prayer of the coming days, not already started. */
export function plannedBlocks(days: DayTimes[], s: BlockSettings, now: number): Block[] {
  if (!s.on || !s.calendarId) return [];
  const horizon = now + DAYS_AHEAD * 86_400_000;
  const out: Block[] = [];
  for (const d of days) {
    for (const p of PRAYERS) {
      if (!s.prayers[p]) continue;
      const start = d[p];
      if (start <= now || start > horizon) continue;
      out.push({ key: `${d.date}|${p}`, start, end: start + s.minutes * 60_000 });
    }
  }
  return out;
}

export type Diff = { create: Block[]; remove: { key: string; id: string }[] };

/** Events to add (new or moved) and events to delete (no longer wanted, moved, or in the past). Idempotent. */
export function diffBlocks(wanted: Block[], written: Written, now: number): Diff {
  const want = new Map(wanted.map((b) => [b.key, b]));
  const remove: Diff['remove'] = [];
  const create: Block[] = [];
  for (const [key, w] of Object.entries(written)) {
    const b = want.get(key);
    if (!b || b.start !== w.start || b.end !== w.end) remove.push({ key, id: w.id });
    else if (w.end < now) remove.push({ key, id: w.id });
  }
  const kept = new Set(Object.keys(written).filter((k) => !remove.some((r) => r.key === k)));
  for (const b of wanted) if (!kept.has(b.key)) create.push(b);
  return { create, remove };
}
