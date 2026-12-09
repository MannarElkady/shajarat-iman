/**
 * Counting the azkar (design §٣٨ option A, the misbaha): every item is tapped to count up to its repeat;
 * a finished list is recorded once and becomes a dew drop (morning) or a firefly light (evening) on the tree.
 * Pure: no storage, no React.
 */
import type { AzkarTime } from './azkar';

export type Counts = Record<string, number>;
export type Progress = { date: string; morning: Counts; evening: Counts };
type Item = { id: string; repeat: number };

export const freshProgress = (date: string): Progress => ({ date, morning: {}, evening: {} });

/** Yesterday's counts never carry over: a new day starts at zero. */
export const todaysProgress = (stored: Partial<Progress> | null | undefined, date: string): Progress =>
  stored && stored.date === date ? { date, morning: stored.morning ?? {}, evening: stored.evening ?? {} } : freshProgress(date);

export const countOf = (counts: Counts, id: string) => counts[id] ?? 0;
/** One tap: +1, never past the item's repeat. */
export const bump = (counts: Counts, item: Item): Counts => (countOf(counts, item.id) >= item.repeat ? counts : { ...counts, [item.id]: countOf(counts, item.id) + 1 });
/** A long press starts the item again. */
export const resetItem = (counts: Counts, id: string): Counts => {
  const { [id]: _removed, ...rest } = counts;
  return rest;
};
export const isDone = (counts: Counts, item: Item) => countOf(counts, item.id) >= item.repeat;
export const doneCount = (counts: Counts, items: Item[]) => items.filter((i) => isDone(counts, i)).length;
export const allDone = (counts: Counts, items: Item[]) => items.length > 0 && doneCount(counts, items) === items.length;
/** «قرأتها كلها»: the whole list counted at once. */
export const completeAll = (items: Item[]): Counts => Object.fromEntries(items.map((i) => [i.id, i.repeat]));

/**
 * The beads of one item: at most 11 on the thread; a longer count (the hundred) turns the same 11 beads round, so the
 * thread stays calm. `done` beads gather at the start side, glowing.
 */
export function beadsOf(n: number, total: number): { beads: number; done: number } {
  const beads = Math.max(1, Math.min(total, 11));
  const clamped = Math.max(0, Math.min(n, total));
  return { beads, done: total <= 11 ? clamped : Math.round((clamped * beads) / total) };
}

/** The log of finished lists: 'YYYY-MM-DD|morning' / '|evening', each once, the last 400 days kept. */
export const MAX_LOG = 800;
export const logKey = (date: string, time: AzkarTime) => `${date}|${time}`;
export const addLog = (log: string[], date: string, time: AzkarTime): string[] => {
  const key = logKey(date, time);
  return log.includes(key) ? log : [...log, key].slice(-MAX_LOG);
};
