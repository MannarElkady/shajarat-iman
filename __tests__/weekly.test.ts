import { pickContextCard } from '@/features/habit/contextCard';
import { toRecords, type DayRecord } from '@/features/habit/ladder';
import { isLighterWeek, isWeeklyDue, lastSevenDays, suggestSteps, weekKey, weekNumbers } from '@/features/habit/weekly';
import ar from '@/i18n/ar.json';
import en from '@/i18n/en.json';

const rec = (date: string, prayer: DayRecord['prayer'], status: DayRecord['status'] = 'prayed', qadaDoneOn?: string): DayRecord => ({ date, prayer, status, qadaDoneOn });

describe('weekKey', () => {
  it('starts weeks on Monday', () => {
    expect(weekKey('2026-11-30')).toBe(weekKey('2026-12-06')); // Mon … Sun
    expect(weekKey('2026-12-06')).not.toBe(weekKey('2026-12-07'));
  });
  it('handles the year boundary (ISO)', () => {
    expect(weekKey('2026-01-01')).toBe('2026-W01');
    expect(weekKey('2027-01-01')).toBe('2026-W53');
    expect(weekKey('2024-12-30')).toBe('2025-W01');
  });
});

describe('isWeeklyDue (Friday 2026-12-04)', () => {
  const dhuhr = new Date('2026-12-04T11:44:00').getTime();
  const base = { today: '2026-12-04', dhuhrAt: dhuhr, done: new Set<string>(), paused: false };
  it('Friday after Dhuhr: due', () => expect(isWeeklyDue({ ...base, now: dhuhr + 60_000 })).toBe(true));
  it('Friday before Dhuhr: not due', () => expect(isWeeklyDue({ ...base, now: dhuhr - 60_000 })).toBe(false));
  it('Thursday: not due', () => expect(isWeeklyDue({ ...base, today: '2026-12-03', now: dhuhr + 60_000 })).toBe(false));
  it('already done this week: not due', () => expect(isWeeklyDue({ ...base, now: dhuhr + 60_000, done: new Set(['2026-W49']) })).toBe(false));
  it('paused: not due', () => expect(isWeeklyDue({ ...base, now: dhuhr + 60_000, paused: true })).toBe(false));
  it('no Dhuhr time known: not due', () => expect(isWeeklyDue({ ...base, dhuhrAt: undefined, now: dhuhr + 60_000 })).toBe(false));
});

describe('weekNumbers', () => {
  const today = '2026-12-04';
  const days = lastSevenDays(today);
  it('lists 7 days ending today', () => {
    expect(days).toHaveLength(7);
    expect(days[6]).toBe(today);
    expect(days[0]).toBe('2026-11-28');
  });
  it('counts leaves, full days, and what was missed', () => {
    const list: DayRecord[] = [];
    for (const d of days) list.push(rec(d, 'maghrib'));
    for (const d of days.slice(0, 4)) list.push(rec(d, 'isha'));
    const n = weekNumbers({ records: toRecords(list), awake: ['maghrib', 'isha'], blossomDates: ['2026-12-01', '2026-10-01'], fruitDates: ['2026-12-03'], today, since: days[0] });
    expect(n.leaves).toBe(11);
    expect(n.prayed).toBe(11);
    expect(n.due).toBe(14);
    expect(n.fullDays).toBe(4);
    expect(n.missed).toEqual({ isha: 3 });
    expect(n.blossoms).toBe(1);
    expect(n.fruits).toBe(1);
  });
  it('does not count days before tracking began', () => {
    const n = weekNumbers({ records: toRecords([rec(today, 'maghrib')]), awake: ['maghrib'], blossomDates: [], fruitDates: [], today, since: today });
    expect(n.due).toBe(1);
    expect(isLighterWeek(n)).toBe(false);
  });
  it('a made-up prayer is a leaf; a dried one is not', () => {
    const n = weekNumbers({ records: toRecords([rec(days[1], 'asr', 'qada_pending', days[2]), rec(days[3], 'asr', 'qada_pending')]), awake: ['asr'], blossomDates: [], fruitDates: [], today, since: days[0] });
    expect(n.leaves).toBe(1);
  });
});

describe('isLighterWeek (D91)', () => {
  it('under half is lighter, half is not', () => {
    expect(isLighterWeek({ prayed: 6, due: 14 })).toBe(true);
    expect(isLighterWeek({ prayed: 7, due: 14 })).toBe(false);
    expect(isLighterWeek({ prayed: 0, due: 0 })).toBe(false);
  });
});

describe('suggestSteps', () => {
  it('adjust = the awake prayer missed most (≥2), keep always last', () => {
    const s = suggestSteps({ missed: { isha: 3, maghrib: 2, dhuhr: 5 }, awake: ['maghrib', 'isha'], awakenPrayer: null, season: false });
    expect(s).toEqual([{ kind: 'adjust', prayer: 'isha' }, { kind: 'keep' }]);
  });
  it('one miss is not enough to suggest an adjustment', () => {
    expect(suggestSteps({ missed: { isha: 1 }, awake: ['isha'], awakenPrayer: null, season: false })).toEqual([{ kind: 'keep' }]);
  });
  it('awaken only with a ready invitation; review only on a season day', () => {
    expect(suggestSteps({ missed: {}, awake: ['isha'], awakenPrayer: 'asr', season: false })).toEqual([{ kind: 'awaken', prayer: 'asr' }, { kind: 'keep' }]);
    expect(suggestSteps({ missed: { isha: 2 }, awake: ['isha'], awakenPrayer: 'asr', season: true })).toEqual([{ kind: 'review' }, { kind: 'adjust', prayer: 'isha' }, { kind: 'keep' }]);
  });
});

describe('context card priority (D90)', () => {
  it('qada > weekly > invite > season', () => {
    expect(pickContextCard({ qada: true, weekly: true, invite: true, season: true })).toBe('qada');
    expect(pickContextCard({ weekly: true, invite: true, season: true })).toBe('weekly');
    expect(pickContextCard({ invite: true, season: true })).toBe('invite');
  });
});

describe('weekly copy follows the phrasebook (08 §C)', () => {
  const banned = ['فشلت', 'خسرت', 'انقطعت', 'فاتتك', 'streak', 'lost', 'failed', 'missed', 'punish'];
  it('has no banned word in any weekly string', () => {
    const all = JSON.stringify([(ar as Record<string, unknown>).weekly, (en as Record<string, unknown>).weekly]).toLowerCase();
    expect(all.length).toBeGreaterThan(50);
    for (const w of banned) expect(all).not.toContain(w.toLowerCase());
  });
});
