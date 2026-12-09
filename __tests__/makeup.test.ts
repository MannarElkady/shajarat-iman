import { dayName, firstMissed, missedBy, orderMissed, splitRows } from '@/features/habit/makeup';
import type { DayTimes } from '@/features/prayer/types';

const m = (id: number, date: string, prayer: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => ({ id, date, prayer });

describe('make-up list', () => {
  it('orders oldest first, then by prayer', () => {
    const list = [m(1, '2026-11-30', 'asr'), m(2, '2026-11-29', 'isha'), m(3, '2026-11-29', 'fajr')];
    expect(orderMissed(list).map((x) => x.id)).toEqual([3, 2, 1]);
    expect(firstMissed(list)?.id).toBe(3);
    expect(firstMissed([])).toBeNull();
  });

  it('names the day: today, yesterday, or the date', () => {
    expect(dayName('2026-11-30', '2026-11-30')).toEqual({ kind: 'today' });
    expect(dayName('2026-11-29', '2026-11-30')).toEqual({ kind: 'yesterday' });
    expect(dayName('2026-11-20', '2026-11-30')).toEqual({ kind: 'date', date: '2026-11-20' });
    expect(dayName('2026-02-28', '2026-03-01')).toEqual({ kind: 'yesterday' });
  });

  it('shows five rows and folds the rest', () => {
    const rows = Array.from({ length: 12 }, (_, i) => i);
    expect(splitRows(rows)).toEqual({ shown: [0, 1, 2, 3, 4], hidden: 7 });
    expect(splitRows([1, 2])).toEqual({ shown: [1, 2], hidden: 0 });
  });
});


const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m).getTime();
const day: DayTimes = {
  date: '2026-11-30',
  fajr: at(5),
  sunrise: at(6, 30),
  dhuhr: at(12),
  asr: at(15),
  maghrib: at(17),
  isha: at(18, 20),
  midnight: at(23, 30),
  hijri: { day: 1, month: 1, year: 1448 },
};

describe('what will be missed by a card', () => {
  const run = (atMs: number, open = [] as { id: number; date: string; prayer: 'asr' }[], logged = new Set<string>()) =>
    missedBy(atMs, [day], open, logged, '2026-11-01', 0, () => false);

  it('lists prayers whose time ended unanswered, oldest first, plus open make-ups', () => {
    expect(run(at(17, 5), [], new Set(['2026-11-30|fajr']))).toEqual(['2026-11-30|dhuhr', '2026-11-30|asr']);
    expect(run(at(17, 5), [{ id: 1, date: '2026-11-29', prayer: 'asr' }], new Set(['2026-11-30|fajr']))).toEqual(['2026-11-29|asr', '2026-11-30|dhuhr', '2026-11-30|asr']);
  });

  it('skips answered prayers, paused days and prayers before tracking', () => {
    expect(run(at(17, 5), [], new Set(['2026-11-30|fajr', '2026-11-30|dhuhr', '2026-11-30|asr']))).toEqual([]);
    expect(missedBy(at(17, 5), [day], [], new Set(), '2026-11-01', 0, () => true)).toEqual([]);
    expect(missedBy(at(17, 5), [day], [], new Set(), '2026-11-01', at(16), () => false)).toEqual([]);
  });
});
