import { CELEBRATIONS, pickCelebration } from '@/features/rewards/celebrations';

describe('celebration lines', () => {
  it('every line has Arabic, English and a source, per trigger', () => {
    for (const c of CELEBRATIONS) {
      expect(c.ar.length).toBeGreaterThan(5);
      expect(c.en.length).toBeGreaterThan(5);
      expect(c.source.ar && c.source.en).toBeTruthy();
    }
    expect(CELEBRATIONS.filter((c) => c.trigger === 'story').length).toBeGreaterThanOrEqual(3);
    expect(CELEBRATIONS.filter((c) => c.trigger === 'qada').length).toBeGreaterThanOrEqual(3);
  });

  it('never repeats a line within 7 days, and rotates through the others', () => {
    const first = pickCelebration('qada', {}, '2026-12-10')!;
    const second = pickCelebration('qada', { [first.id]: '2026-12-10' }, '2026-12-11')!;
    expect(second.id).not.toBe(first.id);
    expect(second.trigger).toBe('qada');
    // 6 days later it is still too soon; 7 days later it is allowed again.
    const all = Object.fromEntries(CELEBRATIONS.filter((c) => c.trigger === 'qada').map((c) => [c.id, '2026-12-10']));
    expect(pickCelebration('qada', all, '2026-12-15')).toBeNull();
    expect(pickCelebration('qada', all, '2026-12-17')).not.toBeNull();
  });

  it('picks the line shown longest ago', () => {
    const list = CELEBRATIONS.filter((c) => c.trigger === 'story');
    const shown = Object.fromEntries(list.map((c, i) => [c.id, `2026-11-${10 + i}`]));
    expect(pickCelebration('story', shown, '2026-12-20')!.id).toBe(list[0].id);
  });
});
