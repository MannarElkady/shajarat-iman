jest.mock('expo-notifications', () => ({}));
jest.mock('@/features/hadith/heen', () => ({ getHadith: jest.fn() }));

import { hadithOfDay } from '@/features/hadith/today';
import { ITEMS } from '@/features/hadith/heenIndex';
import { initI18n } from '@/i18n';
import { dailyHadithEntries, dailyHadithPlan } from '@/notifications/dailyHadith';

const at = (s: string) => new Date(s).getTime();
const on = { on: true, time: '10:00' };

describe('«حديث اليوم» (D172)', () => {
  beforeAll(() => initI18n('ar'));
  it('is the same hadith for a date as the library picks (local date, UTC day number)', () => {
    const day = Math.floor(Date.UTC(2026, 11, 19) / 86_400_000);
    expect(hadithOfDay('2026-12-19').id).toBe(ITEMS[day % ITEMS.length].id);
    expect(hadithOfDay('2026-12-19').id).toBe('5396');
  });
  it('plans the next 3 days at the chosen local time, starting today when the time is still ahead', () => {
    const plan = dailyHadithPlan(at('2026-12-19T08:00:00'), on, false);
    expect(plan.map((p) => p.date)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21']);
    expect(plan[0].atMs).toBe(at('2026-12-19T10:00:00'));
    expect(plan[1].id).toBe(hadithOfDay('2026-12-20').id);
  });
  it('starts tomorrow once the time has passed, and follows the setting', () => {
    const plan = dailyHadithPlan(at('2026-12-19T11:00:00'), { on: true, time: '21:30' }, false);
    expect(plan[0].atMs).toBe(at('2026-12-19T21:30:00'));
    expect(dailyHadithPlan(at('2026-12-19T11:00:00'), on, false)[0].date).toBe('2026-12-20');
  });
  it('is none when switched off or during «أيام العذر»', () => {
    expect(dailyHadithPlan(at('2026-12-19T08:00:00'), { on: false, time: '10:00' }, false)).toEqual([]);
    expect(dailyHadithPlan(at('2026-12-19T08:00:00'), on, true)).toEqual([]);
  });
  it('builds silent hadith cards that open the hadith page; a missing record is skipped', () => {
    const plan = dailyHadithPlan(at('2026-12-19T08:00:00'), on, false);
    const rec = { x: 'نص الحديث', k: 'متفق عليه', g: 'صحيح' };
    const out = dailyHadithEntries(plan, { [plan[0].id]: rec }, 'ar');
    const e = out[0];
    expect(e.kind).toBe('hadith');
    expect(e.s.text).toBe('نص الحديث');
    expect(e.s.source).toBe('متفق عليه · صحيح · HadeethEnc.com');
    expect(e.s.link).toBe(`shajaratiman://hadith/h/${plan[0].id}`);
    expect(e.windowEndMs - e.atMs).toBe(3 * 3_600_000);
    expect(out.length).toBe(plan.filter((p) => p.id === plan[0].id).length);
  });
});
