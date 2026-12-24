import type { DayRecord } from '@/features/habit/ladder';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { buildHistory, type Blossom, type Fruit } from '@/features/rewards/history';
import { displayScale } from '@/features/rewards/camera';
import { actsEnd, planActs, prepareAct, seenKey, type ActKind } from '@/features/rewards/living/acts';
import { captionAt, playEnd } from '@/features/rewards/living/captions';
import ar from '@/i18n/ar.json';
import en from '@/i18n/en.json';
import { actFrame } from '@/features/rewards/living/frames';
import { covers, hostAngle, REST } from '@/features/rewards/living/guests';
import { ACT, ROOT_SHARE, along, breathe, flutter, sapPoint, seg, slice, spring, treeShear, windAngle } from '@/features/rewards/living/motion';
import { readingOf, rootShare } from '@/features/rewards/living/roots';
import { behindName } from '@/features/rewards/living/space';
import { buildLiving, habit, type LivingElement } from '@/features/rewards/living/tree';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const TOTALS = [0, 1, 3, 7, 14, 40, 150, 400, 1000];
const AWAKE: Prayer[][] = [['isha'], ['maghrib', 'isha'], [...PRAYERS]];

type Extra = { missed?: number; blossoms?: number; petals?: number; juz?: number; prizes?: number; khatma?: boolean; azkar?: string[]; sunnah?: string[]; fasts?: string[]; made?: boolean };
/** `total` prayers shared by the awake limbs. */
function input(total: number, awake: Prayer[], x: Extra = {}) {
  const records: DayRecord[] = Array.from({ length: total }, (_, i) => ({ date: date(Math.floor(i / awake.length)), prayer: awake[i % awake.length], status: 'prayed' as const }));
  for (let i = 0; i < (x.missed ?? 0); i++) records.push({ date: date(500 + i), prayer: awake[0], status: 'qada_pending', ...(x.made ? { qadaDoneOn: date(600) } : {}) });
  const blossoms: Blossom[] = Array.from({ length: x.blossoms ?? 0 }, (_, i) => ({ id: `blossom:u${Math.floor(i / 3)}:${(i % 3) + 1}`, unitId: `u${Math.floor(i / 3)}`, part: (i % 3) + 1, date: date(i), large: false }));
  const fruits: Fruit[] = [
    ...Array.from({ length: x.juz ?? 0 }, (_, i) => ({ id: `juz_${i + 1}`, attachedTo: null, large: false })),
    ...Array.from({ length: x.prizes ?? 0 }, (_, i) => ({ id: `prayers_${(i + 1) * 100}`, attachedTo: null, large: false })),
  ];
  if (x.khatma) fruits.push({ id: 'khatma_1', attachedTo: null, large: true });
  return buildHistory({
    records, awake, sunnahDone: new Set(x.sunnah), blossoms, fruits, petals: Array.from({ length: x.petals ?? 0 }, (_, i) => date(i)), fasts: x.fasts, azkarDone: x.azkar,
    day: undefined, dayKey: '2028-06-01', now: 0, current: null, paused: false,
  });
}
const RICH: Extra = { missed: 2, blossoms: 5, petals: 6, juz: 4, prizes: 4, azkar: ['2028-05-30|morning', '2028-05-30|evening'], sunnah: ['2028-05-30|sunnah_duha', '2028-05-30|sunnah_qiyam', '2028-05-30|sunnah_maghrib'], fasts: ['2028-02-20', '2028-02-21'] };
const CASES = TOTALS.flatMap((t) => AWAKE.map((a) => [t, a] as const));

/** Every painted point of the wood, tree space. */
function woodOf(m: ReturnType<typeof buildLiving>) {
  const pts: [number, number][] = [];
  for (const o of m.owners) {
    for (const s of o.wood) {
      for (const seg_ of s.d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) pts.push([Number(seg_[1]), Number(seg_[2])]);
    }
  }
  return pts;
}

