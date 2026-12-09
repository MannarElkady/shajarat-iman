jest.mock('@/db/settingsRepo', () => ({ getSetting: jest.fn((_k: string, f: unknown) => f), setSetting: jest.fn() }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-sqlite', () => ({}));

import { DEFAULT_MUTE, END_BEFORE_MS, muteEntries, START_AFTER_MS } from '@/features/mute/plan';
import { windowEnd } from '@/features/prayer/times';
import type { DayTimes } from '@/features/prayer/types';

const H = 3_600_000;
const day = (date: string, base: number): DayTimes => ({
  date,
  fajr: base + 5 * H,
  sunrise: base + 6.5 * H,
  dhuhr: base + 12 * H,
  asr: base + 15.5 * H,
  maghrib: base + 18 * H,
  isha: base + 19.5 * H,
  midnight: base + 24 * H,
  hijri: { year: 1448, month: 6, day: 28 },
});
const d0 = Date.UTC(2026, 11, 8);
const days = [day('2026-12-08', d0), day('2026-12-09', d0 + 24 * H)];
const on = { ...DEFAULT_MUTE, on: true };

describe('prayer silence plan', () => {
  it('plans nothing when off, or with no prayers', () => {
    expect(muteEntries(d0, days, DEFAULT_MUTE)).toEqual([]);
    expect(muteEntries(d0, days, { ...on, prayers: [] })).toEqual([]);
  });
  it('starts after the adhan time and ends before the prayer window does — the adhan is never inside it', () => {
    const list = muteEntries(d0, days, on);
    expect(list.length).toBe(10);
    for (const e of list) {
      const dayOf = days.find((d) => d.date === e.date)!;
      const adhan = dayOf[e.prayer as 'fajr'];
      expect(e.atMs).toBe(adhan + START_AFTER_MS);
      expect(e.atMs).toBeGreaterThan(adhan);
      expect(e.windowEndMs).toBe(windowEnd(dayOf, e.prayer as 'fajr') - END_BEFORE_MS);
      expect(e.kind).toBe('mute');
      expect(e.s).toEqual({ minutes: '20', mode: 'vibrate' });
    }
  });
  it('skips the past, honours the chosen prayers and the minutes', () => {
    const list = muteEntries(d0 + 13 * H, days, { ...on, minutes: 45, mode: 'silent', prayers: ['asr', 'isha'] });
    expect(list.map((e) => e.id)).toEqual(['mute|2026-12-08|asr', 'mute|2026-12-08|isha', 'mute|2026-12-09|asr', 'mute|2026-12-09|isha']);
    expect(list[0].s).toEqual({ minutes: '45', mode: 'silent' });
  });
  it('plans three days at most', () => {
    const many = [0, 1, 2, 3, 4].map((i) => day(`2026-12-${String(8 + i).padStart(2, '0')}`, d0 + i * 24 * H));
    expect(muteEntries(d0, many, on).length).toBeLessThanOrEqual(16);
  });
});
