/** Short celebration lines (F06, D88): one line with its source, never the same one within 7 days. Pure. */
import data from '../../../content/celebrations.json';

import { addDays, localDayKey } from '@/lib/dates';

export type Trigger = 'story' | 'qada';
export type Celebration = {
  id: string;
  trigger: Trigger;
  ar: string;
  en: string;
  source: { ar: string; en: string };
  /** False until a reviewer has signed off the wording and the grading (F06). */
  reviewed: boolean;
};

export const CELEBRATIONS = data as Celebration[];
export const NO_REPEAT_DAYS = 7;

/** `shown`: id → the 'YYYY-MM-DD' it was last shown. Picks the one not shown for the longest time. */
export function pickCelebration(trigger: Trigger, shown: Record<string, string>, today: string, list: Celebration[] = CELEBRATIONS): Celebration | null {
  const limit = localDayKey(addDays(new Date(`${today}T12:00:00`), -(NO_REPEAT_DAYS - 1)));
  const eligible = list.filter((c) => c.trigger === trigger && !(shown[c.id] && shown[c.id] >= limit));
  if (!eligible.length) return null;
  return [...eligible].sort((a, b) => (shown[a.id] ?? '').localeCompare(shown[b.id] ?? '') || a.id.localeCompare(b.id))[0];
}
