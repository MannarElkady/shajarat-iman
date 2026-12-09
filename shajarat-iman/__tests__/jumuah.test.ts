import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { anchorInstant } from '@/features/habit/anchors';
import { parseCalendar } from '@/features/prayer/aladhan';
import { isFriday, jumuahAt, jumuahEnds, mosqueTimeValid, nameKey, reminderAt } from '@/features/prayer/jumuah';
import { findDay } from '@/features/prayer/times';
import { buildCardPlan, cardKey, jumuahReminders } from '@/notifications/schedule';
import ar from '@/i18n/ar.json';
import en from '@/i18n/en.json';

const days = [...parseCalendar(cairo11 as never), ...parseCalendar(cairo12 as never)];
const friday = findDay(days, '2026-12-04')!;
const thursday = findDay(days, '2026-12-03')!;
const MIN = 60_000;

describe('Friday', () => {
  it('knows Fridays', () => {
    expect(isFriday('2026-12-04')).toBe(true);
    expect(isFriday('2026-12-03')).toBe(false);
  });
});

describe('jumuahAt (D94)', () => {
  it('is the Dhuhr time without a mosque time', () => {
    expect(jumuahAt(friday, null)).toBe(friday.dhuhr);
  });
  it('uses a mosque time inside Dhuhr time', () => {
    expect(mosqueTimeValid(friday, '13:15')).toBe(true);
    expect(jumuahAt(friday, '13:15')).toBe(anchorInstant(friday, 'dhuhr', '13:15'));
  });
  it('ignores a mosque time outside Dhuhr time', () => {
    expect(mosqueTimeValid(friday, '09:00')).toBe(false);
    expect(jumuahAt(friday, '09:00')).toBe(friday.dhuhr);
    expect(mosqueTimeValid(friday, '17:00')).toBe(false);
  });
  it('the reminder is an hour before', () => {
    expect(reminderAt(friday, '13:15')).toBe(anchorInstant(friday, 'dhuhr', '13:15') - 60 * MIN);
  });
});

describe('nameKey (D92: no qada for Jumu\'ah)', () => {
  const ends = jumuahEnds(friday, null);
  it('Friday Dhuhr is Jumu\'ah until it is over unanswered', () => {
    expect(nameKey('dhuhr', '2026-12-04', { now: friday.dhuhr - MIN, endsAt: ends })).toBe('jumuah');
    expect(nameKey('dhuhr', '2026-12-04', { now: ends + MIN, endsAt: ends })).toBe('dhuhr');
  });
  it('answered stays Jumu\'ah; a qada is always Dhuhr', () => {
    expect(nameKey('dhuhr', '2026-12-04', { status: 'prayed', now: ends + MIN, endsAt: ends })).toBe('jumuah');
    expect(nameKey('dhuhr', '2026-12-04', { status: 'qada_pending' })).toBe('dhuhr');
  });
  it('other days and other prayers keep their names', () => {
    expect(nameKey('dhuhr', '2026-12-03')).toBe('dhuhr');
    expect(nameKey('asr', '2026-12-04')).toBe('asr');
  });
});

describe('Friday cards', () => {
  const now = new Date('2026-12-04T06:00:00').getTime();
  const plan = buildCardPlan(now, [thursday, friday], { logged: new Set(), anchorTimes: { dhuhr: '13:30' }, jumuahTime: '13:15' });
  const fri = plan.filter((c) => c.key === cardKey('2026-12-04', 'dhuhr'));
  it('the Jumu\'ah card at the mosque time, then only the follow-up (quiet during the khutbah)', () => {
    expect(fri.map((c) => c.kind)).toEqual(['adhan', 'followup']);
    expect(fri[0].atMs).toBe(anchorInstant(friday, 'dhuhr', '13:15'));
  });
  it('other prayers on Friday are unchanged', () => {
    expect(plan.filter((c) => c.key === cardKey('2026-12-04', 'asr')).map((c) => c.kind)).toContain('reask');
  });
});

describe('Friday reminder (D93)', () => {
  const now = new Date('2026-12-01T09:00:00').getTime();
  it('one an hour before Jumu\'ah on the coming Friday', () => {
    const r = jumuahReminders(now, days, null, new Set());
    expect(r[0]).toEqual({ date: '2026-12-04', atMs: friday.dhuhr - 60 * MIN });
    expect(r.every((x) => isFriday(x.date))).toBe(true);
  });
  it('none once Friday\'s Dhuhr is answered, none in the past', () => {
    expect(jumuahReminders(now, days, null, new Set([cardKey('2026-12-04', 'dhuhr')])).map((x) => x.date)).not.toContain('2026-12-04');
    expect(jumuahReminders(friday.dhuhr, days, null, new Set()).map((x) => x.date)).not.toContain('2026-12-04');
  });
});

describe('texts', () => {
  it('has the Jumu\'ah name in both languages', () => {
    expect(ar.prayers.jumuah).toBe('الجمعة');
    expect(en.prayers.jumuah).toBe("Jumu'ah");
    expect(ar.jumuah.followSub).toContain('الظهر');
  });
});
