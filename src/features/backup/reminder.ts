/** When Today reminds the person to save a backup (the phone keeps no cloud copy). Pure. */
export const REMIND_AFTER_MS = 60 * 86_400_000;
export const REMIND_FROM_PRAYERS = 30;

/** Enough to lose, and neither saved nor closed in the last 60 days. */
export function backupDue(prayers: number, lastMs: number | null, closedMs: number | null, now: number) {
  return prayers >= REMIND_FROM_PRAYERS && [lastMs, closedMs].every((t) => t === null || now - t >= REMIND_AFTER_MS);
}