describe('the living tree: nothing floats', () => {
  it.each(CASES)('%i deeds, awake %j: every branch starts in the trunk', (total, awake) => {
    const m = buildLiving(input(total, awake, RICH));
    for (const o of m.owners) {
      // The collar is the taper whose light starts at the trunk's heart.
      const collar = o.wood.find((s) => typeof s.fill === 'object' && 'from' in s.fill && s.fill.from[0] === 196);
      expect(collar).toBeDefined();
      const end = (collar!.fill as { to: [number, number] }).to;
      expect(end[0]).toBeCloseTo(o.pivot[0], 5);
      expect(end[1]).toBeCloseTo(o.pivot[1], 5);
      expect(Math.abs(o.pivot[0] - 196)).toBeLessThan(10);
    }
  });

  it.each(CASES)('%i deeds, awake %j: every new thing sits on painted wood', (total, awake) => {
    const m = buildLiving(input(total, awake, RICH));
    const wood = woodOf(m);
    const near = (e: LivingElement) => Math.min(...wood.map(([x, y]) => Math.hypot(x - e.look!.x, y - e.look!.y)));
    for (const e of m.elements) {
      if (!e.look || e.kind === 'dew' || e.kind === 'firefly') continue;
      // A fruit hangs by its stem, so it may hang a little lower.
      expect({ id: e.id, far: near(e) > (e.kind === 'starLeaf' || e.kind === 'fruit' ? 20 : 14) }).toEqual({ id: e.id, far: false });
    }
  });

  it('every dew drop and firefly sits on a painted leaf, and nothing lies over the drop', () => {
    const azkar = Array.from({ length: 7 }, (_, i) => `2028-05-2${i}`).flatMap((d) => [`${d}|morning`, `${d}|evening`]);
    for (const [total, awake] of CASES) {
      const m = buildLiving(input(total, awake, { ...RICH, azkar }));
      expect(m.guests).toHaveLength(14);
      const leaves = new Map(m.flutter.map((l) => [l.key, l]));
      expect(leaves.size).toBe(m.flutter.length);
      for (const q of m.guests) {
        const l = leaves.get(q.leaf)!;
        const e = m.elements.find((x) => x.id === q.id)!;
        const { dip, swell } = REST[q.kind];
        expect({ id: q.id, total, on: covers({ ...l, ang: hostAngle(l, dip) }, [e.x, e.y], swell) }).toEqual({ id: q.id, total, on: true });
        if (total < 40) continue;
        // No firefly in a drop, no two drops in one.
        for (const o of m.guests) {
          if (o.id >= q.id) continue;
          const f = m.elements.find((x) => x.id === o.id)!;
          expect({ id: q.id, total, awake, by: o.id, close: Math.hypot(f.x - e.x, f.y - e.y) < 7 }).toEqual({ id: q.id, total, awake, by: o.id, close: false });
        }
        for (const f of m.elements.filter((x) => x.kind === 'fruit' || x.kind === 'blossom')) {
          const r = f.kind === 'fruit' ? f.size : 9 * f.size;
          expect({ id: q.id, total, over: f.id, hit: Math.hypot(f.x - e.x, f.y - e.y) < r }).toEqual({ id: q.id, total, over: f.id, hit: false });
        }
      }
    }
  });

  it('flowers stand in reading order, from the trunk outwards, each on a stalk that leaves its own branch', () => {
    for (const total of [14, 150, 400]) {
      const it_ = input(total, ['maghrib', 'isha'], { blossoms: 36 });
      const m = buildLiving(it_);
      for (const o of m.owners.filter((q) => q.id.startsWith('s'))) {
        const mine = m.elements.filter((e) => e.kind === 'blossom' && e.owner === o.id);
        const first = mine.slice(0, 4).map((e) => e.look!.limbU!);
        expect(first).toEqual([...first].sort((a, b) => a - b));
        for (const e of mine) {
          const [hx, hy] = e.look!.hang!;
          // On the painted limb itself: near one of its points (they are up to 8 apart).
          expect(Math.min(...o.limb.map(([x, y]) => Math.hypot(x - hx, y - hy)))).toBeLessThan(6);
        }
      }
    }
  });
  it('a new flower never moves an old one', () => {
    const at_ = (n: number) => buildLiving(input(400, [...PRAYERS], { blossoms: n })).elements.filter((e) => e.kind === 'blossom');
    const now = new Map(at_(20).map((e) => [e.id, e.look!.limbU]));
    for (const e of at_(12)) expect(now.get(e.id)).toBe(e.look!.limbU);
  });
  it('fruit hangs under the wood it grew from, and no two fruits touch (30 on a small tree without stories may lean on each other)', () => {
    for (const total of [150, 400, 1000]) {
      const all = buildLiving(input(total, [...PRAYERS], { prizes: 30 })).elements.filter((e) => e.kind === 'fruit');
      expect(all).toHaveLength(30);
      all.forEach((e, i) => {
        expect(e.y - e.size).toBeGreaterThan(e.look!.hang![1]);
        for (const o of all.slice(0, i)) expect({ total, a: e.id, b: o.id, touch: Math.hypot(o.x - e.x, o.y - e.y) < (o.size + e.size) * (total < 400 ? 0.5 : 1) }).toEqual({ total, a: e.id, b: o.id, touch: false });
      });
    }
  });

  it('new flowers, fruit, dew and lanterns are never behind a prayer name', () => {
    for (const total of [7, 40, 150, 400]) {
      const m = buildLiving(input(total, ['maghrib', 'isha'], RICH));
      for (const e of m.elements) {
        if (!['blossom', 'fruit', 'dew', 'lantern', 'firefly'].includes(e.kind)) continue;
        expect({ id: e.id, total, hidden: behindName(e.look!.x, e.look!.y, displayScale(m.scale), -8) }).toEqual({ id: e.id, total, hidden: false });
      }
    }
  });
});

