/** Fruit storage (D30): found from the stored history, inserted once, never deleted. */
import { asc, eq, isNotNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { ayahSeen, milestone, prayerLog, qadaTask, unitProgress } from '@/db/schema';
import { toRecords } from '@/features/habit/ladder';
import { awakeLimbs, loadRecords, trackingSince } from '@/features/prayer/log';
import { PRAYERS } from '@/features/prayer/types';
import { JUZ_STARTS, SURAHS } from '@/features/quran/content';
import { juzSizes } from '@/features/quran/mushaf';
import { getUnit } from '@/features/story/units';
import { localDayKey } from '@/lib/dates';

import { findMilestones, petalDays, type Facts, type Found } from './milestones';

const SIZES = juzSizes(SURAHS.map((s) => s.ayahs), JUZ_STARTS);

export function milestoneRows(): Found[] {
  return db
    .select()
    .from(milestone)
    .orderBy(asc(milestone.reachedAt))
    .all()
    .map((m) => ({ id: m.id, at: m.reachedAt, date: m.date, attachedTo: m.attachedTo ?? undefined }));
}

function gatherFacts(): Facts {
  const fard = (p: string) => (PRAYERS as readonly string[]).includes(p);
  const prayed = db
    .select()
    .from(prayerLog)
    .all()
    .filter((r) => fard(r.prayer) && r.status !== 'qada_pending')
    .map((r) => ({ date: r.date, at: r.loggedAt }));
  const madeUp = db
    .select()
    .from(qadaTask)
    .where(isNotNull(qadaTask.doneAt))
    .all()
    .map((q) => ({ date: localDayKey(new Date(q.doneAt as number)), at: q.doneAt as number }));
  const revealed = db
    .select()
    .from(unitProgress)
    .where(eq(unitProgress.status, 'revealed'))
    .orderBy(asc(unitProgress.revealedAt))
    .all()
    .map((r) => ({ unitId: r.unitId, part: r.part, at: r.revealedAt ?? 0, lastOfUnit: r.part === getUnit(r.unitId)?.parts.length }));
  const seen = db
    .select()
    .from(ayahSeen)
    .all()
    .map((s) => ({ khatma: s.khatmaN, key: s.ayahKey, at: s.firstSeenAt }));
  return {
    deeds: [...prayed, ...madeUp].sort((a, b) => a.at - b.at),
    awake: awakeLimbs(),
    records: toRecords(loadRecords(trackingSince())),
    revealed,
    seen,
    juzStarts: JUZ_STARTS,
    juzSizes: SIZES,
  };
}

/** Finds every milestone the history has reached and stores the new ones (idempotent). */
export function syncMilestones() {
  for (const m of findMilestones(gatherFacts())) {
    db.insert(milestone).values({ id: m.id, reachedAt: m.at, date: m.date, attachedTo: m.attachedTo ?? null }).onConflictDoNothing().run();
  }
}

export function petalDayRows(): string[] {
  return petalDays(db.select().from(ayahSeen).all().map((r) => ({ source: r.source, at: r.firstSeenAt })));
}

/** What the tree draws besides prayers and blossoms. */
export function treeExtras() {
  return {
    fruits: milestoneRows().map((m) => ({ id: m.id, attachedTo: m.attachedTo ?? null, large: m.id.startsWith('khatma_') })),
    petals: petalDayRows(),
  };
}
