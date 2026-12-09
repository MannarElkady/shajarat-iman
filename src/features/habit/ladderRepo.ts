/**
 * Ladder storage (F03): what is awake or unlocked, the 7-day wait, milestones, sunnah records.
 */
import { eq, gte } from 'drizzle-orm';

import { db } from '@/db/client';
import { ladderState, milestone, prayerLog } from '@/db/schema';
import { localDayKey } from '@/lib/dates';

import { awakeLimbs } from '../prayer/log';
import { PRAYERS, type Prayer } from '../prayer/types';
import type { Anchor } from './anchors';
import type { SunnahKey } from './invite';
import { saveAnchor, saveAwake } from './planRepo';

export function loadLadder() {
  const awake = awakeLimbs(); // creates the row if needed
  const row = db.select().from(ladderState).where(eq(ladderState.id, 1)).get();
  return {
    awake,
    sunnahUnlocked: JSON.parse(row?.sunnahUnlocked ?? '[]') as string[],
    lastInviteAt: row?.lastInviteAt ?? null,
  };
}

/** «ليس الآن» (and every answered invitation): no invitation for 7 days. */
export function deferInvite(now = Date.now()) {
  awakeLimbs();
  db.update(ladderState).set({ lastInviteAt: now, updatedAt: now }).where(eq(ladderState.id, 1)).run();
}

/** Inserted once, never deleted (D30). The tree shows them in M5. */
export function addMilestone(id: string, now = Date.now()) {
  db.insert(milestone)
    .values({ id, reachedAt: now, date: localDayKey(new Date(now)) })
    .onConflictDoNothing()
    .run();
}

/** «تم» on the awakening sheet: the limb joins `awake` for good (D32) with its plan. */
export function acceptFard(prayer: Prayer, plan: Anchor, now = Date.now()) {
  const current = awakeLimbs();
  const awake = PRAYERS.filter((p) => current.includes(p) || p === prayer);
  saveAwake(awake, now);
  saveAnchor(plan, now);
  deferInvite(now);
  addMilestone(`ladder_${prayer}`, now);
  if (awake.length === PRAYERS.length) addMilestone('all_fard', now);
}

export function acceptSunnah(key: SunnahKey, now = Date.now()) {
  const { sunnahUnlocked } = loadLadder();
  if (sunnahUnlocked.includes(key)) return;
  db.update(ladderState)
    .set({ stage: 'sunnah', sunnahUnlocked: JSON.stringify([...sunnahUnlocked, key]), lastInviteAt: now, updatedAt: now })
    .where(eq(ladderState.id, 1))
    .run();
  if (!sunnahUnlocked.length) addMilestone('first_sunnah', now);
}

/** Recorded sunnah since `since`, as 'date|key'. */
export function loadSunnahDone(since: string): Set<string> {
  const rows = db.select().from(prayerLog).where(gte(prayerLog.date, since)).all();
  return new Set(rows.filter((r) => r.prayer.startsWith('sunnah_')).map((r) => `${r.date}|${r.prayer}`));
}

/** Turn a voluntary prayer on or off from «خطتي» (no invitation wait involved). */
export function setSunnahEnabled(key: SunnahKey, on: boolean, now = Date.now()) {
  const { sunnahUnlocked } = loadLadder();
  const has = sunnahUnlocked.includes(key);
  if (on === has) return;
  const next = on ? [...sunnahUnlocked, key] : sunnahUnlocked.filter((k) => k !== key);
  db.update(ladderState).set({ sunnahUnlocked: JSON.stringify(next), updatedAt: now }).where(eq(ladderState.id, 1)).run();
}
