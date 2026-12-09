import { DEFAULT_WEEKEND } from '@/features/quran/weekend';
import { currentPart, journeyState, nextSession } from '@/features/story/journey';
import { unitsOf } from '@/features/story/units';

const weekday = unitsOf('weekday');

describe('journey', () => {
  it('starts at the first unit', () => {
    const s = journeyState(weekday, new Set());
    expect(s.done).toHaveLength(0);
    expect(s.current).toMatchObject({ part: 1, unit: { id: 'fil' } });
    expect(s.next?.id).toBe('quraysh');
    expect(s.later).toBe(true);
  });

  it('moves on as parts are revealed, one part at a time', () => {
    const done = new Set(['fil:1', 'quraysh:1', 'kawthar:1']);
    expect(journeyState(weekday, done).current?.unit.id).toBe('masad');
    for (const id of ['masad:1', 'kafirun:1', 'nasr:1', 'alaq-first:1', 'duha:1']) done.add(id);
    const s = journeyState(weekday, done);
    expect(s.current).toMatchObject({ part: 2, unit: { id: 'duha' } });
    expect(s.done.map((u) => u.id)).not.toContain('duha');
  });

  it('knows when a track is finished', () => {
    const all = new Set(weekday.flatMap((u) => u.parts.map((_, i) => `${u.id}:${i + 1}`)));
    expect(currentPart(weekday, all)).toBeNull();
    expect(journeyState(weekday, all).next).toBeNull();
  });

  it('names the next session day of a track (2026-11-30 is a Monday)', () => {
    expect(nextSession('weekday', '2026-11-30', DEFAULT_WEEKEND)).toEqual({ kind: 'tomorrow' });
    expect(nextSession('weekend', '2026-11-30', DEFAULT_WEEKEND)).toEqual({ kind: 'weekend' });
    expect(nextSession('weekend', '2026-12-03', DEFAULT_WEEKEND)).toEqual({ kind: 'tomorrow' });
    expect(nextSession('weekday', '2026-12-03', DEFAULT_WEEKEND)).toEqual({ kind: 'weekday', day: 0 });
  });
});
