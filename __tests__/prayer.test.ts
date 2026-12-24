import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';
import karachi01 from './fixtures/aladhan/karachi-2026-01.json';
import london03 from './fixtures/aladhan/london-2026-03.json';

import { calendarUrl, parseCalendar } from '@/features/prayer/aladhan';
import { methodForCountry } from '@/features/prayer/methods';
import { findDay, prayerState, windowEnd } from '@/features/prayer/times';
import { ZERO_TUNE } from '@/features/prayer/types';
import { buildAdhanSchedule } from '@/notifications/schedule';

const cairo = [...parseCalendar(cairo11 as never), ...parseCalendar(cairo12 as never)];

describe('AlAdhan calendar', () => {
  it('parses every day with times in order and the Umm al-Qura Hijri date', () => {
    const nov = parseCalendar(cairo11 as never);
    expect(nov).toHaveLength(30);
    for (const d of nov) {
      expect(d.fajr).toBeLessThan(d.sunrise);
      expect(d.sunrise).toBeLessThan(d.dhuhr);
      expect(d.dhuhr).toBeLessThan(d.asr);
      expect(d.asr).toBeLessThan(d.maghrib);
      expect(d.maghrib).toBeLessThan(d.isha);
      expect(d.isha).toBeLessThan(d.midnight);
    }
    expect(findDay(nov, '2026-11-28')?.hijri).toEqual({ day: 18, month: 6, year: 1448 });
  });

  it('keeps the local offset across a DST switch (London, 29 March)', () => {
    const raw = (london03 as { data: { timings: { Dhuhr: string } }[] }).data;
    // The offset changes from GMT to BST on the 29th…
    expect(raw[27].timings.Dhuhr).toContain('+00:00');
    expect(raw[28].timings.Dhuhr).toContain('+01:00');
    // …but solar noon stays ~24 real hours apart, so parsing kept the instants right.
    const days = parseCalendar(london03 as never);
    const gapHours = (findDay(days, '2026-03-29')!.dhuhr - findDay(days, '2026-03-28')!.dhuhr) / 3_600_000;
    expect(gapHours).toBeGreaterThan(23.9);
    expect(gapHours).toBeLessThan(24.1);
  });

  it('builds the URL with the method, school and tune in AlAdhan order', () => {
    const url = calendarUrl(
      { lat: 30.0444, lng: 31.2357, method: 5, school: 1, tune: { ...ZERO_TUNE, fajr: 2, isha: -3 } },
      2026,
      11,
    );
    expect(url).toContain('/calendar/2026/11?');
    expect(url).toContain('method=5');
    expect(url).toContain('school=1');
    expect(url).not.toContain('tune='); // the adjustments are added on the phone
    expect(url).toContain('calendarMethod=UAQ');
  });

  it('Hanafi Asr in Karachi in mid-January is after 4 pm local time', () => {
    const d = findDay(parseCalendar(karachi01 as never), '2026-01-15')!;
    expect(d.asr).toBeGreaterThan(Date.parse('2026-01-15T16:00:00+05:00'));
  });
});

describe('prayer state', () => {
  const day = findDay(cairo, '2026-11-28')!;

  it('during Maghrib: Maghrib is open, Isha is next', () => {
    const s = prayerState(day.maghrib + 60_000, cairo);
    expect(s.current).toBe('maghrib');
    expect(s.next?.prayer).toBe('isha');
    expect(s.prev?.prayer).toBe('maghrib');
    expect(s.progress).toBeGreaterThan(0);
  });

  it('between sunrise and Dhuhr no window is open', () => {
    const s = prayerState(day.sunrise + 60_000, cairo);
    expect(s.current).toBeNull();
    expect(s.next?.prayer).toBe('dhuhr');
  });

  it('after Islamic midnight the next prayer is the next day Fajr', () => {
    const s = prayerState(day.midnight + 60_000, cairo);
    expect(s.current).toBeNull();
    expect(s.prev).toMatchObject({ prayer: 'isha', date: '2026-11-28' });
    expect(s.next).toMatchObject({ prayer: 'fajr', date: '2026-11-29' });
  });

  it('crosses the month end', () => {
    const last = findDay(cairo, '2026-11-30')!;
    const s = prayerState(last.isha + 60_000, cairo);
    expect(s.next).toMatchObject({ prayer: 'fajr', date: '2026-12-01' });
  });

  it('Isha window ends at Islamic midnight; Fajr at sunrise', () => {
    expect(windowEnd(day, 'isha')).toBe(day.midnight);
    expect(windowEnd(day, 'fajr')).toBe(day.sunrise);
  });
});

describe('method by country', () => {
  it.each([
    ['EG', 5, 0],
    ['SA', 4, 0],
    ['AE', 16, 0],
    ['PK', 1, 1],
    ['TR', 13, 0],
    ['GB', 15, 0],
    ['US', 2, 0],
    ['BR', 3, 0],
  ])('%s → method %i, school %i', (cc, method, school) => {
    expect(methodForCountry(cc)).toEqual({ method, school });
  });
});

describe('adhan schedule', () => {
  it('schedules at most 15, all in the future, in time order', () => {
    const now = findDay(cairo, '2026-11-28')!.asr + 60_000;
    const list = buildAdhanSchedule(now, cairo);
    expect(list).toHaveLength(15);
    expect(list[0]).toMatchObject({ prayer: 'maghrib', id: 'adhan-2026-11-28-maghrib' });
    expect(list.every((e) => e.at > now)).toBe(true);
    const times = list.map((e) => e.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
