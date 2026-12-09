import { duhaWindow, isNafl, naflPhase, qiyamWindow } from '@/features/prayer/nafl';
import type { DayTimes } from '@/features/prayer/types';

const h = (hh: number, mm = 0) => new Date(2026, 11, 3, hh, mm).getTime();
const day = {
  date: '2026-12-03',
  fajr: h(5),
  sunrise: h(6, 30),
  dhuhr: h(12),
  asr: h(15),
  maghrib: h(18),
  isha: h(19, 30),
  midnight: h(23),
  hijri: { day: 1, month: 1, year: 1448 },
} as DayTimes;

describe('nafl windows', () => {
  it('Duha runs from sunrise+20 to dhuhr-10', () => {
    const w = duhaWindow(day);
    expect(w.start).toBe(h(6, 50));
    expect(w.end).toBe(h(11, 50));
    expect(w.remindAt).toBe(w.start);
  });
  it('Qiyam reminds at the last third of the night', () => {
    const nextFajr = h(5) + 24 * 3_600_000;
    const w = qiyamWindow(day, nextFajr);
    // night = 18:00 → 05:00 (+1d) = 11 h; last third starts 3h40m before fajr
    expect(w.remindAt).toBe(nextFajr - Math.round((11 * 3_600_000) / 3));
    expect(w.start).toBe(day.isha);
    expect(w.end).toBe(nextFajr);
  });
  it('falls back to fajr+24h when tomorrow is unknown', () => {
    expect(qiyamWindow(day).end).toBe(h(5) + 24 * 3_600_000);
  });
  it('phases', () => {
    const w = duhaWindow(day);
    expect(naflPhase(w, h(6))).toBe('soon');
    expect(naflPhase(w, h(9))).toBe('open');
    expect(naflPhase(w, h(13))).toBe('over');
  });
  it('isNafl', () => {
    expect(isNafl('sunnah_duha')).toBe(true);
    expect(isNafl('sunnah_witr')).toBe(false);
  });
});

import { naflCards } from '@/notifications/nafl';

describe('nafl cards', () => {
  const d2 = { ...day, date: '2026-12-04', fajr: h(5) + 86_400_000, sunrise: h(6, 30) + 86_400_000, dhuhr: h(12) + 86_400_000, maghrib: h(18) + 86_400_000, isha: h(19, 30) + 86_400_000 } as DayTimes;
  it('plans only enabled prayers, in the future, skipping answered ones', () => {
    const now = h(1);
    const cards = naflCards(now, [day, d2], ['sunnah_duha'], new Set());
    expect(cards.map((c) => c.key)).toEqual(['2026-12-03|sunnah_duha', '2026-12-04|sunnah_duha']);
    expect(naflCards(now, [day, d2], ['sunnah_duha'], new Set(['2026-12-03|sunnah_duha'])).length).toBe(1);
    expect(naflCards(now, [day, d2], [], new Set())).toEqual([]);
  });
  it('Qiyam uses tomorrow fajr as the end of the night', () => {
    const [c] = naflCards(h(1), [day, d2], ['sunnah_qiyam'], new Set());
    expect(c.windowEndMs).toBe(d2.fajr);
  });
});
