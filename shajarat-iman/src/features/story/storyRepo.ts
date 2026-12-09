/** Reading marks and revealed parts (F04). */
import { and, eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { ayahRead, unitProgress } from '@/db/schema';
import { addMilestone } from '@/features/habit/ladderRepo';
import { ayahKey } from '@/features/quran/mushaf';
import { markSeen } from '@/features/quran/readingRepo';
import { dayOf, type Blossom } from '@/features/rewards/history';
import { localDayKey } from '@/lib/dates';

import type { ProgressRow } from './gate';
import { isUnitDone } from './journey';
import { getUnit, partId, type StoryUnit } from './units';

export function readKeys(unitId: string): Set<string> {
  return new Set(db.select({ k: ayahRead.ayahKey }).from(ayahRead).where(eq(ayahRead.unitId, unitId)).all().map((r) => r.k));
}

/** Every ayah marked in any story (units never share an ayah). */
export function allReadKeys(): Set<string> {
  return new Set(db.select({ k: ayahRead.ayahKey }).from(ayahRead).all().map((r) => r.k));
}

export function revealedParts(): Set<string> {
  const rows = db.select().from(unitProgress).where(eq(unitProgress.status, 'revealed')).all();
  return new Set(rows.map((r) => partId(r.unitId, r.part)));
}

/** One blossom per revealed part, oldest first (F05 §3). */
export function blossomRows(): Blossom[] {
  return db
    .select()
    .from(unitProgress)
    .where(eq(unitProgress.status, 'revealed'))
    .all()
    .sort((a, b) => (a.revealedAt ?? 0) - (b.revealedAt ?? 0))
    .map((r) => ({
      id: `blossom:${r.unitId}:${r.part}`,
      unitId: r.unitId,
      part: r.part,
      date: dayOf(r.revealedAt ?? 0),
      large: getUnit(r.unitId)?.track === 'weekend',
    }));
}

export function progressRows(): ProgressRow[] {
  return db
    .select()
    .from(unitProgress)
    .all()
    .map((r) => ({ unitId: r.unitId, part: r.part, status: r.status, availableOn: r.availableOn }));
}

/** Opens a part for reading on the story day `day` (F04 "Unlock gating"). */
export function offerPart(unit: StoryUnit, part: number, day: string) {
  db.insert(unitProgress).values({ unitId: unit.id, part, status: 'available', availableOn: day }).onConflictDoNothing().run();
}

/** Has this part been opened (reading or already revealed)? The reader refuses the others. */
export function isPartStarted(unitId: string, part: number): boolean {
  return progressRows().some((r) => r.unitId === unitId && r.part === part && r.status !== 'locked');
}

/** «قرأتها» on one ayah (or its undo). A read ayah also counts for the khatma (source journey). */
export function setAyahRead(unit: StoryUnit, part: number, ayah: number, on: boolean, now = Date.now()) {
  const key = ayahKey(unit.surah, ayah);
  if (!on) {
    db.delete(ayahRead).where(and(eq(ayahRead.unitId, unit.id), eq(ayahRead.ayahKey, key))).run();
    return;
  }
  db.insert(ayahRead).values({ unitId: unit.id, ayahKey: key, readAt: now }).onConflictDoNothing().run();
  db.insert(unitProgress)
    .values({ unitId: unit.id, part, status: 'reading', availableOn: localDayKey(new Date(now)) })
    .onConflictDoNothing()
    .run();
  db.update(unitProgress)
    .set({ status: 'reading' })
    .where(and(eq(unitProgress.unitId, unit.id), eq(unitProgress.part, part), eq(unitProgress.status, 'available')))
    .run();
  markSeen([key], 'journey', now);
}

/** Opens the story of a part, once. Finishing every part records the story fruit (D30; drawn in M5). */
export function revealPart(unit: StoryUnit, part: number, now = Date.now()) {
  if (!revealedParts().has(partId(unit.id, part))) {
    db.insert(unitProgress)
      .values({ unitId: unit.id, part, status: 'revealed', availableOn: localDayKey(new Date(now)), revealedAt: now })
      .onConflictDoUpdate({ target: [unitProgress.unitId, unitProgress.part], set: { status: 'revealed', revealedAt: now } })
      .run();
  }
  if (isUnitDone(unit, revealedParts())) addMilestone(`story_${unit.id}`, now);
}
