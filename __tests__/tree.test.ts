import type { DayRecord } from '@/features/habit/ladder';
import type { Prayer } from '@/features/prayer/types';
import { buildHistory, wiltStage, type Blossom, type Fruit } from '@/features/rewards/history';
import { bakeKey } from '@/features/rewards/key';
import { buildRoots } from '@/features/rewards/roots';
import { growthOf, levelsOf, limbShare, makeBranches } from '@/features/rewards/growth';
import { underPill } from '@/features/rewards/crown';
import { leafPath } from '@/features/rewards/shapes';
import { ownerOf } from '@/features/rewards/skeleton';
import { buildTree } from '@/features/rewards/tree';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const prayed = (n: number, prayer: Prayer = 'maghrib'): DayRecord[] =>
  Array.from({ length: n }, (_, i) => ({ date: date(i), prayer, status: 'prayed' }));

function tree(records: DayRecord[], blossoms: Blossom[] = [], dayKey = '2027-06-01') {
  const input = buildHistory({
    records,
    awake: ['maghrib', 'isha'],
    sunnahDone: new Set(),
    blossoms,
    day: undefined,
    dayKey,
    now: 0,
    current: null,
    paused: false,
  });
  return { input, model: buildTree(input) };
}
const find = (m: ReturnType<typeof tree>, id: string) => m.model.elements.find((e) => e.id === id);

describe('the living tree (F05)', () => {
  it('is deterministic: the same records give the same tree', () => {
    expect(tree(prayed(30)).model).toEqual(tree(prayed(30)).model);
    expect(buildRoots()).toEqual(buildRoots());
  });

  it('starts bare: no leaf or blossom before any deed', () => {
    expect(tree([]).model.elements).toHaveLength(0);
    expect(tree([]).model.shapes.length).toBeGreaterThan(0);
  });

  it('adds one element per deed and never twice', () => {
    const records = prayed(5);
    expect(tree([...records, ...records]).model.elements).toHaveLength(5);
  });

  it('never shrinks, and old leaves stay where they are', () => {
    let before = new Set<string>();
    for (const n of [1, 10, 45, 120, 400]) {
      const ids = new Set(tree(prayed(n)).model.elements.map((e) => e.id));
      expect(ids.size).toBe(n);
      for (const id of before) expect(ids.has(id)).toBe(true);
      before = ids;
    }
    const first = `leaf:${date(0)}:maghrib`;
    expect(find(tree(prayed(30)), first)).toEqual(find(tree(prayed(31)), first));
  });

  it('merges old leaves so a long history stays light', () => {
    const size = (n: number) => tree(prayed(n)).model.shapes.reduce((sum, s) => sum + s.d.length, 0);
    // Older leaves are drawn as dense clusters, so the picture stays bounded.
    expect(size(1000)).toBeLessThan(220_000);
  });

  it('a make-up turns the same slot golden, with no extra element', () => {
    const missed: DayRecord = { date: date(0), prayer: 'asr', status: 'qada_pending' };
    const id = `leaf:${date(0)}:asr`;
    expect(find(tree([missed]), id)?.kind).toBe('dried');
    const made = tree([{ ...missed, qadaDoneOn: date(3) }]);
    expect(find(made, id)?.kind).toBe('golden');
    expect(made.model.elements).toHaveLength(1);
  });

  it('wilts in three steps, and today is wilting, not dried', () => {
    expect([0, 50, 90].map((n) => wiltStage(n, 0, 100))).toEqual(['fresh', 'drooping', 'wilted']);
    const today = tree([{ date: date(0), prayer: 'asr', status: 'qada_pending' }], [], date(0));
    expect(find(today, `leaf:${date(0)}:asr`)?.kind).toBe('wilting');
  });

  it('draws smaller leaves on sleeping limbs and a ripening bud on the next one', () => {
    const records = [...prayed(1, 'maghrib'), ...prayed(1, 'asr')];
    const m = tree(records);
    expect(find(m, `leaf:${date(0)}:asr`)!.size).toBeLessThan(find(m, `leaf:${date(0)}:maghrib`)!.size);
    expect(m.input.ripening).toEqual({ prayer: 'dhuhr', fill: 0 });
  });

  it('opens one blossom per part, bigger on weekends, parts of a story together', () => {
    const blossom = (unitId: string, part: number, large: boolean): Blossom => ({
      id: `blossom:${unitId}:${part}`,
      unitId,
      part,
      date: date(0),
      large,
    });
    const m = tree([], [blossom('yusuf', 1, true), blossom('yusuf', 2, true), blossom('fil', 1, false)]);
    const [a, b, c] = m.model.elements;
    expect(m.model.elements).toHaveLength(3);
    expect(a.size).toBeGreaterThan(c.size);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(25);
    expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(25);
  });
});

