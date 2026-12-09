import { addDays, localDayKey, prayerDayKey } from '@/lib/dates';

describe('dates', () => {
  it('builds a local day key', () => {
    expect(localDayKey(new Date(2026, 10, 28, 23, 59))).toBe('2026-11-28');
  });

  it('adds days across month and year ends', () => {
    expect(localDayKey(addDays(new Date(2026, 11, 31, 12), 1))).toBe('2027-01-01');
    expect(localDayKey(addDays(new Date(2026, 2, 1, 12), -1))).toBe('2026-02-28');
  });

  it('counts an answer before Fajr toward the previous day (Isha after midnight)', () => {
    const fajr = new Date(2026, 10, 28, 5, 10);
    expect(prayerDayKey(new Date(2026, 10, 28, 0, 40), fajr)).toBe('2026-11-27');
    expect(prayerDayKey(new Date(2026, 10, 28, 5, 10), fajr)).toBe('2026-11-28');
    expect(prayerDayKey(new Date(2026, 10, 28, 21, 0), fajr)).toBe('2026-11-28');
  });
});
