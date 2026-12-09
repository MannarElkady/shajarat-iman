/**
 * Pause mode «استراحة» (F03): while a pause is open there are no prayer cards and no qada
 * (auto-qada already skips paused days through `isPausedFn` in prayer/log.ts).
 */
import { desc, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { pausePeriod } from '@/db/schema';

/** Is a pause open right now? */
export function pauseActive(): boolean {
  return !!db.select().from(pausePeriod).where(isNull(pausePeriod.endDate)).get();
}

export function startPause(today: string) {
  if (!pauseActive()) db.insert(pausePeriod).values({ startDate: today }).run();
}

/** Ends the open pause today: today stays paused (no qada for it); cards come back from now on. */
export function endPause(today: string) {
  db.update(pausePeriod).set({ endDate: today }).where(isNull(pausePeriod.endDate)).run();
}

/** Every pause, newest first (private: shown only in Settings, never on the tree). */
export function pausePeriods(): { startDate: string; endDate: string | null }[] {
  return db.select().from(pausePeriod).orderBy(desc(pausePeriod.id)).all().map((p) => ({ startDate: p.startDate, endDate: p.endDate }));
}
