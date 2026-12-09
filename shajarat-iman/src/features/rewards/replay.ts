/**
 * What plays when the app opens after the tree has grown (F05 §5, D87): only what is new since the last
 * view, newest first, about 3 s in total, at most 2 fruit moments; the rest just appears. Each piece is one motion
 * (design §٤١ب): a spark runs from the roots along the doer's limb, then the new thing grows and settles. Pure.
 */
export type ReplayElement = { id: string; kind: string; x: number; y: number };
export type ReplayKind = 'leaf' | 'golden' | 'blossom' | 'fruit' | 'dew' | 'firefly';
export type Step = { id: string; kind: ReplayKind; x: number; y: number; startMs: number; durMs: number };

/** One piece, spark + growth + settle: never longer than 1.6 s. */
export const DURATION: Record<ReplayKind, number> = { leaf: 1100, golden: 1300, blossom: 1600, fruit: 1400, dew: 1000, firefly: 1000 };
export const MAX_STEPS = 10;
export const MAX_FRUIT = 2;
export const TOTAL_MS = 3000;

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

  // One after another, a little overlapped; squeezed to fit in TOTAL_MS.
  let at = 0;
  const raw = picked.map((e) => {
    const start = at;
    at += DURATION[e.kind] * 0.45;
    return start;
  });
  const lastEnd = picked.length ? raw[raw.length - 1] + DURATION[picked[picked.length - 1].kind] : 0;
  const k = lastEnd > TOTAL_MS ? (TOTAL_MS - DURATION[picked[picked.length - 1].kind]) / raw[raw.length - 1] : 1;
  const steps = picked.map((e, i) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, startMs: Math.round(raw[i] * k), durMs: DURATION[e.kind] }));
  return { steps, fresh: fresh.map(seenKey) };
}
