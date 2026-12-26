jest.mock('@/db/settingsRepo', () => {
  const store = new Map<string, unknown>();
  return { getSetting: (k: string, f: unknown) => store.get(k) ?? f, setSetting: (k: string, v: unknown) => void store.set(k, v), store };
});
jest.mock('@/features/habit/pause', () => ({ pausePeriods: () => [] }));
jest.mock('@/features/prayer/log', () => ({ trackingStartMs: () => new Date('2026-03-01T12:00:00').getTime() }));

import { forTheMonth, openSpell, owedFor, ramadanDaysBetween, runs, summarise, type FastLog, type Reason } from '@/features/ramadan/owed';
import { addExtra, answer, endSpell, fasted, loadFastLog, loadSummary, makeUp, payFidya, removeExtra, startSpell } from '@/features/ramadan/owedRepo';
import type { RamadanCtx } from '@/features/ramadan/ramadan';
import { hijriOf } from '@/lib/hijri';

const { store } = jest.requireMock('@/db/settingsRepo') as { store: Map<string, unknown> };

// Ramadan 1447 began on 2026-02-18 in Umm al-Qura; skip if the device has no such calendar.
const d = hijriOf('2026-03-01')?.month === 9 ? it : it.skip;
const ctx: RamadanCtx = { shift: 0, years: { [String(hijriOf('2026-03-01')?.year)]: { start: '2026-03-01', eid: '2026-03-31' } } };
const empty: FastLog = { answers: {}, spells: [], extra: [], madeUp: 0, fidyaPaid: 0 };
const month = () => ramadanDaysBetween('2026-03-01', '2026-04-05', ctx);
const sum = (log: Partial<FastLog>, fasts: string[] = [], pauses: { startDate: string; endDate: string | null }[] = []) => summarise(month(), { ...empty, ...log }, fasts, pauses);

beforeEach(() => store.clear());

describe('what each reason owes', () => {
  it('lasting illness and old age owe fidya, the rest a day', () => {
    for (const r of ['lasting', 'old'] as Reason[]) expect([owedFor(r), forTheMonth(r)]).toEqual(['fidya', true]);
    for (const r of ['ill', 'travel', 'need', 'ate', 'baby', 'excused'] as Reason[]) expect([owedFor(r), forTheMonth(r)]).toEqual(['qada', false]);
  });
});

describe('the count', () => {
  d('never counts a day nobody answered', () => {
    expect(sum({})).toMatchObject({ qada: 0, fidya: 0 });
  });
  d('counts a day once: fasted, then «أيام العذر», then the reason', () => {
    const answers = { '2026-03-02': 'ill', '2026-03-03': 'travel' } as FastLog['answers'];
    const s = sum({ answers }, ['2026-03-03'], [{ startDate: '2026-03-02', endDate: '2026-03-02' }]);
    expect(s.qada).toBe(1);
    expect(s.years[0].days[1].status).toBe('excused');
    // Correcting the excused days brings the reason back.
    expect(sum({ answers }).years[0].days[1].status).toBe('ill');
  });
  d('a reason for more than a day holds until it ends, never past its Ramadan', () => {
    expect(sum({ spells: [{ start: '2026-03-10', end: '2026-03-12', reason: 'travel' }] }).qada).toBe(3);
    expect(sum({ spells: [{ start: '2026-03-28', end: null, reason: 'ill' }] }).qada).toBe(3);
    expect(sum({ spells: [{ start: '2026-03-01', end: null, reason: 'old' }] })).toMatchObject({ qada: 0, fidya: 30 });
  });
  d('made-up days and earlier years', () => {
    const extra = [{ year: 1446, reason: 'travel' as Reason, n: 4 }];
    expect(sum({ extra, madeUp: 1 }).qada).toBe(3);
    expect(sum({ extra, madeUp: 9 }).qada).toBe(0);
  });
  d('groups neighbouring days with the same reason', () => {
    const s = sum({ answers: { '2026-03-04': 'ill', '2026-03-05': 'ill', '2026-03-06': 'travel', '2026-03-09': 'travel' } });
    expect(runs(s.years[0].days).map((r) => [r.from.day, r.to.day, r.reason])).toEqual([[4, 5, 'ill'], [6, 6, 'travel'], [9, 9, 'travel']]);
  });
});

describe('what is saved', () => {
  d('answering, correcting, making up and undoing', () => {
    answer('2026-03-02', 'ill');
    answer('2026-03-03', 'old');
    addExtra({ year: 1446, reason: 'need', n: 2 });
    expect(loadSummary('2026-04-05', ctx)).toMatchObject({ qada: 3, fidya: 1 });
    makeUp(1);
    payFidya(1);
    expect(loadSummary('2026-04-05', ctx)).toMatchObject({ qada: 2, fidya: 0 });
    makeUp(-1);
    payFidya(-1);
    removeExtra(0);
    fasted('2026-03-02');
    expect(loadSummary('2026-04-05', ctx)).toMatchObject({ qada: 0, fidya: 1 });
  });
  d('«عدت» ends the days, today not counted', () => {
    startSpell('2026-03-10', 'ill');
    expect(openSpell('2026-03-12', loadFastLog(), ctx)?.day).toBe(3);
    endSpell('2026-03-12');
    expect(openSpell('2026-03-12', loadFastLog(), ctx)).toBeNull();
    expect(loadSummary('2026-04-05', ctx).qada).toBe(2);
  });
  d('«عدت» on the first day counts nothing, and the month closes an open reason', () => {
    startSpell('2026-03-10', 'travel');
    endSpell('2026-03-10');
    expect(loadSummary('2026-04-05', ctx).qada).toBe(0);
    startSpell('2026-03-29', 'travel');
    expect(openSpell('2026-03-31', loadFastLog(), ctx)).toBeNull();
  });
});
