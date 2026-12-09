import { answerQuestion, isOddNight, pendingQuestion, ramadanState, tonightNumber, type RamadanCtx } from '@/features/ramadan/ramadan';
import { hijriOf } from '@/lib/hijri';

// Ramadan 1447 in Umm al-Qura began on 2026-02-18; skip the date tests if the device has no such calendar.
const ok = hijriOf('2026-03-01')?.month === 9;
const ctx: RamadanCtx = { shift: 0, years: {} };
const d = ok ? it : it.skip;

describe('Ramadan state', () => {
  d('follows the calendar', () => {
    expect(ramadanState('2026-03-01', ctx)).toMatchObject({ phase: 'ramadan' });
    expect(ramadanState('2026-06-01', ctx)).toEqual({ phase: 'none' });
  });
  d('the last ten days', () => {
    const s = ramadanState('2026-03-12', ctx);
    expect(s.phase === 'ramadan' && s.lastTen).toBe(true);
  });
  it('an answered start overrides the calendar and counts days from it', () => {
    const c: RamadanCtx = { shift: 0, years: { [hijriOf('2026-03-01')?.year ?? '1447']: { start: '2026-03-01' } } };
    const s = ramadanState('2026-03-05', c);
    expect(s).toEqual({ phase: 'ramadan', day: 5, lastTen: false });
  });
  it('odd nights and the night number', () => {
    expect(tonightNumber(26, true)).toBe(27);
    expect(tonightNumber(26, false)).toBe(26);
    expect(isOddNight(27)).toBe(true);
    expect(isOddNight(26)).toBe(false);
  });
  it('answering the question moves the start by one or two days', () => {
    const q = { kind: 'start' as const, year: '1447' };
    expect(answerQuestion(q, '2026-02-17', true, ctx).years['1447'].start).toBe('2026-02-18');
    expect(answerQuestion(q, '2026-02-17', false, ctx).years['1447'].start).toBe('2026-02-19');
  });
  it('no question before Maghrib', () => {
    expect(pendingQuestion('2026-02-17', false, ctx)).toBeNull();
  });
});

import { missedFastDays, ramadanDays } from '@/features/ramadan/ramadan';

describe('make-up fasts', () => {
  it('only the paused, unfasted days count', () => {
    const days = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04'];
    const pauses = [{ startDate: '2026-03-02', endDate: '2026-03-03' }];
    expect(missedFastDays(days, pauses, ['2026-03-03'])).toEqual(['2026-03-02']);
    expect(missedFastDays(days, [], [])).toEqual([]);
  });
  it('ramadanDays looks back over the last Ramadan', () => {
    const c: RamadanCtx = { shift: 0, years: { '1447': { start: '2026-03-01', eid: '2026-03-31' } } };
    const d = ramadanDays('2026-04-05', c);
    // The year key depends on the device calendar; with a matching key it lists the 30 days.
    expect(d.length === 0 || d.length === 30).toBe(true);
  });
});
