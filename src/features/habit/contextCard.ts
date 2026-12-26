/**
 * Today shows at most ONE context card (08 §Today), in this priority order:
 * iftar dua and Eid (minutes long) > the days not fasted > «صمت اليوم؟» > the Eid review (a few days only; opening it hides it until tomorrow) > qada > Ramadan question >
 * yesterday's fast > weekly reflection (D90) > invitation > season > fasts to make up (it stays for months, so it yields) > backup reminder. «صمت» comes before a waiting prayer, so nobody
 * misses being asked.
 */
export const CONTEXT_PRIORITY = ['iftar', 'eid', 'spell', 'fast', 'fastReview', 'qada', 'ramadanAsk', 'fastYesterday', 'weekly', 'invite', 'season', 'fastQada', 'backup'] as const;
export type ContextKind = (typeof CONTEXT_PRIORITY)[number];

export function pickContextCard(due: Partial<Record<ContextKind, boolean>>): ContextKind | null {
  return CONTEXT_PRIORITY.find((k) => due[k]) ?? null;
}

/** Every due card, in priority order: the first goes under the tree, the others wait in «ما ينتظرك». */
export function contextCards(due: Partial<Record<ContextKind, boolean>>): ContextKind[] {
  return CONTEXT_PRIORITY.filter((k) => due[k]);
}

/** A demoted card (already opened today) never takes the place under the tree again; it still waits with the others. */
export function splitCards(due: Partial<Record<ContextKind, boolean>>, demoted: ContextKind[] = []): { top: ContextKind | null; rest: ContextKind[] } {
  const all = contextCards(due);
  const top = all.find((k) => !demoted.includes(k)) ?? null;
  return { top, rest: all.filter((k) => k !== top) };
}
