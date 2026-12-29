/**
 * The tree's standing rules (F05, F11, design §٤١ §٤٩): what was tested on the old flat tree, held on the living one.
 */
import type { DayRecord } from '@/features/habit/ladder';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { displayScale, zoomOf } from '@/features/rewards/camera';
import { CURVE_STEPS, underPill, type PackedNode } from '@/features/rewards/crown';
import { growthOf, levelsOf, LIMBS, limbShare, makeBranches } from '@/features/rewards/growth';
import { buildHistory, wiltStage, type Blossom, type Fruit } from '@/features/rewards/history';
import { bakeKey } from '@/features/rewards/key';
import { actsEnd, planActs, prepareAct, seenKey } from '@/features/rewards/living/acts';
import { buildGround } from '@/features/rewards/living/ground';
import { ACT } from '@/features/rewards/living/motion';
import { TREE, toDesign } from '@/features/rewards/living/space';
import { buildLiving, habit, type LivingElement, type LivingModel } from '@/features/rewards/living/tree';
import { at, type Shape } from '@/features/rewards/shapes';
import { ownerOf } from '@/features/rewards/skeleton';
import packed from '@/features/rewards/skeleton.json';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const prayed = (n: number, prayer: Prayer = 'maghrib'): DayRecord[] => Array.from({ length: n }, (_, i) => ({ date: date(i), prayer, status: 'prayed' }));

type More = Partial<Pick<Parameters<typeof buildHistory>[0], 'awake' | 'blossoms' | 'fruits' | 'petals' | 'dayKey' | 'sunnahDone' | 'current' | 'azkarDone'>>;
function tree(records: DayRecord[], more: More = {}) {
  const input = buildHistory({ records, awake: ['maghrib', 'isha'], sunnahDone: new Set(), blossoms: [], day: undefined, dayKey: '2027-06-01', now: 0, current: null, paused: false, ...more });
  return { input, model: buildLiving(input) };
}
const find = (m: LivingModel, id: string) => m.elements.find((e) => e.id === id);
/** Every still shape of the tree (the loose leaves are `flutter`). */
const shapesOf = (m: LivingModel): Shape[] => [...m.trunkBack, ...m.trunk, ...m.innerLight, ...m.owners.flatMap((o) => [...o.back, ...o.wood, ...o.front, ...o.top, ...o.crest])];
const fruit = (id: string, attachedTo: string | null = null): Fruit => ({ id, attachedTo, large: id.startsWith('khatma_') });
const prizes = (n: number) => Array.from({ length: n }, (_, i) => fruit(`m${i}`));
const fil: Blossom = { id: 'blossom:fil:1', unitId: 'fil', part: 1, date: '2026-01-01', large: false };

