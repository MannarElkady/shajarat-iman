/**
 * «خطتك» storage (F01 screen 3, D33): the awake limbs (ladder_state.awake) and the anchors.
 */
import { db } from '@/db/client';
import { anchor, ladderState } from '@/db/schema';

import type { Prayer } from '../prayer/types';
import type { Anchor } from './anchors';

/** Save the focus prayers (the awake limbs, D32). */
export function saveAwake(awake: Prayer[], now = Date.now()) {
  db.insert(ladderState)
    .values({ id: 1, awake: JSON.stringify(awake), updatedAt: now })
    .onConflictDoUpdate({ target: ladderState.id, set: { awake: JSON.stringify(awake), updatedAt: now } })
    .run();
}

export function loadAnchors(): Anchor[] {
  return db
    .select()
    .from(anchor)
    .all()
    .map((a) => ({ prayer: a.prayer as Prayer, cue: a.cue, time: a.time }));
}

/** Save one prayer's anchor (insert or replace), from «خطتي» (D-PlanEdit). */
export function saveAnchor(a: Anchor, now = Date.now()) {
  db.insert(anchor)
    .values({ prayer: a.prayer, cue: a.cue, time: a.time, updatedAt: now })
    .onConflictDoUpdate({ target: anchor.prayer, set: { cue: a.cue, time: a.time, updatedAt: now } })
    .run();
}

/** Replace all anchors with these (one per prayer). */
export function saveAnchors(list: Anchor[], now = Date.now()) {
  db.delete(anchor).run();
  for (const a of list) {
    db.insert(anchor).values({ prayer: a.prayer, cue: a.cue, time: a.time, updatedAt: now }).run();
  }
}
