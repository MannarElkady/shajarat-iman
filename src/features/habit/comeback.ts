/**
 * Comeback card (F10): the key of the previous occurrence of this prayer, if the app was tracking
 * it. The native card checks at show time whether that key was prayed. Pure.
 */
import { addDays, localDayKey } from '@/lib/dates';

import { findDay } from '../prayer/times';
import type { DayTimes, Prayer } from '../prayer/types';

export function prevOccurrenceKey(
  date: string,
  prayer: Prayer,
  days: DayTimes[],
  startMs: number,
  isPaused: (date: string) => boolean,
): string {
  const prev = localDayKey(addDays(new Date(`${date}T12:00:00`), -1));
  const day = findDay(days, prev);
  if (!day || day[prayer] < startMs || isPaused(prev)) return '';
  return `${prev}|${prayer}`;
}