describe('the living tree (F05)', () => {
  it('is deterministic: the same records give the same tree', () => {
    expect(tree(prayed(30)).model).toEqual(tree(prayed(30)).model);
    expect(buildGround()).toEqual(buildGround());
  });

  it('starts bare: no leaf or blossom before any deed', () => {
    const { model } = tree([]);
    expect(model.elements).toHaveLength(0);
    expect(shapesOf(model).length).toBeGreaterThan(0);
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
  });

  it('grows by prayers, not by days: time passing and missed prayers add nothing', () => {
    const records = prayed(20);
    const size = (r: DayRecord[], dayKey: string) => tree(r, { dayKey }).model.scale;
    expect(size(records, '2030-01-01')).toBe(size(records, '2027-06-01'));
    const missed: DayRecord[] = Array.from({ length: 40 }, (_, i) => ({ date: date(i), prayer: 'fajr', status: 'qada_pending' }));
    expect(size([...records, ...missed], '2027-06-01')).toBe(size(records, '2027-06-01'));
    expect(size(prayed(200), '2027-06-01')).toBeGreaterThan(size(records, '2027-06-01'));
  });

  it('merges old leaves so a long history stays light', () => {
    const { model } = tree(prayed(1000));
    // Older leaves are drawn as dense clusters, and only so many flutter on their own.
    expect(shapesOf(model).reduce((sum, s) => sum + s.d.length, 0)).toBeLessThan(260_000);
    expect(model.flutter.length).toBeLessThanOrEqual(310);
  });

  it('a make-up turns the same slot golden, with no extra element', () => {
    const missed: DayRecord = { date: date(0), prayer: 'asr', status: 'qada_pending' };
    const id = `leaf:${date(0)}:asr`;
    expect(find(tree([missed]).model, id)?.kind).toBe('dried');
    const made = tree([{ ...missed, qadaDoneOn: date(3) }]).model;
    expect(find(made, id)?.kind).toBe('golden');
    expect(made.elements).toHaveLength(1);
  });

  it('wilts in three steps, and today is wilting, not dried', () => {
    expect([0, 50, 90].map((n) => wiltStage(n, 0, 100))).toEqual(['fresh', 'drooping', 'wilted']);
    const today = tree([{ date: date(0), prayer: 'asr', status: 'qada_pending' }], { dayKey: date(0) }).model;
    expect(find(today, `leaf:${date(0)}:asr`)?.kind).toBe('wilting');
  });

  it('draws smaller leaves on sleeping limbs and a ripening bud on the next one', () => {
    const { input, model } = tree([...prayed(1, 'maghrib'), ...prayed(1, 'asr')]);
    expect(find(model, `leaf:${date(0)}:asr`)!.size).toBeLessThan(find(model, `leaf:${date(0)}:maghrib`)!.size);
    expect(input.ripening).toEqual({ prayer: 'dhuhr', fill: 0 });
  });

  it('opens one blossom per part, bigger on weekends, parts of a story together', () => {
    const blossom = (unitId: string, part: number, large: boolean): Blossom => ({ id: `blossom:${unitId}:${part}`, unitId, part, date: date(0), large });
    const { model } = tree([], { blossoms: [blossom('yusuf', 1, true), blossom('yusuf', 2, true), blossom('fil', 1, false)] });
    const [a, b, c] = ['yusuf:1', 'yusuf:2', 'fil:1'].map((k) => find(model, `blossom:${k}`)!);
    expect(model.elements.filter((e) => e.kind === 'blossom')).toHaveLength(3);
    expect(a.size).toBeGreaterThan(c.size);
    expect(a.owner).toBe(b.owner);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(25);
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
    let ids = new Set<string>();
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
    const fillers = (n: number) => shapesOf(tree(prayed(n)).model).filter((s) => typeof s.fill === 'string' && s.fill.startsWith('hsla')).length;
    expect(fillers(25)).toBe(0);
    expect(fillers(400)).toBeGreaterThan(0);
  });
});

