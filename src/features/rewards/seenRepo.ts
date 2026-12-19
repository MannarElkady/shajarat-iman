/** What the user has already seen on the tree (F05 §5 `growth_seen`), and the picture that was shown. */
import { db } from '@/db/client';
import { growthSeen } from '@/db/schema';
import { getSetting, setSetting } from '@/db/settingsRepo';

export function seenIds(): Set<string> {
  return new Set(db.select({ id: growthSeen.elementId }).from(growthSeen).all().map((r) => r.id));
}

export function markGrowthSeen(ids: string[], now = Date.now()) {
  for (const id of ids) db.insert(growthSeen).values({ elementId: id, seenAt: now }).onConflictDoNothing().run();
}

/** `reveal`: how many skeleton nodes each branch showed on that picture (the replay draws only wood grown since). */
export type Shown = { uri: string; scale: number; reveal?: Record<string, number> };
export const getShown = () => getSetting<Shown | null>('treeShown', null);
export const setShown = (shown: Shown) => setSetting('treeShown', shown);
