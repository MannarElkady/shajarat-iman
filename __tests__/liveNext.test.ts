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
  it('shows for the 30 minutes before each prayer, sunrise skipped', () => {
    const out = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(out[0]).toMatchObject({ kind: 'live', prayer: 'asr', atMs: at('2026-12-10', '14:30'), windowEndMs: at('2026-12-10', '15:00') });
    for (const e of out) expect(e.windowEndMs - e.atMs).toBe(30 * 60_000);
    const fajr = out.find((e) => e.date === '2026-12-11' && e.prayer === 'fajr');
    expect(fajr?.atMs).toBe(at('2026-12-11', '04:30'));
    expect(out.find((e) => e.date === '2026-12-11' && e.prayer === 'dhuhr')?.atMs).toBe(at('2026-12-11', '11:30'));
  });
  it('covers the next 30 days only, each with its own id', () => {
    const out = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(out.every((e) => e.windowEndMs > now && e.windowEndMs <= now + 30 * 86_400_000)).toBe(true);
    expect(new Set(out.map((e) => e.id)).size).toBe(out.length);
  });
  it('names the prayer and its time, and Jumuah on Friday', () => {
    const out = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(out[0].s.title_ar).toContain('العصر');
    expect(out.find((e) => e.date === '2026-12-11' && e.prayer === 'dhuhr')?.s.title_ar).toContain('الجمعة');
  });
  it('carries both languages, so the phone can use its own', () => {
    const [ar] = liveNextEntries(now, days, true, 'ar', 'arab');
    expect(ar.s).toMatchObject({ title_ar: 'العصر ٣:٠٠', title_en: 'Asr 3:00', left20_ar: 'أقل من ٢٠ دقيقة', left10_ar: 'أقل من ١٠ دقائق', left5_en: 'Less than 5 minutes, get ready to pray' });
    const [en] = liveNextEntries(now, days, true, 'en', 'latn');
    expect(en.s).toMatchObject({ title_ar: 'العصر ٣:٠٠', title_en: 'Asr 3:00' });
  });
  it('is already running when the app plans inside the 30 minutes', () => {
    const late = at('2026-12-10', '04:45');
    const [first] = liveNextEntries(late, days, true, 'ar', 'arab');
    expect(first).toMatchObject({ prayer: 'fajr', atMs: at('2026-12-10', '04:30') });
  });
});
