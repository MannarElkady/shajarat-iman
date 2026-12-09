import type { DayRecord } from '@/features/habit/ladder';
import { bakeKey } from '@/features/rewards/key';
import { buildHistory } from '@/features/rewards/history';

const input = (records: DayRecord[]) =>
  buildHistory({
    records,
    awake: ['maghrib', 'isha'],
    sunnahDone: new Set(),
    blossoms: [],
    day: undefined,
    dayKey: '2027-06-01',
    now: 0,
    current: null,
    paused: false,
  });
const leaf = (date: string): DayRecord => ({ date, prayer: 'maghrib', status: 'prayed' });

describe('baked tree picture', () => {
  it('has the same key for the same tree, so it is drawn once', () => {
    expect(bakeKey(input([leaf('2027-01-01')]), false)).toBe(bakeKey(input([leaf('2027-01-01')]), false));
  });
  it('changes when a leaf is added or the direction flips', () => {
    const one = bakeKey(input([leaf('2027-01-01')]), false);
    expect(bakeKey(input([leaf('2027-01-01'), leaf('2027-01-02')]), false)).not.toBe(one);
    expect(bakeKey(input([leaf('2027-01-01')]), true)).not.toBe(one);
  });
});