describe('growth with deeds (approved design)', () => {
  const levels = (n: number, awake = true) => Math.max(...makeBranches('maghrib', n, awake).map((b) => b.level));

  it('branches deepen slowly: 1 → 1 level, 30 → 2, 100 → 3, 400 → 4; sleeping limbs stop at 2', () => {
    expect([1, 30, 100, 400].map((n) => levels(n))).toEqual([1, 2, 3, 4]);
    expect(levels(400, false)).toBe(2);
  });

  it('a prayer limb is wider than every branch on it, and wider with more prayers', () => {
    for (const n of [5, 30, 100, 400]) {
      const [limb, ...rest] = makeBranches('maghrib', n, true);
      expect(rest.every((b) => b.w0 < limb.w0)).toBe(true);
    }
    expect(makeBranches('maghrib', 400, true)[0].w0).toBeGreaterThan(makeBranches('maghrib', 10, true)[0].w0);
    expect(limbShare(400)).toBeGreaterThan(limbShare(10));
  });

  it('never shrinks: size, woodiness and limbs only grow with deeds, and branches never vanish', () => {
    let last = growthOf(0);
    let ids = new Set(makeBranches('maghrib', 0, true).map((b) => `${b.level}:${b.c[2][0].toFixed(1)}`));
    for (let n = 1; n <= 400; n += 3) {
      const g = growthOf(n);
      expect(g.scale).toBeGreaterThanOrEqual(last.scale);
      expect(g.woody).toBeGreaterThanOrEqual(last.woody);
      expect(levelsOf(n, true)).toBeGreaterThanOrEqual(levelsOf(n - 3 > 0 ? n - 3 : 0, true));
      last = g;
      ids = new Set(makeBranches('maghrib', n, true).map((b) => `${b.level}:${b.c[2][0].toFixed(1)}`));
    }
    expect(ids.size).toBeGreaterThan(40);
  });

  it('starts small and green, ends full and brown', () => {
    expect(growthOf(0)).toMatchObject({ scale: 0.3, woody: 0 });
    expect(growthOf(1000).scale).toBe(1);
    expect(growthOf(400).woody).toBe(1);
  });

  it('the crown fills slowly: no filler leaves at 25 deeds, many at 400', () => {
    const leaves = (n: number) => tree(prayed(n)).model.shapes.filter((s) => typeof s.fill === 'string' && s.fill.startsWith('hsla')).length;
    expect(leaves(25)).toBe(0);
    expect(leaves(400)).toBeGreaterThan(0);
  });
});

