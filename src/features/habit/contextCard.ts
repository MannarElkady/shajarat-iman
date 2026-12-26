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
