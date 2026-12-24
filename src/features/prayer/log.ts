/**
 * The prayer log repository (F03): answers from the overlay / notification (the only fard
 * recording path, D26), "time ended unanswered → qada", and qada make-ups (the one thing
 * recorded inside the app, D27).
 */
import { and, desc, eq, gte, isNotNull, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { ladderState, pausePeriod, prayerLog, qadaTask } from '@/db/schema';
import { getSetting, setSetting } from '@/db/settingsRepo';
import { localDayKey } from '@/lib/dates';

import { DEFAULT_AWAKE, type DayRecord } from '../habit/ladder';
import { planAutoQada } from './autoQada';
import { isNafl } from './nafl';
import { PRAYERS, type DayTimes, type Prayer } from './types';

export type Answer = { date: string; prayer: string; status: 'prayed' | 'late' | 'qada_pending'; source: string; atMs: number };

// ------------------------------------------------------------------ repository

/** The first day the app tracks prayers (set when onboarding finishes; nothing before it). */
export function trackingSince(now = new Date()): string {
  const saved = getSetting<string | null>('trackingSince', null);
  if (saved) return saved;
  const today = localDayKey(now);
  setSetting('trackingSince', today);
  return today;
}

/** The moment onboarding finished: prayers that began earlier are never auto-qada. */
export function trackingStartMs(now = Date.now()): number {
  const saved = getSetting<number | null>('trackingStartMs', null);
  if (saved) return saved;
  // The first sync happens during onboarding («خطتك»), i.e. after install: that moment is the start.
  setSetting('trackingStartMs', now);
  return now;
}

function addQadaTask(date: string, prayer: string, now: number) {
  const open = db
    .select()
    .from(qadaTask)
    .where(and(eq(qadaTask.date, date), eq(qadaTask.prayer, prayer)))
    .get();
  if (!open) db.insert(qadaTask).values({ date, prayer, createdAt: now }).run();
}

/** Write answers from the native queue. The first final answer per prayer per day wins. */
export function ingestAnswers(answers: Answer[]) {
  for (const a of answers) {
    const res = db
      .insert(prayerLog)
      .values({ date: a.date, prayer: a.prayer, status: a.status, source: a.source, loggedAt: a.atMs })
      .onConflictDoNothing()
      .run();
    if (res.changes > 0 && a.status === 'qada_pending') addQadaTask(a.date, a.prayer, a.atMs);
  }
}

/** «تراجع» on the in-app card: the answer and the make-up it may have opened are taken back. */
export function undoAnswer(date: string, prayer: string) {
  removeAnswerRow(date, prayer);
  db.delete(qadaTask).where(and(eq(qadaTask.date, date), eq(qadaTask.prayer, prayer))).run();
}

/** Undo of an app-recorded nafl (no qada task involved). */
export function removeAnswerRow(date: string, prayer: string) {
  db.delete(prayerLog).where(and(eq(prayerLog.date, date), eq(prayerLog.prayer, prayer))).run();
}

export function answeredKeys(since: string): Set<string> {
  const rows = db.select({ date: prayerLog.date, prayer: prayerLog.prayer }).from(prayerLog).where(gte(prayerLog.date, since)).all();
  return new Set(rows.filter((r) => isFard(r.prayer) || isNafl(r.prayer)).map((r) => `${r.date}|${r.prayer}`));
}

const isFard = (prayer: string) => (PRAYERS as readonly string[]).includes(prayer);

/** Fard prayers actually prayed (not qada): the native comeback card needs them. */
export function prayedKeys(since: string): Set<string> {
  const rows = db.select().from(prayerLog).where(gte(prayerLog.date, since)).all();
  return new Set(rows.filter((r) => isFard(r.prayer) && r.status !== 'qada_pending').map((r) => `${r.date}|${r.prayer}`));
}

/** Make-ups already done, as 'date|prayer': the native reminder strip skips them. */
export function madeUpKeys(): string[] {
  return db
    .select()
    .from(qadaTask)
    .where(isNotNull(qadaTask.doneAt))
    .all()
    .map((t) => `${t.date}|${t.prayer}`);
}

export function isPausedFn(): (date: string) => boolean {
  const periods = db.select().from(pausePeriod).all();
  return (date) => periods.some((p) => date >= p.startDate && (!p.endDate || date <= p.endDate));
}

/** Time ended unanswered → qada_pending + a qada task (F03). Idempotent. */
export function applyAutoQada(now: number, days: DayTimes[], since: string) {
  const plan = planAutoQada(now, days, answeredKeys(since), since, isPausedFn(), trackingStartMs());
  for (const q of plan) {
    db.insert(prayerLog).values({ date: q.date, prayer: q.prayer, status: 'qada_pending', source: 'auto', loggedAt: now }).onConflictDoNothing().run();
    addQadaTask(q.date, q.prayer, now);
  }
  return plan.length;
}

/** Day records from `since` for the ladder rules. */
export function loadRecords(since: string): DayRecord[] {
  const logs = db.select().from(prayerLog).where(gte(prayerLog.date, since)).all();
  const tasks = db.select().from(qadaTask).where(gte(qadaTask.date, since)).all();
  return logs
    .filter((l) => (PRAYERS as readonly string[]).includes(l.prayer))
    .map((l) => {
      const t = tasks.find((q) => q.date === l.date && q.prayer === l.prayer);
      return {
        date: l.date,
        prayer: l.prayer as Prayer,
        status: l.status as DayRecord['status'],
        qadaDoneOn: t?.doneAt ? localDayKey(new Date(t.doneAt)) : null,
      };
    });
}

export type OpenQada = { id: number; date: string; prayer: Prayer };

/** Qada tasks not made up yet, newest first. */
export function openQada(): OpenQada[] {
  return db
    .select()
    .from(qadaTask)
    .where(isNull(qadaTask.doneAt))
    .orderBy(desc(qadaTask.date), desc(qadaTask.createdAt))
    .all()
    .map((t) => ({ id: t.id, date: t.date, prayer: t.prayer as Prayer }));
}

/** «قضيت» — the qada is made up (D27; only offered after the time ended). */
export function completeQada(id: number, now = Date.now()) {
  db.update(qadaTask).set({ doneAt: now }).where(eq(qadaTask.id, id)).run();
}

/** The awake limbs (D32); the default focus until «خطتك» exists (D56). */
export function awakeLimbs(): Prayer[] {
  const row = db.select().from(ladderState).where(eq(ladderState.id, 1)).get();
  if (row) return JSON.parse(row.awake) as Prayer[];
  db.insert(ladderState).values({ id: 1, awake: JSON.stringify(DEFAULT_AWAKE), updatedAt: Date.now() }).onConflictDoNothing().run();
  return DEFAULT_AWAKE;
}
