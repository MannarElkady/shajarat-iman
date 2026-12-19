import { initI18n } from '@/i18n';
import { excusedAskEntries, nextDaily } from '@/notifications/excusedAsk';

const at = (s: string) => new Date(s).getTime();

describe('«هل انتهت أيام العذر؟» card (D172)', () => {
  beforeAll(() => initI18n('ar'));
  it('is only scheduled while the days are on', () => {
    expect(excusedAskEntries(at('2026-12-19T07:00:00'), false, 'ar', '08:00')).toEqual([]);
  });
  it('comes once a day at the chosen time for the next 3 days', () => {
    const out = excusedAskEntries(at('2026-12-19T07:00:00'), true, 'ar', '08:00');
    expect(out.map((e) => e.atMs)).toEqual([at('2026-12-19T08:00:00'), at('2026-12-20T08:00:00'), at('2026-12-21T08:00:00')]);
    expect(out.every((e) => e.kind === 'excused')).toBe(true);
    expect(out[0].key).toBe('excused|2026-12-19');
  });
  it('«نعم، انتهت» opens the end link', () => {
    const [e] = excusedAskEntries(at('2026-12-19T09:00:00'), true, 'ar', '08:00');
    expect(e.date).toBe('2026-12-20');
    expect(e.s.link).toBe('shajaratiman://excused-end');
    expect(e.s.yes).toBe('نعم، انتهت');
  });
  it('nextDaily skips a time that has passed', () => {
    expect(nextDaily(at('2026-12-19T23:59:00'), '00:30', 1)).toEqual([at('2026-12-20T00:30:00')]);
  });
});
