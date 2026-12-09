import type { DayTimes } from '@/features/prayer/types';
import { initI18n } from '@/i18n';
import { fridayHourEntries } from '@/notifications/fridayHour';

const day = (date: string) => ({ date, maghrib: new Date(`${date}T17:00:00`).getTime() }) as DayTimes;
// 2026-12-11 and 2026-12-18 are Fridays.
const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-18', '2026-12-25'].map(day);
const now = new Date('2026-12-10T08:00:00').getTime();

describe('the Friday hour reminder', () => {
  beforeAll(() => initI18n('ar'));
  it('is off until switched on', () => {
    expect(fridayHourEntries(now, days, false, 'ar', 'arab')).toEqual([]);
  });
  it('comes an hour before Maghrib on the Fridays of the next 8 days only', () => {
    const out = fridayHourEntries(now, days, true, 'ar', 'arab');
    expect(out.map((e) => e.date)).toEqual(['2026-12-11']);
    expect(out[0].atMs).toBe(new Date('2026-12-11T16:00:00').getTime());
    expect(out[0].windowEndMs).toBe(new Date('2026-12-11T17:00:00').getTime());
  });
  it('carries the hadith verbatim and opens its page', () => {
    const [e] = fridayHourEntries(now, days, true, 'ar', 'arab');
    expect(e.s.notifBody).toContain('فيه ساعة لا يوافقها عبدٌ مسلمٌ');
    expect(e.s.link).toBe('shajaratiman://hadith/h/65753');
  });
});
