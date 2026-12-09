import { toRecords } from '@/features/habit/ladder';
import type { DayTimes } from '@/features/prayer/types';
import { DEFAULT_WEEKEND } from '@/features/quran/weekend';
import { decideStory, missingPrayers, offerFor, storyClock, type ProgressRow } from '@/features/story/gate';
import { unitsOf } from '@/features/story/units';
import { quranReminders } from '@/notifications/schedule';

// Local times of 30 November (d = 30) and 1 December 2026 (d = 31), so the test fits any time zone.
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m).getTime();
const times = (d: number, date: string): DayTimes => ({
  date,
  fajr: at(d, 5),
  sunrise: at(d, 6, 30),
  dhuhr: at(d, 12),
  asr: at(d, 15),
  maghrib: at(d, 17),
  isha: at(d, 18, 20),
  midnight: at(d, 23, 30),
  hijri: { day: 1, month: 1, year: 1448 },
});
const days = [times(30, '2026-11-30'), times(31, '2026-12-01')];
const weekday = unitsOf('weekday');
const row = (unitId: string, status: string, availableOn: string): ProgressRow => ({ unitId, part: 1, status, availableOn });
const base = { units: weekday, day: '2026-12-01', afterIsha: true, missing: [] };

describe('story day', () => {
  it('turns at Fajr, not at midnight', () => {
    expect(storyClock(at(30, 18, 19), days)).toEqual({ day: '2026-11-30', afterIsha: false });
    expect(storyClock(at(30, 18, 21), days)).toEqual({ day: '2026-11-30', afterIsha: true });
    expect(storyClock(at(31, 0, 30), days)).toEqual({ day: '2026-11-30', afterIsha: true });
    expect(storyClock(at(31, 5, 30), days)).toEqual({ day: '2026-12-01', afterIsha: false });
  });
});

describe('what is missing', () => {
  const input = {
    records: toRecords([{ date: '2026-11-30', prayer: 'maghrib', status: 'qada_pending' }]),
    awake: ['maghrib', 'isha'] as ('maghrib' | 'isha')[],
    day: '2026-11-30',
    times: days[0],
    now: at(30, 18, 30),
    startMs: 0,
    paused: false,
  };

  it('lists the make-up first, then the card still to answer; nothing while paused', () => {
    expect(missingPrayers(input)).toEqual([
      { prayer: 'maghrib', kind: 'makeUp' },
      { prayer: 'isha', kind: 'answer' },
    ]);
    expect(missingPrayers({ ...input, paused: true })).toEqual([]);
  });

  it('skips prayers that began before tracking and prayers already prayed', () => {
    const records = toRecords([{ date: '2026-11-30', prayer: 'isha', status: 'prayed' }]);
    expect(missingPrayers({ ...input, records, startMs: at(30, 17, 30) })).toEqual([]);
  });
});

describe('unlock (F04)', () => {
  it('even the very first story waits for Isha and the focus prayers (D76)', () => {
    expect(decideStory({ ...base, rows: [], afterIsha: false }).kind).toBe('waiting');
    expect(decideStory({ ...base, rows: [], missing: [{ prayer: 'isha', kind: 'answer' }] }).kind).toBe('gated');
    expect(decideStory({ ...base, rows: [] })).toMatchObject({ kind: 'unlock', part: 1, unit: { id: 'fil' } });
  });

  it('keeps an open part open, and offers one new part per day', () => {
    expect(decideStory({ ...base, rows: [row('fil', 'reading', '2026-11-30')], afterIsha: false }).kind).toBe('open');
    const read = decideStory({ ...base, rows: [row('fil', 'revealed', '2026-12-01')] });
    expect(read).toMatchObject({ kind: 'done', unit: { id: 'quraysh' } });
  });

  it('waits for Isha, then for the target, then unlocks', () => {
    const rows = [row('fil', 'revealed', '2026-11-30')];
    expect(decideStory({ ...base, rows, afterIsha: false }).kind).toBe('waiting');
    expect(decideStory({ ...base, rows, missing: [{ prayer: 'asr', kind: 'makeUp' }] }).kind).toBe('gated');
    expect(decideStory({ ...base, rows })).toMatchObject({ kind: 'unlock', unit: { id: 'quraysh' } });
    expect(offerFor('2026-12-01', rows, DEFAULT_WEEKEND)).toMatchObject({ carried: false, unit: { id: 'quraysh' } });
  });
});

describe('story reminder (F07)', () => {
  it('is Isha + the offset, and not planned once Isha is answered', () => {
    const plan = quranReminders(at(30, 12), days, 20, new Set(['2026-12-01|isha']));
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ id: '2026-11-30|isha|quran', kind: 'quran', atMs: at(30, 18, 40) });
  });
});
