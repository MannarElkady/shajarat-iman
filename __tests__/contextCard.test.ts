import { pickContextCard, splitCards } from '@/features/habit/contextCard';

describe('Today context card (08: at most one)', () => {
  it('shows the highest priority only', () => {
    expect(pickContextCard({ qada: true, invite: true, season: true })).toBe('qada');
    expect(pickContextCard({ invite: true, season: true })).toBe('invite');
    expect(pickContextCard({ season: true })).toBe('season');
  });

  it('shows nothing when nothing is due', () => {
    expect(pickContextCard({})).toBeNull();
  });
});

describe('the fasting cards', () => {
  it('asks about today before a waiting prayer, and lets what is owed wait', () => {
    expect(pickContextCard({ fast: true, qada: true })).toBe('fast');
    expect(pickContextCard({ spell: true, qada: true })).toBe('spell');
    expect(pickContextCard({ fastYesterday: true, qada: true })).toBe('qada');
    expect(pickContextCard({ fastQada: true, season: true })).toBe('season');
  });
});

describe('«ما ينتظرك»: every due card, none twice', () => {
  it('puts the first under the tree and keeps the rest in order', () => {
    expect(splitCards({ season: true, qada: true, fastQada: true })).toEqual({ top: 'qada', rest: ['season', 'fastQada'] });
    expect(splitCards({})).toEqual({ top: null, rest: [] });
  });

  it('keeps an opened Eid review waiting, off the place under the tree', () => {
    expect(splitCards({ fastReview: true, season: true }, ['fastReview'])).toEqual({ top: 'season', rest: ['fastReview'] });
    expect(splitCards({ fastReview: true }, ['fastReview'])).toEqual({ top: null, rest: ['fastReview'] });
  });
});
