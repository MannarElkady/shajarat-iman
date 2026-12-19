import { GAP_MS, MAX_FRUIT, MAX_STEPS, planReplay, replayEnd, seenKey, type ReplayElement } from '@/features/rewards/replay';

const el = (id: string, kind: string): ReplayElement => ({ id, kind, x: 0, y: 0 });

describe('replay of new growth', () => {
  it('plays only what is new, and nothing when nothing is', () => {
    const all = [el('leaf:2026-01-01:isha', 'leaf'), el('leaf:2026-01-02:isha', 'leaf')];
    expect(planReplay(all, new Set(all.map((e) => e.id))).steps).toEqual([]);
    const some = planReplay(all, new Set(['leaf:2026-01-01:isha']));
    expect(some.steps.map((s) => s.id)).toEqual(['leaf:2026-01-02:isha']);
    expect(some.fresh).toEqual(['leaf:2026-01-02:isha#leaf']);
  });

  it('plays a change of look: a made-up leaf turning golden, a wilting leaf turning green', () => {
    const made = el('leaf:2026-01-01:asr', 'golden');
    // An older version saved the plain id: the golden change still plays, a plain leaf does not.
    expect(planReplay([made], new Set(['leaf:2026-01-01:asr'])).steps.map((s) => s.kind)).toEqual(['golden']);
    expect(planReplay([el('leaf:2026-01-01:asr', 'leaf')], new Set(['leaf:2026-01-01:asr'])).steps).toEqual([]);
    // Seen while wilting, now prayed: it plays as a leaf; once seen as a leaf it does not play again.
    const prayed = el('leaf:2026-01-05:dhuhr', 'leaf');
    expect(planReplay([prayed], new Set(['leaf:2026-01-05:dhuhr#wilting'])).steps.map((s) => s.kind)).toEqual(['leaf']);
    expect(planReplay([prayed], new Set([seenKey(prayed)])).steps).toEqual([]);
  });

  it('puts fruit first, then blossoms, then the newest leaves (design §٤٩)', () => {
    const all = [el('leaf:2026-01-01:isha', 'leaf'), el('leaf:2026-01-03:isha', 'leaf'), el('blossom:fil:1', 'blossom'), el('fruit:story_fil', 'fruit'), el('leaf:2026-01-02:isha', 'golden')];
    expect(planReplay(all, new Set()).steps.map((s) => s.id)).toEqual(['fruit:story_fil', 'blossom:fil:1', 'leaf:2026-01-02:isha']);
    const leaves = [el('leaf:2026-01-01:isha', 'leaf'), el('leaf:2026-01-03:isha', 'leaf'), el('leaf:2026-01-02:isha', 'leaf'), el('leaf:2026-01-04:isha', 'leaf')];
    expect(planReplay(leaves, new Set()).steps.map((s) => s.id)).toEqual(['leaf:2026-01-04:isha', 'leaf:2026-01-03:isha', 'leaf:2026-01-02:isha']);
  });

  it('plays the pieces one after another, never overlapping, each calm (3–3.8 s)', () => {
    const all = [el('fruit:juz_1', 'fruit'), el('blossom:fil:1', 'blossom'), el('leaf:2026-01-01:asr', 'golden')];
    const { steps } = planReplay(all, new Set());
    expect(steps[0].startMs).toBe(0);
    steps.slice(1).forEach((s, i) => expect(s.startMs).toBe(steps[i].startMs + steps[i].durMs + GAP_MS));
    for (const s of steps) {
      expect(s.durMs).toBeGreaterThanOrEqual(3000);
      expect(s.durMs).toBeLessThanOrEqual(3800);
    }
    expect(replayEnd(steps)).toBe(steps[2].startMs + steps[2].durMs);
    expect(replayEnd([])).toBe(0);
  });

  it('carries the painted look to the step', () => {
    const look = { x: 1, y: 2, size: 11, ang: 0.5, node: 7, color: '#8FD3AE' };
    expect(planReplay([{ ...el('leaf:2026-01-01:asr', 'leaf'), look }], new Set()).steps[0].look).toEqual(look);
  });

  it('never animates more than 3 pieces or 2 fruit; the rest just appears', () => {
    const all = [
      ...Array.from({ length: 5 }, (_, i) => el(`fruit:f${i}`, 'fruit')),
      ...Array.from({ length: 30 }, (_, i) => el(`leaf:2026-01-${String(i + 1).padStart(2, '0')}:isha`, 'leaf')),
    ];
    const { steps, fresh } = planReplay(all, new Set());
    expect(steps).toHaveLength(MAX_STEPS);
    expect(steps.filter((s) => s.kind === 'fruit')).toHaveLength(MAX_FRUIT);
    expect(fresh).toHaveLength(35); // the rest still counts as seen: it just appears
  });

  it('ignores elements that have no animation (dried buds, leaflets, wilting)', () => {
    const all = [el('leaf:2026-01-01:asr', 'dried'), el('leaflet:2026-01-01:x', 'leaflet'), el('leaf:2026-01-01:fajr', 'wilting')];
    const { steps, fresh } = planReplay(all, new Set());
    expect(steps).toEqual([]);
    expect(fresh).toHaveLength(3);
  });

  it('plays dew and firefly lights after the rest', () => {
    const all = [el('dew:2026-01-01', 'dew'), el('firefly:2026-01-01', 'firefly'), el('leaf:2026-01-01:asr', 'leaf')];
    expect(planReplay(all, new Set()).steps.map((s) => s.kind)).toEqual(['leaf', 'dew', 'firefly']);
    expect(planReplay([...all, el('blossom:fil:1', 'blossom')], new Set()).steps.map((s) => s.kind)).toEqual(['blossom', 'leaf', 'dew']);
  });
});
