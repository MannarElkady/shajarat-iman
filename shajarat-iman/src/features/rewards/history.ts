/** What the tree must show, taken from the records (F05). Nothing here is ever removed. Pure. */
import { recKey, suggestNextPrayer, weekCount, toRecords, type DayRecord } from '@/features/habit/ladder';
import { SUNNAH_HOST, type SunnahKey } from '@/features/habit/invite';
import { isNafl, type NaflKey } from '@/features/prayer/nafl';
import { windowEnd } from '@/features/prayer/times';
import { PRAYERS, type DayTimes, type Prayer } from '@/features/prayer/types';
import { addDays, localDayKey } from '@/lib/dates';

export type WiltStage = 'fresh' | 'drooping' | 'wilted';
export type LeafKind = 'leaf' | 'golden' | 'dried' | 'wilting';
export type Leaf = {
  id: string;
  prayer: Prayer;
  date: string;
  kind: LeafKind;
  /** Position of this record among the prayer's records, oldest first. */
  slot: number;
  today: boolean;
  stage?: WiltStage;
};
export type Fruit = { id: string; attachedTo: string | null; large: boolean };
export type Blossom = { id: string; unitId: string; part: number; date: string; large: boolean };
/** The bud of a prayer not answered yet today. */
export type Bud = 'upcoming' | 'now' | 'paused';

export type TreeInput = {
  awake: Prayer[];
  leaves: Leaf[];
  leaflets: { id: string; prayer: Prayer }[];
  /** Duha / Qiyam done: a sun blossom (morning) or a star leaf (crown). */
  nafl: { id: string; key: NaflKey; date: string }[];
  blossoms: Blossom[];
  /** Milestones (D30), drawn as fruit. */
  fruits: Fruit[];
  /** Days of free reading (≥10 new ayat in the mushaf): petals around the crown. */
  petals: string[];
  /** Days fasted in Ramadan: a small lantern each on the branches. */
  lanterns: string[];
  /** Days the morning azkar were finished: a dew drop each (the last 7 show). */
  dew: string[];
  /** Days the evening azkar were finished: a firefly light each (the last 7 show). */
  fireflies: string[];
  buds: Partial<Record<Prayer, Bud>>;
  /** The next limb to wake and how ready it is (0–1). */
  ripening: { prayer: Prayer; fill: number } | null;
};

/** 3 steps between the end of the prayer's time and midnight (D28). */
export function wiltStage(now: number, from: number, midnight: number): WiltStage {
  const share = (now - from) / Math.max(1, midnight - from);
  if (share < 1 / 3) return 'fresh';
  return share < 2 / 3 ? 'drooping' : 'wilted';
}

type Input = {
  records: DayRecord[];
  awake: Prayer[];
  /** 'date|sunnah_key' */
  sunnahDone: Set<string>;
  blossoms: Blossom[];
  fruits?: Fruit[];
  petals?: string[];
  fasts?: string[];
  /** 'date|morning' or 'date|evening' for every finished azkar list. */
  azkarDone?: string[];
  day: DayTimes | undefined;
  dayKey: string;
  now: number;
  current: Prayer | null;
  paused: boolean;
};

export function buildHistory({ records, awake, sunnahDone, blossoms, fruits = [], petals = [], fasts = [], azkarDone = [], day, dayKey, now, current, paused }: Input): TreeInput {
  const map = toRecords(records); // one record per prayer per day
  const sorted = [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  const midnight = addDays(new Date(`${dayKey}T00:00:00`), 1).getTime();
  const slots: Partial<Record<Prayer, number>> = {};
  const leaves: Leaf[] = sorted.map((r) => {
    const slot = slots[r.prayer] ?? 0;
    slots[r.prayer] = slot + 1;
    const today = r.date === dayKey;
    const base = { id: `leaf:${r.date}:${r.prayer}`, prayer: r.prayer, date: r.date, slot, today };
    if (r.status !== 'qada_pending') return { ...base, kind: 'leaf' as const };
    if (r.qadaDoneOn) return { ...base, kind: 'golden' as const };
    if (!today) return { ...base, kind: 'dried' as const };
    const from = day ? windowEnd(day, r.prayer) : now;
    return { ...base, kind: 'wilting' as const, stage: wiltStage(now, from, midnight) };
  });

  const buds: TreeInput['buds'] = {};
  for (const p of PRAYERS) {
    if (!map.has(recKey(dayKey, p))) buds[p] = paused ? 'paused' : current === p ? 'now' : 'upcoming';
  }

  const leaflets = [...sunnahDone].sort().map((k) => {
    const [date, key] = k.split('|');
    return { id: `leaflet:${date}:${key}`, prayer: SUNNAH_HOST[key as SunnahKey] };
  });
  const nafl = [...sunnahDone].sort().filter((k) => isNafl(k.split('|')[1])).map((k) => { const [date, key] = k.split('|'); return { id: `nafl:${date}:${key}`, key: key as NaflKey, date }; });

  const next = suggestNextPrayer(map, awake, dayKey);
  const weeks = awake.flatMap((p) => [weekCount(map, p, dayKey, 0), weekCount(map, p, dayKey, 7)]);
  const ripening = next && weeks.length ? { prayer: next, fill: weeks.filter((n) => n >= 5).length / weeks.length } : null;

  return { awake, leaves, leaflets: leaflets.filter((l): l is { id: string; prayer: Prayer } => !!l.prayer), nafl, blossoms, fruits, petals, lanterns: fasts, dew: azkarDays(azkarDone, 'morning'), fireflies: azkarDays(azkarDone, 'evening'), buds, ripening };
}

/** The days of one kind of azkar, oldest first, each day once. */
export const azkarDays = (done: string[], time: 'morning' | 'evening') =>
  [...new Set(done.filter((k) => k.endsWith(`|${time}`)).map((k) => k.slice(0, 10)))].sort();

/** The local day of a moment, for blossom rows. */
export const dayOf = (ms: number) => localDayKey(new Date(ms));
