/** The reflection table (F06): one row per ISO week, written once (done or skipped). */
import { db } from '@/db/client';
import { reflection } from '@/db/schema';

import { milestoneRows } from '@/features/rewards/milestonesRepo';

import type { Helped } from './weekly';

/** Week keys that already have a row. */
export function reflectionDone(): Set<string> {
  return new Set(db.select({ k: reflection.weekKey }).from(reflection).all().map((r) => r.k));
}

/** Save the week. A skipped week has empty `helped` and no next step. */
export function saveReflection(a: { weekKey: string; helped: Helped[]; nextStep: string | null }, now = Date.now()) {
  db.insert(reflection)
    .values({ weekKey: a.weekKey, helped: JSON.stringify(a.helped), nextStep: a.nextStep, createdAt: now })
    .onConflictDoNothing()
    .run();
}

/** Days the fruit appeared (read only when the weekly card is due). */
export const fruitDates = () => milestoneRows().map((m) => m.date);
