/** The Friday reflection (F06, D89–D91): when it is due, the week in tree language, the next small step. Pure. */
import { PRAYERS, type Prayer } from '../prayer/types';
import { completedOn, recKey, type Records } from './ladder';
import { addDays, localDayKey } from '@/lib/dates';

/** ISO week key 'YYYY-Www' (weeks start on Monday) of a local day 'YYYY-MM-DD'. */
export function weekKey(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dow = date.getUTCDay() || 7; // Mon=1 … Sun=7
  date.setUTCDate(date.getUTCDate() + 4 - dow); // the Thursday of this week
  const year = date.getUTCFullYear();
  const first = Date.UTC(year, 0, 1);
  const week = Math.ceil(((date.getTime() - first) / 86_400_000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** The 7 local days ending on `today` (oldest first). */
export function lastSevenDays(today: string): string[] {
  const end = new Date(`${today}T12:00:00`);
  return Array.from({ length: 7 }, (_, i) => localDayKey(addDays(end, i - 6)));
}

/** D89: Friday, from Dhuhr until midnight, once per week, never during the pause. */
export function isWeeklyDue(a: { now: number; today: string; dhuhrAt: number | undefined; done: ReadonlySet<string>; paused: boolean }): boolean {
  if (a.paused || a.dhuhrAt === undefined) return false;
  if (new Date(`${a.today}T12:00:00`).getDay() !== 5) return false;
  if (a.now < a.dhuhrAt) return false;
  return !a.done.has(weekKey(a.today));
}

export type WeekNumbers = {
  leaves: number;
  blossoms: number;
  fruits: number;
  /** Days on which every awake limb was prayed. */
  fullDays: number;
  /** Prayers of the awake limbs completed / due in the counted days (days before tracking began are not counted). */
  prayed: number;
  due: number;
  /** Counted days on which each awake prayer was not completed. */
  missed: Partial<Record<Prayer, number>>;
};

/** The week from the records, the blossom dates and the fruit dates. `since` = first tracked day. */
export function weekNumbers(a: {
  records: Records;
  awake: Prayer[];
  blossomDates: string[];
  fruitDates: string[];
  today: string;
  since: string;
}): WeekNumbers {
  const days = lastSevenDays(a.today);
  const counted = days.filter((d) => d >= a.since);
  let leaves = 0;
  for (const d of days) {
    for (const p of PRAYERS) {
      const r = a.records.get(recKey(d, p));
      // A leaf grew: prayed, late, or made up (a dried bud is not counted).
      if (r && (r.status !== 'qada_pending' || r.qadaDoneOn)) leaves++;
    }
  }
  let prayed = 0;
  let fullDays = 0;
  const missed: WeekNumbers['missed'] = {};
  for (const d of counted) {
    let all = a.awake.length > 0;
    for (const p of a.awake) {
      if (completedOn(a.records.get(recKey(d, p)), d)) prayed++;
      else {
        all = false;
        missed[p] = (missed[p] ?? 0) + 1;
      }
    }
    if (all) fullDays++;
  }
  const inWeek = (d: string) => d >= days[0] && d <= a.today;
  return {
    leaves,
    blossoms: a.blossomDates.filter(inWeek).length,
    fruits: a.fruitDates.filter(inWeek).length,
    fullDays,
    prayed,
    due: counted.length * a.awake.length,
    missed,
  };
}

/** D91: lighter when fewer than half of the due prayers on the awake limbs were prayed. */
export const isLighterWeek = (n: Pick<WeekNumbers, 'prayed' | 'due'>) => n.due > 0 && n.prayed * 2 < n.due;

export type StepChip = { kind: 'review' } | { kind: 'adjust'; prayer: Prayer } | { kind: 'awaken'; prayer: Prayer } | { kind: 'keep' };

/** The next small step chips, in order: review (season day) · adjust · awaken · keep (always last). */
export function suggestSteps(a: { missed: Partial<Record<Prayer, number>>; awake: Prayer[]; awakenPrayer: Prayer | null; season: boolean }): StepChip[] {
  const out: StepChip[] = [];
  if (a.season) out.push({ kind: 'review' });
  // The awake prayer with the most missed days (at least 2); earlier prayer wins a tie.
  let worst: Prayer | null = null;
  for (const p of PRAYERS) {
    if (!a.awake.includes(p)) continue;
    const n = a.missed[p] ?? 0;
    if (n >= 2 && (worst === null || n > (a.missed[worst] ?? 0))) worst = p;
  }
  if (worst) out.push({ kind: 'adjust', prayer: worst });
  if (a.awakenPrayer && !a.season) out.push({ kind: 'awaken', prayer: a.awakenPrayer });
  out.push({ kind: 'keep' });
  return out;
}

/** What helped (step 2) — the keys stored in `reflection.helped`. */
export const HELPED = ['time', 'anchor', 'overlay', 'stories'] as const;
export type Helped = (typeof HELPED)[number];
