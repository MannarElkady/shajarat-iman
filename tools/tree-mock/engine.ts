/** What the design page may use of the app's tree, and sample histories to show it with. */
import type { TreeInput, Leaf } from '@/features/rewards/history';
import { PRAYERS, type Prayer } from '@/features/prayer/types';

export { buildLiving } from '@/features/rewards/living/tree';
export { NAMES } from '@/features/rewards/living/space';
export { actsEnd, planActs, prepareAct, sapWays } from '@/features/rewards/living/acts';
export { actFrame } from '@/features/rewards/living/frames';
export { beadRadius, hostAngle, onLeaf, REST } from '@/features/rewards/living/guests';
export { dewArt, dropArt, fireflyArt, leafArt } from '@/features/rewards/living/art';
export * from '@/features/rewards/living/motion';
export { displayScale } from '@/features/rewards/camera';
export { seenKey } from '@/features/rewards/living/acts';
export { randomFor } from '@/features/rewards/rng';
export { forDawn } from '@/features/rewards/living/dawn';
export { getScheme, setScheme, toLamp } from '@/ui/theme';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const UNITS = ['fil', 'yusuf', 'quraysh', 'maun', 'kawthar', 'kafirun', 'nasr', 'masad', 'ikhlas', 'musa', 'nuh', 'kahf', 'maryam', 'dawud'];
/** When each prayer joins the sample person's day. */
const JOINS: Record<Prayer, number> = { maghrib: 0, isha: 0, asr: 25, fajr: 55, dhuhr: 80 };

export type Extra = 'leaf' | 'golden' | 'leaflet' | 'sunBlossom' | 'starLeaf' | 'lantern' | 'blossom' | 'readDay' | 'juz' | 'khatma' | 'fruit' | 'dew' | 'firefly';

/**
 * A sample person on their `day`-th day (1 = the first). `add` puts one more deed on top, so before/after differ by it.
 * `juz` overrides how much of the Quran was read.
 */
export function sample(day: number, add: Extra[] = [], o: { juz?: number; missed?: boolean } = {}): TreeInput {
  const has = (e: Extra) => add.includes(e);
  const today = date(day - 1);
  const leaves: Leaf[] = [];
  const slots: Partial<Record<Prayer, number>> = {};
  const put = (i: number, prayer: Prayer, kind: Leaf['kind'], isToday = false) => {
    const slot = slots[prayer] ?? 0;
    slots[prayer] = slot + 1;
    leaves.push({ id: `leaf:${date(i)}:${prayer}`, prayer, date: date(i), kind, slot, today: isToday });
  };
  // The missed prayer that the make-up scene turns green again.
  const missed = day > 3 && (o.missed || has('golden')) ? day - 4 : -1;
  for (let i = 0; i < day - 1; i++) {
    for (const p of PRAYERS) {
      if (i < JOINS[p]) continue;
      if (i === missed && p === 'maghrib') {
        put(i, p, has('golden') ? 'golden' : 'dried');
        continue;
      }
      const late = i > 2 && (i * 7 + PRAYERS.indexOf(p) * 3) % 29 === 0;
      const waits = late && day >= 30 && i > day - 25;
      put(i, p, waits ? 'dried' : late ? 'golden' : 'leaf');
    }
  }
  put(day - 1, 'maghrib', 'leaf', true);
  if (has('leaf')) put(day - 1, 'isha', 'leaf', true);

  const parts = Math.floor(day / 4);
  const blossoms = Array.from({ length: Math.min(40, parts) + (has('blossom') ? 1 : 0) }, (_, i) => {
    const unitId = UNITS[Math.floor(i / 3) % UNITS.length];
    return { id: `blossom:${unitId}:${(i % 3) + 1}`, unitId, part: (i % 3) + 1, date: date(i * 4), large: i % 7 === 5 };
  });
  const juz = o.juz ?? Math.min(30, Math.floor(day / 12));
  const read = has('khatma') ? 30 : Math.min(30, juz + (has('juz') ? 1 : 0));
  const fruit = (id: string, attachedTo: string | null = null) => ({ id, attachedTo, large: id.startsWith('khatma_') });
  const made = leaves.filter((l) => l.kind === 'leaf' || l.kind === 'golden').length;
  // The same achievements the app gives fruit for (`milestones.ts`). A juz only lights its piece of the roots.
  const fruits = [
    ...(day >= 7 ? [fruit('first_leaf')] : []),
    ...(day >= 14 ? [fruit('first_full_day')] : []),
    ...(day >= 30 ? [fruit('steady_week')] : []),
    ...Array.from({ length: Math.floor(made / 100) }, (_, i) => fruit(`prayers_${(i + 1) * 100}`)),
    ...[5, 10, 25].flatMap((n) => (blossoms[n - 1] && day >= n * 4 ? [fruit(`quran_${n}`, blossoms[n - 1].id)] : [])),
    ...blossoms.filter((b, i) => b.part === 3 && day >= i * 4 + 4).map((b) => fruit(`story_${b.unitId}`, b.id)),
    ...Array.from({ length: read }, (_, i) => fruit(`juz_${i + 1}`)),
    ...(read === 30 ? [fruit('khatma_1')] : []),
    ...(has('fruit') ? [fruit(`prayers_${(Math.floor(made / 100) + 1) * 100}`)] : []),
  ];
  const past = (every: number, from: number) => Array.from({ length: day - 1 }, (_, i) => i).filter((i) => i >= from && i % every === 0).map(date);
  return {
    awake: PRAYERS.filter((p) => JOINS[p] < day),
    leaves,
    leaflets: [...past(5, 20), ...(has('leaflet') ? [today] : [])].map((d) => ({ id: `leaflet:${d}:sunnah_maghrib`, prayer: 'maghrib' as Prayer })),
    nafl: [
      ...past(17, 30).map((d) => ({ id: `nafl:${d}:sunnah_duha`, key: 'sunnah_duha' as const, date: d })),
      ...past(23, 45).map((d) => ({ id: `nafl:${d}:sunnah_qiyam`, key: 'sunnah_qiyam' as const, date: d })),
      ...(has('sunBlossom') ? [{ id: `nafl:${today}:sunnah_duha`, key: 'sunnah_duha' as const, date: today }] : []),
      ...(has('starLeaf') ? [{ id: `nafl:${today}:sunnah_qiyam`, key: 'sunnah_qiyam' as const, date: today }] : []),
    ],
    blossoms,
    fruits,
    petals: [...past(6, 5), ...(has('readDay') ? [today] : [])],
    lanterns: [...past(60, 60), ...(has('lantern') ? [today] : [])],
    dew: [...past(3, 8), ...(has('dew') ? [today] : [])],
    fireflies: [...past(4, 9), ...(has('firefly') ? [today] : [])],
    buds: Object.fromEntries(PRAYERS.filter((p) => p !== 'maghrib' && !(p === 'isha' && has('leaf'))).map((p) => [p, p === 'isha' ? 'now' : 'upcoming'])),
    ripening: day > 1 && day < 80 ? { prayer: day <= 25 ? 'asr' : day <= 55 ? 'fajr' : 'dhuhr', fill: 0.4 } : null,
  };
}
export * as Pictures from '@/features/rewards/living/pictures';
export * as Scenes from '@/features/rewards/living/scenes';
