/**
 * Today shows at most ONE context card (08 §Today), in this priority order:
 * iftar dua and Eid (minutes long) > qada > Ramadan question > «صمت اليوم؟» > weekly reflection (D90) > invitation > season > backup reminder. (The anchor tip was dropped, D66.)
 */
export const CONTEXT_PRIORITY = ['iftar', 'eid', 'qada', 'ramadanAsk', 'fast', 'fastQada', 'weekly', 'invite', 'season', 'backup'] as const;
export type ContextKind = (typeof CONTEXT_PRIORITY)[number];

export function pickContextCard(due: Partial<Record<ContextKind, boolean>>): ContextKind | null {
  return CONTEXT_PRIORITY.find((k) => due[k]) ?? null;
}