describe('fruit and petals (D30, F11)', () => {
  const build = (fruits: { id: string; attachedTo: string | null; large: boolean }[], petals: string[] = [], blossoms: Blossom[] = []) => {
    const input = buildHistory({
      records: prayed(10),
      awake: ['maghrib', 'isha'],
      sunnahDone: new Set(),
      blossoms,
      fruits,
      petals,
      day: undefined,
      dayKey: '2027-06-01',
      now: 0,
      current: null,
      paused: false,
    });
    return { input, model: buildTree(input) };
  };
  const fruit = (id: string, attachedTo: string | null = null, large = false) => ({ id, attachedTo, large });
  const blossom: Blossom = { id: 'blossom:fil:1', unitId: 'fil', part: 1, date: '2026-01-01', large: false };

  it('one fruit element per milestone, which never moves when more fruit comes', () => {
    const a = build([fruit('first_leaf')]).model.elements.find((e) => e.id === 'fruit:first_leaf');
    const b = build([fruit('first_leaf'), fruit('juz_1'), fruit('khatma_1', null, true)]);
    expect(b.model.elements.filter((e) => e.kind === 'fruit')).toHaveLength(3);
    expect(b.model.elements.find((e) => e.id === 'fruit:first_leaf')).toEqual(a);
    expect(b.model.elements.find((e) => e.id === 'fruit:khatma_1')!.size).toBeGreaterThan(b.model.elements.find((e) => e.id === 'fruit:juz_1')!.size);
  });

  it('a story fruit ripens next to its blossom', () => {
    const m = build([fruit('story_fil', 'blossom:fil:1')], [], [blossom]).model.elements;
    const f = m.find((e) => e.id === 'fruit:story_fil')!;
    const b = m.find((e) => e.id === 'blossom:fil:1')!;
    expect(Math.hypot(f.x - b.x, f.y - b.y)).toBeLessThan(26); // it hangs from the same twig, just below the blossom
  });

  it('every story blossom is drawn on a branch and never under a prayer name (design §٤١)', () => {
    const units = ['fil', 'quraysh', 'maun', 'kawthar', 'kafirun', 'nasr', 'masad', 'ikhlas'];
    const all: Blossom[] = units.flatMap((u) => [1, 2].map((part) => ({ id: `blossom:${u}:${part}`, unitId: u, part, date: '2026-01-01', large: false })));
    const { model } = build([], [], all);
    const els = model.elements.filter((e) => e.kind === 'blossom');
    expect(els).toHaveLength(all.length);
    for (const e of els) expect(underPill(e.x, e.y)).toBe(false);
    // the same story blossoms stay where they are when more are read
    const again = build([], [], all.slice(0, 4)).model.elements.filter((e) => e.kind === 'blossom');
    for (const e of again) expect(els.find((x) => x.id === e.id)).toEqual(e);
  });

  it('petals add shapes and growth but no elements', () => {
    const none = build([]);
    const some = build([], ['2026-01-01', '2026-01-02']);
    expect(some.model.elements).toHaveLength(none.model.elements.length);
    const petal = (m: typeof some) => m.model.shapes.filter((x) => x.fill === 'rgba(247,200,184,0.75)').length;
    expect(petal(none)).toBe(0);
    expect(petal(some)).toBe(1);
    expect(some.model.scale).toBeGreaterThan(none.model.scale);
  });

  it('the picture changes when a fruit or a petal day is added', () => {
    const key = (f: ReturnType<typeof fruit>[], p: string[]) => bakeKey(build(f, p).input, false);
    expect(key([fruit('juz_1')], [])).not.toBe(key([], []));
    expect(key([], ['2026-01-01'])).not.toBe(key([], []));
  });
});

