/** Where the reader is on a track, and when the next story session is. Pure. */
import { isWeekendDay, weekdayOf, type WeekendSetting } from '@/features/quran/weekend';
import { addDays, localDayKey } from '@/lib/dates';

import { partId, type StoryUnit, type Track } from './units';

export type Current = { unit: StoryUnit; part: number };

export const revealedCount = (unit: StoryUnit, revealed: Set<string>) =>
  unit.parts.filter((_, i) => revealed.has(partId(unit.id, i + 1))).length;

export const isUnitDone = (unit: StoryUnit, revealed: Set<string>) => revealedCount(unit, revealed) === unit.parts.length;

/** The first part not yet revealed, in track order. null when the whole track is done. */
export function currentPart(units: StoryUnit[], revealed: Set<string>): Current | null {
  for (const unit of units) {
    const i = unit.parts.findIndex((_, p) => !revealed.has(partId(unit.id, p + 1)));
    if (i >= 0) return { unit, part: i + 1 };
  }
  return null;
}

/** The Journey: finished units, the current part, the next unit (locked) and whether more follow. */
export function journeyState(units: StoryUnit[], revealed: Set<string>) {
  const done = units.filter((u) => isUnitDone(u, revealed));
  const current = currentPart(units, revealed);
  const after = current ? units.slice(units.indexOf(current.unit) + 1).filter((u) => !isUnitDone(u, revealed)) : [];
  return { done, current, next: after[0] ?? null, later: after.length > 1 };
}

export type When = { kind: 'tomorrow' } | { kind: 'weekend' } | { kind: 'weekday'; day: number };

/** The next day after `todayKey` that offers this track (D63): tomorrow, the next weekend, or a weekday. */
export function nextSession(track: Track, todayKey: string, weekend: WeekendSetting): When {
  const [y, m, d] = todayKey.split('-').map(Number);
  for (let offset = 1; offset <= 7; offset++) {
    const key = localDayKey(addDays(new Date(y, m - 1, d), offset));
    if (isWeekendDay(key, weekend) !== (track === 'weekend')) continue;
    if (offset === 1) return { kind: 'tomorrow' };
    return track === 'weekend' ? { kind: 'weekend' } : { kind: 'weekday', day: weekdayOf(key) };
  }
  return { kind: 'tomorrow' };
}
