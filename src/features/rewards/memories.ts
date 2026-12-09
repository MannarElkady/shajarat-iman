/** The memory text of a fruit (F05 §4): parsed from its id. Pure. */
export type MemoryKind =
  | { kind: 'first_leaf' | 'first_full_day' | 'first_return' | 'all_fard' | 'first_sunnah' | 'steady_week' }
  | { kind: 'quran'; n: number }
  | { kind: 'story'; unitId: string }
  | { kind: 'ladder'; prayer: string }
  | { kind: 'prayers'; n: number }
  | { kind: 'juz'; n: number; khatma: number }
  | { kind: 'khatma'; n: number };

const FIXED = ['first_leaf', 'first_full_day', 'first_return', 'all_fard', 'first_sunnah', 'steady_week'] as const;

export function parseMilestone(id: string): MemoryKind | null {
  const fixed = FIXED.find((f) => f === id);
  if (fixed) return { kind: fixed };
  let m = id.match(/^quran_(\d+)$/);
  if (m) return { kind: 'quran', n: Number(m[1]) };
  m = id.match(/^story_(.+)$/);
  if (m) return { kind: 'story', unitId: m[1] };
  m = id.match(/^ladder_(fajr|dhuhr|asr|maghrib|isha)$/);
  if (m) return { kind: 'ladder', prayer: m[1] };
  m = id.match(/^prayers_(\d+)$/);
  if (m) return { kind: 'prayers', n: Number(m[1]) };
  m = id.match(/^juz_(\d+)(?:_k(\d+))?$/);
  if (m) return { kind: 'juz', n: Number(m[1]), khatma: Number(m[2] ?? 1) };
  m = id.match(/^khatma_(\d+)$/);
  if (m) return { kind: 'khatma', n: Number(m[1]) };
  return null;
}