describe('where the motion grows things: exactly where they are painted (design §٤٩)', () => {
  const PLAYS = ['leaf', 'golden', 'blossom', 'fruit', 'dew', 'firefly'];
  const many = (n: number): Fruit[] => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, attachedTo: null, large: false }));
  const build = (days: number, fruits = many(0), blossoms: Blossom[] = []) => {
    const input = buildHistory({
      records: [...prayed(days, 'maghrib'), ...prayed(days, 'isha')],
      awake: ['maghrib', 'isha'],
      sunnahDone: new Set(),
      blossoms,
      fruits,
      day: undefined,
      dayKey: '2027-06-01',
      now: 0,
      current: null,
      paused: false,
    });
    return buildTree(input);
  };

  it('every element that plays has a painted look on a shown node of the right branch', () => {
    const m = build(40, many(3), [{ id: 'blossom:fil:1', unitId: 'fil', part: 1, date: '2026-01-01', large: false }]);
    const playing = m.elements.filter((e) => PLAYS.includes(e.kind));
    expect(playing.length).toBeGreaterThan(20);
    for (const e of playing) {
      expect(e.look).toBeDefined();
      expect(e.look!.node).toBeGreaterThanOrEqual(0);
      const prayer = /:(fajr|dhuhr|asr|maghrib|isha)$/.exec(e.id)?.[1];
      if (prayer && e.id.startsWith('leaf:')) expect(ownerOf(e.look!.node)).toBe(prayer);
      if (e.kind === 'blossom') expect(ownerOf(e.look!.node).startsWith('s')).toBe(true);
    }
    expect(Object.keys(m.reveal)).toEqual(expect.arrayContaining(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']));
  });

  it('a settled leaf grows as the very crown leaf the picture paints (same place, size, angle and green)', () => {
    const m = build(40);
    const leaves = m.elements.filter((e) => e.kind === 'leaf' && e.look);
    for (const e of leaves.slice(0, 30)) {
      const { x, y, size, ang, color } = e.look!;
      const d = leafPath(x, y, size, ang);
      expect(m.shapes.some((sh) => sh.fill === color && sh.d.includes(d))).toBe(true);
    }
  });

  it('fruit never stack: each sits on its own branch end while there are enough', () => {
    const m = build(400, many(8));
    const spots = m.elements.filter((e) => e.kind === 'fruit').map((e) => `${e.x.toFixed(1)},${e.y.toFixed(1)}`);
    expect(spots).toHaveLength(8);
    expect(new Set(spots).size).toBe(8);
  });

  it('a new fruit never moves the fruit already shown, however many there are', () => {
    let before = build(400, many(1)).elements.filter((e) => e.kind === 'fruit');
    for (let n = 2; n <= 26; n++) {
      const now = build(400, many(n)).elements.filter((e) => e.kind === 'fruit');
      for (const f of before) expect(now.find((x) => x.id === f.id)).toEqual(f);
      before = now;
    }
  });

  it('the motes of light in the air are their own still layer: only the tree sways', () => {
    const m = build(400);
    const mote = (sh: (typeof m.shapes)[number]) =>
      typeof sh.fill === 'object' && sh.fill !== null && 'colors' in sh.fill && /^rgba\((255,231,168|190,255,220),0\.55\)$/.test(sh.fill.colors[0]);
    expect(m.air.length).toBeGreaterThan(10);
    const spark = (sh: (typeof m.shapes)[number]) => sh.fill === 'rgba(255,236,180,0.6)';
    expect(m.air.filter(mote).length).toBe(m.air.filter((sh) => !spark(sh)).length / 2); // a soft halo and a bright core each
    expect(m.shapes.some(mote)).toBe(false);
    expect(m.air.some(spark)).toBe(true); // the crown sparkles stay still too
    expect(m.shapes.some(spark)).toBe(false);
  });

  it('the Qiyam star leaves are lights in the air too: they stay still while the tree sways', () => {
    const input = buildHistory({
      records: [...prayed(400, 'maghrib'), ...prayed(400, 'isha')],
      awake: ['maghrib', 'isha'],
      sunnahDone: new Set(['2027-05-01|sunnah_qiyam', '2027-05-02|sunnah_qiyam']),
      blossoms: [],
      fruits: [],
      day: undefined,
      dayKey: '2027-06-01',
      now: 0,
      current: null,
      paused: false,
    });
    const m = buildTree(input);
    const star = (sh: (typeof m.shapes)[number]) => sh.fill === '#CFE8FF';
    expect(m.elements.filter((e) => e.kind === 'starLeaf')).toHaveLength(2);
    expect(m.air.some(star)).toBe(true);
    expect(m.shapes.some(star)).toBe(false);
  });

  it('two fruits of one blossom hang side by side, never one on the other', () => {
    const fil = { id: 'blossom:fil:1', unitId: 'fil', part: 1, date: '2026-01-01', large: false };
    const one = [{ id: 'quran_1', attachedTo: 'blossom:fil:1', large: false }];
    const two = [...one, { id: 'story_fil', attachedTo: 'blossom:fil:1', large: false }];
    const a = build(40, one, [fil]).elements.find((e) => e.id === 'fruit:quran_1')!;
    const m = build(40, two, [fil]).elements;
    const [p, q] = ['fruit:quran_1', 'fruit:story_fil'].map((id) => m.find((e) => e.id === id)!);
    expect(p).toEqual(a); // the first one stays where it was
    expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(p.size + q.size * 0.6);
  });
});
