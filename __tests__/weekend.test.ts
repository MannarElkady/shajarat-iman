import { changeWeekend, DEFAULT_WEEKEND, isWeekendDay, joinDays, toggleDay, weekdayOf } from '@/features/quran/weekend';

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

describe('weekend days (F04, D62)', () => {
  it('defaults to Friday + Saturday', () => {
    expect(weekdayOf('2026-11-27')).toBe(5);
    expect(isWeekendDay('2026-11-27', DEFAULT_WEEKEND)).toBe(true);
    expect(isWeekendDay('2026-11-28', DEFAULT_WEEKEND)).toBe(true);
    expect(isWeekendDay('2026-11-29', DEFAULT_WEEKEND)).toBe(false);
  });

  it('allows any 1–3 days', () => {
    expect(toggleDay([5, 6], 0)).toEqual([5, 6, 0]);
    expect(toggleDay([5, 6, 0], 1)).toBeNull();
    expect(toggleDay([5], 5)).toBeNull();
    expect(toggleDay([5, 6], 6)).toEqual([5]);
  });

  it('applies a change from the next day', () => {
    // Sunday 29 Nov 2026: Sunday + Saturday chosen; today keeps its old (weekday) track.
    const s = changeWeekend(DEFAULT_WEEKEND, [6, 0], new Date(2026, 10, 29, 10, 0));
    expect(isWeekendDay('2026-11-29', s)).toBe(false);
    expect(isWeekendDay('2026-12-05', s)).toBe(true); // Saturday
    expect(isWeekendDay('2026-12-06', s)).toBe(true); // Sunday
    expect(isWeekendDay('2026-12-04', s)).toBe(false); // Friday is no longer a weekend day
    // A second change the same day still keeps today's original track.
    const s2 = changeWeekend(s, [0], new Date(2026, 10, 29, 11, 0));
    expect(s2.prev).toEqual([5, 6]);
  });

  it('joins day names in reading order', () => {
    expect(joinDays([6, 5], (d) => NAMES[d], ', ', ' and ')).toBe('Fri and Sat');
    expect(joinDays([0, 5, 6], (d) => NAMES[d], ', ', ' and ')).toBe('Fri, Sat and Sun');
    expect(joinDays([5], (d) => NAMES[d], ', ', ' and ')).toBe('Fri');
  });
});