describe('fruit and reading days (D30, F11)', () => {
  const build = (fruits: Fruit[], petals: string[] = [], blossoms: Blossom[] = []) => tree(prayed(10), { fruits, petals, blossoms });

  it('one fruit element per milestone, which never moves when more fruit comes', () => {
    const a = find(build([fruit('first_leaf')]).model, 'fruit:first_leaf');
    const b = build([fruit('first_leaf'), fruit('juz_1'), fruit('khatma_1')]).model;
    // A juz has no fruit: it lights its piece of the roots, under the same id.
    expect(b.elements.filter((e) => e.kind === 'fruit')).toHaveLength(2);
    expect(find(b, 'fruit:juz_1')?.kind).toBe('juz');
    expect(find(b, 'fruit:first_leaf')).toEqual(a);
    expect(find(b, 'fruit:khatma_1')!.size).toBeGreaterThan(find(b, 'fruit:first_leaf')!.size);
  });

  it('a story fruit ripens next to its blossom', () => {
    const m = build([fruit('story_fil', 'blossom:fil:1')], [], [fil]).model;
    const f = find(m, 'fruit:story_fil')!;
    const b = find(m, 'blossom:fil:1')!;
    expect(Math.hypot(f.x - b.x, f.y - b.y)).toBeLessThan(40);
  });

  it('every story blossom is drawn on a branch and never under a prayer name (design §٤١)', () => {
    const units = ['fil', 'quraysh', 'maun', 'kawthar', 'kafirun', 'nasr', 'masad', 'ikhlas'];
    const all: Blossom[] = units.flatMap((u) => [1, 2].map((part) => ({ id: `blossom:${u}:${part}`, unitId: u, part, date: '2026-01-01', large: false })));
    const flowers = (m: LivingModel) => m.elements.filter((e) => e.kind === 'blossom');
    const els = flowers(build([], [], all).model);
    expect(els).toHaveLength(all.length);
    for (const e of els) {
      expect(e.owner!.startsWith('s')).toBe(true);
      expect(underPill(e.x, e.y)).toBe(false);
    }
    // The same story blossoms stay on their place along the branch when more are read.
    for (const e of flowers(build([], [], all.slice(0, 4)).model)) expect(els.find((x) => x.id === e.id)!.look!.limbU).toBe(e.look!.limbU);
  });

  it('a reading day adds petals, hair roots and growth', () => {
    const none = build([]).model;
    const some = build([], ['2026-01-01', '2026-01-02']).model;
    const petals = (m: LivingModel) => shapesOf(m).filter((s) => s.fill === 'rgba(247,200,184,0.75)').length;
    expect(petals(none)).toBe(0);
    expect(petals(some)).toBeGreaterThan(0);
    expect(some.elements.filter((e) => e.kind === 'readDay')).toHaveLength(2);
    expect(some.elements).toHaveLength(none.elements.length + 2);
    expect(some.scale).toBeGreaterThan(none.scale);
  });

  it('the picture changes when a fruit or a petal day is added', () => {
    const key = (f: Fruit[], p: string[]) => bakeKey(build(f, p).input, false);
    expect(key([fruit('juz_1')], [])).not.toBe(key([], []));
    expect(key([], ['2026-01-01'])).not.toBe(key([], []));
  });
});

