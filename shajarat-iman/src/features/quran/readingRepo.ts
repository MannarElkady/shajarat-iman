/** Reading position, ayat read per khatma, and the khatma itself (F11 §4–5). */
import { count, desc, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { ayahSeen, khatma, readingPosition } from '@/db/schema';

import { TOTAL_AYAT, type AyahRef } from './mushaf';
import type { Position } from './progress';

export function currentKhatma(now = Date.now()): number {
  const open = db.select().from(khatma).where(isNull(khatma.completedAt)).orderBy(desc(khatma.n)).get();
  if (open) return open.n;
  const last = db.select().from(khatma).orderBy(desc(khatma.n)).get();
  const n = (last?.n ?? 0) + 1;
  db.insert(khatma).values({ n, startedAt: now }).onConflictDoNothing().run();
  return n;
}

export function seenKeys(n = currentKhatma()): Set<string> {
  return new Set(db.select({ k: ayahSeen.ayahKey }).from(ayahSeen).where(eq(ayahSeen.khatmaN, n)).all().map((r) => r.k));
}

/** Idempotent. A full khatma closes it and opens the next one (history is kept). */
export function markSeen(keys: string[], source: 'mushaf' | 'journey', now = Date.now()) {
  if (!keys.length) return;
  const n = currentKhatma(now);
  for (const ayahKey of keys) {
    db.insert(ayahSeen).values({ khatmaN: n, ayahKey, firstSeenAt: now, source }).onConflictDoNothing().run();
  }
  const total = db.select({ c: count() }).from(ayahSeen).where(eq(ayahSeen.khatmaN, n)).get()?.c ?? 0;
  if (total >= TOTAL_AYAT) {
    db.update(khatma).set({ completedAt: now }).where(eq(khatma.n, n)).run();
    currentKhatma(now);
  }
}

export function savePosition(at: AyahRef, source: 'scroll' | 'tafsir' = 'scroll', now = Date.now()) {
  db.insert(readingPosition)
    .values({ id: 1, surah: at.surah, ayah: at.ayah, source, updatedAt: now })
    .onConflictDoUpdate({ target: readingPosition.id, set: { surah: at.surah, ayah: at.ayah, source, updatedAt: now } })
    .run();
}

export function loadPosition(): AyahRef | null {
  return loadFullPosition();
}

export function loadFullPosition(): Position | null {
  const row = db.select().from(readingPosition).where(eq(readingPosition.id, 1)).get();
  return row ? { surah: row.surah, ayah: row.ayah, source: row.source === 'tafsir' ? 'tafsir' : 'scroll' } : null;
}
