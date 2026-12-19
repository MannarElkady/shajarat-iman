/**
 * What plays when the app opens after the tree has grown (F05 §5, design §٤٩ / D167): only what is new since the last
 * view, at most 3 pieces one after another — fruit first, then blossoms, then the newest leaves — each about 3.5 s;
 * everything else simply appears with the new picture. Each piece is one motion: a spark runs along the painted wood
 * to where the new thing is painted, then it grows there and settles. Pure.
 */
import type { Look } from './tree';

export type ReplayElement = { id: string; kind: string; x: number; y: number; look?: Look };
export type ReplayKind = 'leaf' | 'golden' | 'blossom' | 'fruit' | 'dew' | 'firefly';
export type Step = { id: string; kind: ReplayKind; x: number; y: number; look?: Look; startMs: number; durMs: number };

/** One piece, spark + wood + growth + settle (design §٤٩: calm, about 3.5 s). */
export const DURATION: Record<ReplayKind, number> = { leaf: 3200, golden: 3400, blossom: 3800, fruit: 3600, dew: 3000, firefly: 3000 };
/** At most this many pieces play, one after another. */
export const MAX_STEPS = 3;
export const MAX_FRUIT = 2;
/** The pause between two pieces. */
export const GAP_MS = 150;
/** The new picture fades in over the old one, while the motion fades out (shorter after a tap). */
export const HANDOVER_MS = 400;
export const HANDOVER_TAP_MS = 250;

const ORDER: ReplayKind[] = ['fruit', 'blossom', 'golden', 'leaf', 'dew', 'firefly'];
const isKind = (k: string): k is ReplayKind => (ORDER as string[]).includes(k);
/** `leaf:2026-01-02:isha` → '2026-01-02'; ids without a date sort by their text. */
const stamp = (id: string) => id.split(':')[1] ?? id;

/**
 * What the tree remembers having shown: the element AND its look («leaf:…:asr#golden»), so a change of look plays too —
 * a make-up turning a leaf golden, a wilting leaf turning green when it is prayed. A plain id saved by an older version
 * counts as seen for any look except golden.
 */
export const seenKey = (e: { id: string; kind: string }) => `${e.id}#${e.kind}`;
const isSeen = (e: ReplayElement, seen: Set<string>) => seen.has(seenKey(e)) || (seen.has(e.id) && e.kind !== 'golden');

export function planReplay(all: ReplayElement[], seen: Set<string>): { steps: Step[]; fresh: string[] } {
  const fresh = all.filter((e) => !isSeen(e, seen));
  const moving = fresh
    .filter((e): e is ReplayElement & { kind: ReplayKind } => isKind(e.kind))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || stamp(b.id).localeCompare(stamp(a.id)));

  const picked: typeof moving = [];
  let fruit = 0;
  for (const e of moving) {
    if (picked.length >= MAX_STEPS) break;
    if (e.kind === 'fruit' && fruit >= MAX_FRUIT) continue;
    if (e.kind === 'fruit') fruit++;
    picked.push(e);
  }

  // One after another, never overlapping.
  let at = 0;
  const steps = picked.map((e) => {
    const step: Step = { id: e.id, kind: e.kind, x: e.x, y: e.y, look: e.look, startMs: at, durMs: DURATION[e.kind] };
    at += DURATION[e.kind] + GAP_MS;
    return step;
  });
  return { steps, fresh: fresh.map(seenKey) };
}

/** When the last piece ends (0 when nothing plays). */
export const replayEnd = (steps: Step[]) => Math.max(0, ...steps.map((s) => s.startMs + s.durMs));