describe('where the motion grows things: exactly where they are painted (design §٤٩)', () => {
  const PLAYS = ['leaf', 'golden', 'blossom', 'fruit'];
  const build = (days: number, fruits: Fruit[] = [], blossoms: Blossom[] = []) => tree([...prayed(days, 'maghrib'), ...prayed(days, 'isha')], { fruits, blossoms }).model;

  it('every element that plays has a painted look on a node of the right branch', () => {
    const m = build(40, prizes(3), [fil]);
    const playing = m.elements.filter((e) => PLAYS.includes(e.kind));
    expect(playing.length).toBeGreaterThan(20);
    for (const e of playing) {
      expect(e.look).toBeDefined();
      expect(e.look!.node).toBeGreaterThanOrEqual(0);
      const prayer = /:(fajr|dhuhr|asr|maghrib|isha)$/.exec(e.id)?.[1];
      if (prayer && e.id.startsWith('leaf:')) expect(e.owner).toBe(prayer);
      if (e.kind === 'blossom') expect(e.owner!.startsWith('s')).toBe(true);
    }
    expect(Object.keys(m.reveal)).toEqual(expect.arrayContaining(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']));
  });

  it('a settled leaf grows as the very leaf the picture paints (same place, size, angle and green)', () => {
    const m = build(40);
    const leaves = m.elements.filter((e) => e.kind === 'leaf' && e.look && !e.look.glow);
    const loose = leaves.filter((e) => m.flutter.some((l) => l.x === e.look!.x && l.y === e.look!.y && l.size === e.look!.size && l.ang === e.look!.ang && l.color === e.look!.color));
    expect(leaves.length).toBeGreaterThan(20);
    // The rest lie behind, merged into their branch's still layer.
    expect(loose.length).toBeGreaterThan(leaves.length / 3);
  });

  it('fruit never stack: each hangs in its own place', () => {
    const spots = build(400, prizes(8)).elements.filter((e) => e.kind === 'fruit').map((e) => `${e.x.toFixed(1)},${e.y.toFixed(1)}`);
    expect(spots).toHaveLength(8);
    expect(new Set(spots).size).toBe(8);
  });

  it('a new fruit never moves the fruit already shown, however many there are', () => {
    let before = build(400, prizes(1)).elements.filter((e) => e.kind === 'fruit');
    for (let n = 2; n <= 26; n++) {
      const now = build(400, prizes(n)).elements.filter((e) => e.kind === 'fruit');
      for (const f of before) expect(now.find((x) => x.id === f.id)).toEqual(f);
      before = now;
    }
  });

  it('the motes of light in the air are their own still layer: only the tree sways', () => {
    const m = build(400);
    const mote = (s: Shape) => typeof s.fill === 'object' && s.fill !== null && 'colors' in s.fill && /^rgba\((255,231,168|190,255,220),0\.55\)$/.test(s.fill.colors[0]);
    const spark = (s: Shape) => s.fill === 'rgba(255,236,180,0.6)';
    expect(m.air.filter(mote).length).toBeGreaterThan(5);
    expect(m.air.some(spark)).toBe(true);
    expect(shapesOf(m).some(mote)).toBe(false);
    expect(shapesOf(m).some(spark)).toBe(false);
  });

  it('the Qiyam star leaves are lights in the air too: they stay still while the tree sways', () => {
    const { model } = tree([...prayed(400, 'maghrib'), ...prayed(400, 'isha')], { sunnahDone: new Set(['2027-05-01|sunnah_qiyam', '2027-05-02|sunnah_qiyam']) });
    const star = (s: Shape) => s.fill === '#CFE8FF';
    expect(model.elements.filter((e) => e.kind === 'starLeaf')).toHaveLength(2);
    expect(model.air.some(star)).toBe(true);
    expect(shapesOf(model).some(star)).toBe(false);
  });

  it('two fruits of one blossom hang side by side, never one on the other', () => {
    const one = [fruit('quran_1', fil.id)];
    const two = [...one, fruit('story_fil', fil.id)];
    const a = find(build(40, one, [fil]), 'fruit:quran_1')!;
    const m = build(40, two, [fil]);
    const [p, q] = ['fruit:quran_1', 'fruit:story_fil'].map((id) => find(m, id)!);
    expect(p).toEqual(a); // the first one stays where it was
    expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(p.size + q.size * 0.6);
  });
});

describe('camera', () => {
  it('is close when small and 1× when full, and never zooms in as the tree grows', () => {
    expect(displayScale(1)).toBe(1);
    expect(zoomOf(1)).toBe(1);
    expect(zoomOf(0.3)).toBeCloseTo(2.4, 5);
    let last = 0;
    for (let total = 0; total <= 1200; total += 20) {
      const d = displayScale(growthOf(total).scale);
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
    expect(zoomOf(growthOf(0).scale)).toBeGreaterThan(zoomOf(growthOf(300).scale));
  });

  it('keeps every element inside the 390 × 790 picture and above the cards, small or full', () => {
    expect(TREE).toEqual({ cx: 195, groundY: 519, base: 376, unit: 1.25 });
    for (const n of [0, 20, 400]) {
      const { model } = tree([...prayed(n, 'maghrib'), ...prayed(n, 'isha'), ...prayed(Math.floor(n / 2), 'dhuhr')], { current: 'isha' });
      const z = displayScale(model.scale);
      for (const e of model.elements) {
        const [dx, dy] = toDesign(e.x, e.y);
        const x = 195 + (dx - 195) * z;
        const y = 519 + (dy - 519) * z;
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(390);
        expect(y).toBeGreaterThan(40);
        expect(y).toBeLessThan(590);
      }
    }
  });
});

describe('the way the light travels to what is new (design §٤٩)', () => {
  const records = PRAYERS.flatMap((prayer) => prayed(60, prayer));
  const { model } = tree(records, { awake: [...PRAYERS], blossoms: [fil] });
  const z = displayScale(model.scale);
  const playing = model.elements.filter((e) => ['leaf', 'golden', 'blossom'].includes(e.kind) && e.look);
  const preps = playing.map((e) => ({ e, q: prepareAct(model, e, z) }));
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  it('runs along the wood and ends exactly where the thing is painted', () => {
    expect(preps.length).toBeGreaterThan(20);
    for (const { e, q } of preps) {
      expect(q.spot).toEqual(toDesign(e.look!.x, e.look!.y));
      expect(q.wood[q.wood.length - 1]).toEqual(q.spot);
    }
  });

  it('a leaf on the limb runs only on that limb, as the young tree holds it', () => {
    const young = habit(model.m, model.scale);
    const golden = tree([{ date: date(0), prayer: 'asr', status: 'qada_pending', qadaDoneOn: date(1) }, ...prayed(60)]).model;
    const e = golden.elements.find((x) => x.kind === 'golden')!;
    const q = prepareAct(golden, e, displayScale(golden.scale));
    const curve = habit(golden.m, golden.scale).of('asr').curve(LIMBS.asr);
    const painted = Array.from({ length: 401 }, (_, i) => toDesign(at(curve, i / 400).x, at(curve, i / 400).y));
    for (const p of q.wood.slice(0, -1)) expect(Math.min(...painted.map((w) => dist(p, w)))).toBeLessThan(2.5);
    expect(young.sy).toBeGreaterThan(0);
  });

  it('a prayer leaf sets off from its name on the ring; a blossom from the story card', () => {
    for (const p of PRAYERS) {
      const found = preps.find(({ e }) => e.kind === 'leaf' && e.id.endsWith(`:${p}`))!;
      expect(found.q.prayer).toBe(p);
      expect(found.q.way.length).toBeGreaterThan(1);
    }
    const b = preps.find(({ e }) => e.id === fil.id)!;
    expect(b.q.owner!.startsWith('s')).toBe(true);
    expect(b.q.roots.length).toBe(1);
  });

  it('never has a way without a length, even for an element without a painted look', () => {
    const bare: LivingElement = { id: `leaf:${date(0)}:fajr`, kind: 'leaf', x: 200, y: 200, size: 10 };
    const q = prepareAct(model, bare, z);
    expect(q.way.length).toBeGreaterThan(1);
    for (const { q: each } of preps) expect(dist(each.way[0], each.way[each.way.length - 1])).toBeGreaterThan(0);
  });
});

describe('the skeleton the wood is drawn from', () => {
  const nodes = packed as PackedNode[];
  it('limb node j sits on its design curve at j / CURVE_STEPS', () => {
    for (const p of PRAYERS) {
      const owner = PRAYERS.indexOf(p);
      const curve = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n[3] === owner && n[5] === 1).sort((a, b) => a.n[4] - b.n[4] || a.i - b.i);
      curve.forEach(({ n, i }, j) => {
        const q = at(LIMBS[p], j / CURVE_STEPS);
        expect(Math.hypot(n[0] - q.x, n[1] - q.y)).toBeLessThan(0.6);
        expect(ownerOf(i)).toBe(p);
      });
    }
  });
});

describe('what is new, and in what order it plays', () => {
  const el = (id: string, kind: LivingElement['kind']): LivingElement => ({ id, kind, x: 0, y: 0, size: 1 });
  const plan = (all: LivingElement[], seen: string[] = []) => planActs(all, new Set(seen));

  it('plays only what is new, and nothing when nothing is', () => {
    const all = [el('leaf:2026-01-01:isha', 'leaf'), el('leaf:2026-01-02:isha', 'leaf')];
    expect(plan(all, all.map((e) => e.id)).queue).toEqual([]);
    const some = plan(all, ['leaf:2026-01-01:isha']);
    expect(some.queue.map((q) => q.el.id)).toEqual(['leaf:2026-01-02:isha']);
    expect(some.fresh).toEqual(['leaf:2026-01-02:isha#leaf']);
  });

  it('plays a change of look: a made-up leaf turning golden, a wilting leaf turning green', () => {
    // An older version saved the plain id: the golden change still plays, a plain leaf does not.
    expect(plan([el('leaf:2026-01-01:asr', 'golden')], ['leaf:2026-01-01:asr']).queue.map((q) => q.kind)).toEqual(['golden']);
    expect(plan([el('leaf:2026-01-01:asr', 'leaf')], ['leaf:2026-01-01:asr']).queue).toEqual([]);
    const now = el('leaf:2026-01-05:dhuhr', 'leaf');
    expect(plan([now], ['leaf:2026-01-05:dhuhr#wilting']).queue.map((q) => q.kind)).toEqual(['leaf']);
    expect(plan([now], [seenKey(now)]).queue).toEqual([]);
  });

  it('puts fruit first, then blossoms, then made-up and newest leaves', () => {
    const all = [el('leaf:2026-01-01:isha', 'leaf'), el('leaf:2026-01-03:isha', 'leaf'), el('blossom:fil:1', 'blossom'), el('fruit:story_fil', 'fruit'), el('leaf:2026-01-02:isha', 'golden')];
    expect(plan(all).queue.map((q) => q.el.id)).toEqual(['fruit:story_fil', 'blossom:fil:1', 'leaf:2026-01-02:isha']);
    const leaves = [1, 3, 2, 4].map((d) => el(`leaf:2026-01-0${d}:isha`, 'leaf'));
    expect(plan(leaves).queue.map((q) => q.el.id)).toEqual(['leaf:2026-01-04:isha', 'leaf:2026-01-03:isha', 'leaf:2026-01-02:isha']);
  });

  it('plays the deeds one after another, never overlapping', () => {
    const { queue } = plan([el('fruit:story_fil', 'fruit'), el('blossom:fil:1', 'blossom'), el('leaf:2026-01-01:asr', 'golden')]);
    expect(queue.map((q) => q.startMs)).toEqual([0, ACT.MS + ACT.GAP, 2 * (ACT.MS + ACT.GAP)]);
    expect(actsEnd(queue)).toBe(queue[2].startMs + ACT.MS);
    expect(actsEnd([])).toBe(0);
  });

  it('never animates more than three deeds; the rest just appears, and still counts as seen', () => {
    const all = [...Array.from({ length: 5 }, (_, i) => el(`fruit:f${i}`, 'fruit')), ...Array.from({ length: 30 }, (_, i) => el(`leaf:2026-01-${String(i + 1).padStart(2, '0')}:isha`, 'leaf'))];
    const p = plan(all);
    expect(p.queue).toHaveLength(ACT.MAX);
    expect(p.more).toBe(35 - ACT.MAX);
    expect(p.fresh).toHaveLength(35);
  });

  it('ignores what has no motion (dried and wilting leaves)', () => {
    const p = plan([el('leaf:2026-01-01:asr', 'dried'), el('leaf:2026-01-01:fajr', 'wilting')]);
    expect(p.queue).toEqual([]);
    expect(p.fresh).toHaveLength(2);
  });

  it('azkar play beside the deeds, never queued behind them', () => {
    const p = plan([el('dew:2026-01-01', 'dew'), el('firefly:2026-01-01', 'firefly'), el('leaf:2026-01-01:asr', 'leaf')]);
    expect(p.queue.map((q) => q.kind)).toEqual(['leaf']);
    expect(p.azkar.map((q) => [q.kind, q.startMs])).toEqual([['dew', 0], ['firefly', ACT.MS + ACT.GAP]]);
  });
});
