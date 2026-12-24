/** Which prayer card belongs on screen right now (iPhone shows it inside the app). Pure. */
import { buildCardPlan, type CardOptions, type PlannedCard } from '@/notifications/schedule';

import type { DayTimes } from './types';

const DAY = 24 * 60 * 60_000;

/** `now`: the newest card already due for an unanswered prayer whose time is still open. `nextAt`: when to look again. */
export function currentCard(now: number, days: DayTimes[], opts: CardOptions): { card: PlannedCard | null; nextAt: number | null } {
  // Planned from a day back, so the cards already due are in the list.
  const plan = buildCardPlan(now - DAY, days, opts);
  const due = plan.filter((c) => c.atMs <= now && c.windowEndMs > now);
  return { card: due[due.length - 1] ?? null, nextAt: plan.find((c) => c.atMs > now)?.atMs ?? null };
}
