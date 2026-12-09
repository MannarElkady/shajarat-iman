jest.mock('@/db/settingsRepo', () => ({ getSetting: jest.fn((_k: string, f: unknown) => f), setSetting: jest.fn() }));

import type { DayTimes } from '@/features/prayer/types';
import { initI18n } from '@/i18n';
import { liveNextEntries } from '@/notifications/liveNext';

const at = (date: string, hm: string) => new Date(`${date}T${hm}:00`).getTime();
const day = (date: string) =>
  ({ date, fajr: at(date, '05:00'), sunrise: at(date, '06:30'), dhuhr: at(date, '12:00'), asr: at(date, '15:00'), maghrib: at(date, '17:00'), isha: at(date, '18:30') }) as DayTimes;
// 2026-12-11 is a Friday.
const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'].map(day);
const now = at('2026-12-10', '13:00');

describe('the next prayer on the always-on display', () => {
  beforeAll(() => initI18n('ar'));
  it('is off until switched on', () => {
    expect(liveNextEntries(now, days, false, 'ar', 'arab')).toEqual([]);
  });
  it('hands over from one prayer to the next without a gap, sunrise skipped', () => {
    const out = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(out[0]).toMatchObject({ kind: 'live', prayer: 'asr', atMs: at('2026-12-10', '12:00'), windowEndMs: at('2026-12-10', '15:00') });
    for (let i = 1; i < out.length; i++) expect(out[i].atMs).toBe(out[i - 1].windowEndMs);
    const fajr = out.find((e) => e.date === '2026-12-11' && e.prayer === 'fajr');
    expect(fajr?.atMs).toBe(at('2026-12-10', '18:30'));
    expect(out.find((e) => e.date === '2026-12-11' && e.prayer === 'dhuhr')?.atMs).toBe(at('2026-12-11', '05:00'));
  });
  it('covers the next 3 days only, each with its own id', () => {
    const out = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(out.every((e) => e.windowEndMs > now && e.windowEndMs <= now + 3 * 86_400_000)).toBe(true);
    expect(new Set(out.map((e) => e.id)).size).toBe(out.length);
  });
  it('names the prayer and its time, and Jumuah on Friday', () => {
    const out = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(out[0].s.title).toContain('العصر');
    expect(out.find((e) => e.date === '2026-12-11' && e.prayer === 'dhuhr')?.s.title).toContain('الجمعة');
  });
  it('starts now when nothing comes before the first prayer', () => {
    const early = at('2026-12-10', '04:00');
    const [first] = liveNextEntries(early, days, true, 'ar', 'arab');
    expect(first).toMatchObject({ prayer: 'fajr', atMs: early });
  });
});