describe('the living tree: it only grows', () => {
  it('height, girth, roots, lit juz, rootlets and hairs never go down', () => {
    let last = buildLiving(input(0, ['maghrib', 'isha']));
    for (let i = 1; i <= 40; i++) {
      const now = buildLiving(input(i * 12, ['maghrib', 'isha'], { blossoms: i, petals: i, juz: Math.min(30, i) }));
      expect(now.sy).toBeGreaterThanOrEqual(last.sy);
      expect(now.girth).toBeGreaterThanOrEqual(last.girth);
      expect(now.roots.share).toBeGreaterThanOrEqual(last.roots.share);
      expect(now.roots.juz.filter((j) => j.lit).length).toBeGreaterThanOrEqual(last.roots.juz.filter((j) => j.lit).length);
      expect(now.roots.story.length).toBeGreaterThan(last.roots.story.length);
      expect(now.roots.hairs.length).toBeGreaterThan(last.roots.hairs.length);
      // An old rootlet or tuft never moves.
      last.roots.story.forEach((s, k) => expect(now.roots.story[k]).toEqual(s));
      last.roots.hairs.forEach((s, k) => expect(now.roots.hairs[k]).toEqual(s));
      last = now;
    }
  });

  it('is deterministic', () => {
    expect(buildLiving(input(90, ['maghrib', 'isha'], RICH))).toEqual(buildLiving(input(90, ['maghrib', 'isha'], RICH)));
  });

  it('a leaf keeps its place forever once it has grown', () => {
    // Past 40 deeds the trunk has its full height, so nothing may move at all.
    const awake: Prayer[] = ['maghrib', 'isha'];
    // Where a thing is on its branch: a branch may still swing as one (Isha, clear of its name), leaves and all.
    const on = (m: ReturnType<typeof buildLiving>, owner: string, x: number, y: number) => {
      const o = m.owners.find((q) => q.id === owner)!;
      const turn = habit(m.m, m.scale).of(o.id).turn;
      const [dx, dy] = [x - o.pivot[0], y - o.pivot[1]];
      return [dx * Math.cos(turn) + dy * Math.sin(turn), dy * Math.cos(turn) - dx * Math.sin(turn)];
    };
    const places = (m: ReturnType<typeof buildLiving>) => new Map(m.elements.filter((e) => e.look && (e.kind === 'leaf' || e.kind === 'golden' || e.kind === 'leaflet')).map((e) => [e.id, on(m, e.owner!, e.look!.x, e.look!.y)]));
    const loose = (m: ReturnType<typeof buildLiving>) => new Map(m.flutter.map((l) => [l.key, on(m, l.owner!, l.x, l.y)]));
    const painted = (m: ReturnType<typeof buildLiving>) => m.owners.flatMap((o) => [...o.back, ...o.wood, ...o.front].flatMap((s) => [...s.d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map((q) => on(m, o.id, Number(q[1]), Number(q[2])))));
    // Under half a pixel is rounding, not a leaf moving.
    const same = (a: number[], b: number[] | undefined) => !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
    let last = buildLiving(input(40, awake, RICH));
    for (const total of [41, 60, 150, 400, 401, 460]) {
      const now = buildLiving(input(total, awake, RICH));
      const next = places(now);
      expect([...places(last)].filter(([id, at]) => !same(at, next.get(id))).map(([id]) => id)).toEqual([]);
      const fluttering = loose(now);
      const spots = painted(now);
      // A leaf that no longer flutters is painted on its branch, where it was.
      expect([...loose(last)].filter(([key, at]) => !(fluttering.has(key) ? same(at, fluttering.get(key)) : spots.some((q) => same(at, q)))).map(([key]) => key)).toEqual([]);
      last = now;
    }
  });

  it("today's leaf grows where it will stay", () => {
    const awake: Prayer[] = ['isha'];
    const records = (days: number): DayRecord[] => Array.from({ length: days }, (_, i) => ({ date: date(i), prayer: 'isha', status: 'prayed' }));
    const tree = (dayKey: string) => buildLiving(buildHistory({
      records: records(60), awake, sunnahDone: new Set<string>(), blossoms: [], fruits: [], petals: [], day: undefined, dayKey, now: 0, current: null, paused: false,
    }));
    const id = `leaf:${date(59)}:isha`;
    const at = (m: ReturnType<typeof buildLiving>) => m.elements.filter((e) => e.id === id).map((e) => [e.look!.x, e.look!.y, e.look!.ang]);
    expect(at(tree(date(59)))).toHaveLength(1);
    const [now, later] = [at(tree(date(59)))[0], at(tree('2028-06-01'))[0]];
    later.forEach((v, i) => expect(v).toBeCloseTo(now[i], 1));
  });

  it('a tree that is still small only lifts Isha out from behind its name', () => {
    expect(habit(1, 1).of('isha').p(112, 292)).toEqual([112, 292]);
  });
});

describe('the roots hold what was read', () => {
  it('30 pieces: juz 1–15 on the right, 16–30 on the left; a second khatma lights nothing twice', () => {
    const m = buildLiving(input(200, ['maghrib', 'isha'], { juz: 16 }));
    expect(m.roots.juz).toHaveLength(30);
    expect(m.roots.juz.filter((j) => j.lit).map((j) => j.n)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(m.roots.juz[0].pts[0][0]).toBeGreaterThan(195);
    expect(m.roots.juz[15].pts[0][0]).toBeLessThan(195);
    const again = readingOf({ fruits: ['juz_3', 'juz_3_k2', 'khatma_1'].map((id) => ({ id, attachedTo: null, large: false })), petals: [], blossoms: [] });
    expect([...again.juz]).toEqual([3]);
    expect(again.khatmas).toBe(1);
  });
  it('the share stays within 0–1', () => {
    expect(rootShare(0, 0, 0, 0)).toBe(ROOT_SHARE.START);
    expect(rootShare(1, 30, 400, 100)).toBe(1);
  });
});

describe('a missed prayer stays wilted until its qada is made', () => {
  const at = (made: boolean) => buildLiving(input(30, ['maghrib', 'isha'], { missed: 25, made }));
  const wilted = (m: ReturnType<typeof at>) => m.owners.flatMap((o) => o.top).filter((s) => s.fill === 'rgb(192,154,85)');
  it('every one shows, however many, and turns green with a gold vein when made up', () => {
    const waiting = at(false);
    expect(waiting.elements.filter((e) => e.kind === 'dried')).toHaveLength(25);
    expect(wilted(waiting).reduce((n, s) => n + s.d.split('Z').length - 1, 0)).toBe(25);
    const done = at(true);
    expect(done.elements.filter((e) => e.kind === 'dried')).toHaveLength(0);
    expect(done.elements.filter((e) => e.kind === 'golden')).toHaveLength(25);
    expect(wilted(done)).toHaveLength(0);
  });
});

describe('what plays', () => {
  const before = input(30, ['maghrib', 'isha']);
  const seen = new Set(buildLiving(before).elements.map(seenKey));
  it('at most three deeds in a row, and azkar always, even with many other new things', () => {
    const m = buildLiving(input(33, ['maghrib', 'isha'], RICH));
    const p = planActs(m.elements, seen);
    expect(p.queue).toHaveLength(ACT.MAX);
    expect(p.azkar.map((a) => a.kind)).toEqual(['dew', 'firefly']);
    expect(p.azkar[0].startMs).toBe(0);
    expect(p.queue.map((q) => q.kind)).toEqual(['fruit', 'fruit', 'fruit']);
    expect(p.more).toBeGreaterThan(0);
    expect(actsEnd(p.queue)).toBe(3 * ACT.MS + 2 * ACT.GAP);
    expect(p.fresh.length).toBeGreaterThan(p.queue.length);
  });
  it('azkar show even on the first day, on a bare sapling', () => {
    const m = buildLiving(input(0, ['maghrib', 'isha'], { azkar: ['2028-06-01|morning', '2028-06-01|evening'] }));
    expect(planActs(m.elements, new Set()).azkar).toHaveLength(2);
  });
  it('every kind has its own motion, and the thing itself is fully there at the end', () => {
    const m = buildLiving(input(60, ['maghrib', 'isha'], { ...RICH, khatma: true }));
    const kinds = new Map(m.elements.filter((e) => e.kind !== 'dried').map((e) => [e.kind, e]));
    const looks = new Set<string>();
    for (const [kind, el] of kinds) {
      const prep = prepareAct(m, el, displayScale(m.scale));
      for (let p = 0; p <= 1; p += 0.05) {
        for (const mark of actFrame(prep, p)) for (const v of Object.values(mark)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      }
      looks.add([0.1, 0.3, 0.6].map((p) => actFrame(prep, p).filter((x) => x.k !== 'focus').map((x) => x.k + ('c' in x ? x.c : '')).join()).join('|'));
      if (kind === 'dew' || kind === 'firefly') {
        // It ends exactly as the resting picture paints it.
        const q = m.guests.find((x) => x.id === el.id)!;
        const last = actFrame(prep, 1);
        expect(last.filter((x) => x.k === 'guest' && x.a > 0)).toEqual([expect.objectContaining({ leaf: q.leaf, u: q.u, dx: 0, dy: 0, s: 1, a: 1 })]);
        const pose = last.filter((x) => x.k === 'leaf').pop() as { dip: number; swell: number };
        expect(pose.dip).toBeCloseTo(REST[kind].dip, 5);
        expect(pose.swell).toBeCloseTo(REST[kind].swell, 5);
      } else if (kind !== 'readDay' && kind !== 'juz') {
        const end = actFrame(prep, 1).filter((x) => x.k === 'art').pop();
        expect(end).toMatchObject({ s: 1, a: 1 });
        expect(Math.abs((end as { turn: number }).turn)).toBeLessThan(1e-9);
        expect((end as { x: number }).x).toBeCloseTo(el.look!.x, 1);
        expect((end as { y: number }).y).toBeCloseTo(el.look!.y, 1);
      }
    }
    expect(looks.size).toBe(kinds.size);
  });
  it('a juz grows no fruit and its light never leaves the roots; the khatma is the fruit', () => {
    const at_ = (x: Extra) => buildLiving(input(60, ['maghrib', 'isha'], x));
    const read = at_({ juz: 30 });
    expect(read.elements.filter((e) => e.kind === 'fruit')).toHaveLength(0);
    expect(read.elements.filter((e) => e.kind === 'juz')).toHaveLength(30);
    // The crown is the same with and without them.
    expect(read.owners).toEqual(at_({}).owners);
    for (const e of read.elements.filter((q) => q.kind === 'juz')) {
      const prep = prepareAct(read, e, displayScale(read.scale));
      expect(prep.wood).toEqual([]);
      for (let p = 0; p <= 1; p += 0.05) for (const m of actFrame(prep, p)) for (const y of m.k === 'dot' ? [m.y] : m.k === 'line' ? m.pts.map((q) => q[1]) : []) expect(y).toBeGreaterThan(485);
    }
    const done = at_({ juz: 30, khatma: true });
    // Its place was kept free: it moves nothing, and is by far the largest fruit.
    const crowded = (khatma: boolean) => buildLiving(input(400, [...PRAYERS], { prizes: 12, blossoms: 12, khatma })).elements.filter((e) => e.kind === 'fruit');
    const [without, with_] = [crowded(false), crowded(true)];
    expect(with_.filter((e) => !e.id.includes('khatma'))).toEqual(without);
    expect(with_.find((e) => e.id.includes('khatma'))!.size).toBeGreaterThan(1.3 * without[0].size);
    expect(done.elements.filter((e) => e.kind === 'fruit').map((e) => e.id)).toEqual(['fruit:khatma_1']);
    // It lights the thirty itself: its last juz does not play as well.
    const seen29 = new Set(at_({ juz: 29 }).elements.map(seenKey));
    expect(planActs(done.elements, seen29).queue.map((q) => q.el.id)).toEqual(['fruit:khatma_1']);
  });
  it('azkar never send light up the trunk', () => {
    const m = buildLiving(input(60, ['maghrib', 'isha'], RICH));
    for (const e of m.elements.filter((x) => x.kind === 'dew' || x.kind === 'firefly')) expect(prepareAct(m, e, 0.8).way).toEqual([]);
  });
  it('hidden things leave the picture and nothing else changes place', () => {
    const it_ = input(60, ['maghrib', 'isha'], RICH);
    const full = buildLiving(it_);
    const hide = new Set(full.elements.filter((e) => e.kind === 'blossom' || e.kind === 'dew').map((e) => e.id));
    const part = buildLiving(it_, hide);
    expect(part.elements).toEqual(full.elements);
    expect(part.flutter).toEqual(full.flutter);
    const n = (m: typeof full) => m.owners.reduce((s, o) => s + o.top.length, 0);
    expect(n(part)).toBeLessThan(n(full));
  });
});

describe('the motion', () => {
  it('leans within its limits', () => {
    for (let t = 0; t < 60; t += 0.37) {
      expect(Math.abs(windAngle(t, 260, 1.1))).toBeLessThanOrEqual(1.1);
      expect(Math.abs(flutter(t, 0.4))).toBeLessThanOrEqual(5);
      expect(Math.abs(treeShear(t))).toBeLessThanOrEqual(0.25);
      expect(breathe(t)).toBeGreaterThanOrEqual(0.6);
      expect(sapPoint(t, 3).p).toBeLessThan(1);
    }
  });
  it('eases and springs end exactly', () => {
    expect([seg(0, 0, 1), seg(1, 0, 1), spring(0), spring(1)]).toEqual([0, 1, 0, 1]);
  });
  it('slices a way by length', () => {
    const way: [number, number][] = [[0, 0], [10, 0], [10, 10]];
    expect(slice(way, 0.25, 0.75)).toEqual([[5, 0], [10, 0], [10, 5]]);
    expect(along(way, 0.75)).toEqual([10, 5]);
    expect(slice(way, 0.5, 0.5)).toEqual([]);
  });
});

describe('what is said while a deed plays', () => {
  const q = (id: string, kind: string, i: number) => ({ el: { id, kind, x: 0, y: 0, size: 1 } as LivingElement, kind: kind as ActKind, startMs: i * (ACT.MS + ACT.GAP) });
  const mid = ACT.MS / 2;

  it('names the deed: the prayer, the sunnah, the juz, the khatma', () => {
    const say = (id: string, kind: string) => captionAt({ queue: [q(id, kind, 0)], azkar: [], more: 0 }, mid);
    expect(say('leaf:2026-01-02:isha', 'leaf')).toMatchObject({ key: 'leaf', prayer: 'isha', a: 1 });
    expect(say('leaflet:2026-01-02:sunnah_maghrib', 'leaflet')).toMatchObject({ key: 'leaflet', sunnah: 'sunnah_maghrib' });
    expect(say('fruit:juz_7_k2', 'juz')).toMatchObject({ key: 'juz', juz: 7 });
    expect(say('fruit:khatma_1', 'fruit')).toMatchObject({ key: 'khatma' });
  });

  it('counts the rest on the last deed, and lets the azkar speak after them', () => {
    const plan = { queue: [q('leaf:d:isha', 'leaf', 0), q('petal:d', 'readDay', 1)], azkar: [q('dew:d', 'dew', 0)], more: 2 };
    expect(captionAt(plan, mid)).toMatchObject({ key: 'leaf', more: 0 });
    expect(captionAt(plan, plan.queue[1].startMs + mid)).toMatchObject({ key: 'readDay', more: 2 });
    const after = actsEnd(plan.queue) + ACT.AZKAR_CAPTION / 2;
    expect(captionAt(plan, after)).toMatchObject({ key: 'dew' });
    expect(playEnd(plan)).toBe(actsEnd(plan.queue) + ACT.AZKAR_CAPTION);
    expect(captionAt(plan, playEnd(plan))).toBeNull();
  });

  it('every caption has its words in both languages', () => {
    const keys = ['leaf', 'golden', 'leaflet', 'sunBlossom', 'starLeaf', 'lantern', 'blossom', 'readDay', 'juz', 'khatma', 'fruit', 'dew', 'firefly'];
    for (const lang of [ar, en]) expect(Object.keys(lang.tree.act).sort()).toEqual([...keys].sort());
  });
});
