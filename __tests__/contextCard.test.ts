import { pickContextCard } from '@/features/habit/contextCard';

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
