/** Fruit (D30, F05 §4): which milestones the history has reached, and when. Pure; storage is in milestonesRepo. */
import { completedOn, recKey, weekCount, type Records } from '@/features/habit/ladder';
import type { Prayer } from '@/features/prayer/types';
import { juzOf, TOTAL_AYAT, type AyahRef } from '@/features/quran/mushaf';
import { localDayKey } from '@/lib/dates';

export type Found = { id: string; at: number; date: string; attachedTo?: string };

export type Facts = {
  /** Completed fard prayers (prayed, late, or made up), oldest first. */
  deeds: { date: string; at: number }[];
  awake: Prayer[];
  records: Records;
  /** Revealed story parts, oldest first. */
  revealed: { unitId: string; part: number; at: number; lastOfUnit: boolean }[];
  /** Every ayah read: its khatma, key and first moment. */
  seen: { khatma: number; key: string; at: number }[];
  juzStarts: AyahRef[];
  juzSizes: number[];
};

const QURAN_STEPS = [1, 5, 10, 25, 50, 100];
const dayOf = (ms: number) => localDayKey(new Date(ms));

export function findMilestones(f: Facts): Found[] {
  const out: Found[] = [];
  const add = (id: string, at: number, attachedTo?: string) => out.push({ id, at, date: dayOf(at), attachedTo });

  if (f.deeds.length) add('first_leaf', f.deeds[0].at);
  for (let n = 100; n <= f.deeds.length; n += 100) add(`prayers_${n}`, f.deeds[n - 1].at);

  if (f.awake.length) {
    const days = [...new Set(f.deeds.map((d) => d.date))].sort();
    // First day every awake limb was completed.
    const full = days.find((d) => f.awake.every((p) => completedOn(f.records.get(recKey(d, p)), d)));
    if (full) add('first_full_day', new Date(`${full}T20:00:00`).getTime());
    // First week with every awake limb on at least 5 of 7 days.
    const steady = days.find((d) => f.awake.every((p) => weekCount(f.records, p, d) >= 5));
    if (steady) add('steady_week', new Date(`${steady}T20:00:00`).getTime());
  }

  // Quran sessions (revealed parts) and finished stories.
  QURAN_STEPS.forEach((n) => {
    const r = f.revealed[n - 1];
    if (r) add(`quran_${n}`, r.at, `blossom:${r.unitId}:${r.part}`);
  });
  f.revealed.filter((r) => r.lastOfUnit).forEach((r) => add(`story_${r.unitId}`, r.at, `blossom:${r.unitId}:${r.part}`));

  // Juz and khatma, per khatma.
  const khatmas = [...new Set(f.seen.map((s) => s.khatma))].sort((a, b) => a - b);
  for (const k of khatmas) {
    const mine = f.seen.filter((s) => s.khatma === k);
    const count = new Map<number, number>();
    const last = new Map<number, number>();
    for (const s of mine) {
      const [surah, ayah] = s.key.split(':').map(Number);
      const j = juzOf(surah, ayah, f.juzStarts);
      count.set(j, (count.get(j) ?? 0) + 1);
      last.set(j, Math.max(last.get(j) ?? 0, s.at));
    }
    for (const [j, n] of count) if (n >= f.juzSizes[j - 1]) add(k === 1 ? `juz_${j}` : `juz_${j}_k${k}`, last.get(j) as number);
    if (mine.length >= TOTAL_AYAT) add(`khatma_${k}`, Math.max(...mine.map((s) => s.at)));
  }
  return out;
}

/** The days on which ≥10 new ayat were first read in the mushaf (F11 §5: petals). Oldest first. */
export function petalDays(rows: { source: string; at: number }[]): string[] {
  const per = new Map<string, number>();
  for (const r of rows) {
    if (r.source !== 'mushaf') continue;
    const d = dayOf(r.at);
    per.set(d, (per.get(d) ?? 0) + 1);
  }
  return [...per]
    .filter(([, n]) => n >= 10)
    .map(([d]) => d)
    .sort();
}
