import { DEFAULT_BLOCKS, diffBlocks, plannedBlocks, type BlockSettings, type Written } from '@/features/calendar/blocks';
import type { DayTimes } from '@/features/prayer/types';

const H = 3_600_000;
const t0 = new Date(2026, 11, 4, 0, 0).getTime();
const day = (date: string, base: number): DayTimes =>
  ({ date, fajr: base + 5 * H, sunrise: base + 6 * H, dhuhr: base + 12 * H, asr: base + 15 * H, maghrib: base + 18 * H, isha: base + 19 * H, midnight: base + 23 * H, hijri: { day: 1, month: 1, year: 1448 } }) as DayTimes;
const on: BlockSettings = { ...DEFAULT_BLOCKS, on: true, calendarId: 'cal1' };

describe('calendar blocks', () => {
  it('plans nothing while off or without a calendar', () => {
    expect(plannedBlocks([day('2026-12-04', t0)], DEFAULT_BLOCKS, t0)).toEqual([]);
    expect(plannedBlocks([day('2026-12-04', t0)], { ...on, calendarId: null }, t0)).toEqual([]);
  });
  it('one block per enabled prayer, N minutes from the adhan, none in the past', () => {
    const b = plannedBlocks([day('2026-12-04', t0)], { ...on, prayers: { ...on.prayers, isha: false } }, t0 + 13 * H);
    expect(b.map((x) => x.key)).toEqual(['2026-12-04|asr', '2026-12-04|maghrib']);
    expect(b[0].end - b[0].start).toBe(10 * 60_000);
  });
  it('the diff creates new blocks, keeps unchanged ones, replaces moved ones and removes unwanted ones', () => {
    const wanted = plannedBlocks([day('2026-12-04', t0)], on, t0);
    const first = diffBlocks(wanted, {}, t0);
    expect(first.create).toHaveLength(5);
    const written: Written = Object.fromEntries(wanted.map((b, i) => [b.key, { id: `e${i}`, start: b.start, end: b.end }]));
    expect(diffBlocks(wanted, written, t0)).toEqual({ create: [], remove: [] });
    // moved by 2 minutes, and one prayer switched off
    const moved = wanted.map((b) => (b.key.endsWith('fajr') ? { ...b, start: b.start + 120_000, end: b.end + 120_000 } : b)).filter((b) => !b.key.endsWith('isha'));
    const d = diffBlocks(moved, written, t0);
    expect(d.remove.map((r) => r.key).sort()).toEqual(['2026-12-04|fajr', '2026-12-04|isha']);
    expect(d.create.map((c) => c.key)).toEqual(['2026-12-04|fajr']);
  });
});
