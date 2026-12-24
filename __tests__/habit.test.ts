import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { duaForDay, PRAYER_DUAS } from '@/features/habit/duas';
import {
  isSteady,
  remainingToday,
  suggestNextPrayer,
  targetProgress,
  toRecords,
  weekCount,
  type DayRecord,
} from '@/features/habit/ladder';
import { parseCalendar } from '@/features/prayer/aladhan';
import { planAutoQada } from '@/features/prayer/autoQada';
import { findDay, windowEnd } from '@/features/prayer/times';
import { buildCardPlan } from '@/notifications/schedule';

const days = [...parseCalendar(cairo11 as never), ...parseCalendar(cairo12 as never)];
const day = findDay(days, '2026-11-28')!;
const MIN = 60_000;

describe('prayer cards (F10, D29)', () => {
  const plan = buildCardPlan(day.dhuhr - MIN, days, { logged: new Set() });
  const asr = plan.filter((c) => c.key === '2026-11-28|asr');

  it('adhan, then re-asks every 20 min until the next adhan, and the follow-up 30 min before the end (D101)', () => {
    const end = windowEnd(day, 'asr');
    const follow = asr.find((c) => c.kind === 'followup')!;
    expect(asr[0].kind).toBe('adhan');
    expect(asr[0].atMs).toBe(day.asr);
    expect(asr[1]).toMatchObject({ kind: 'reask', atMs: day.asr + 20 * MIN });
    expect(follow.atMs).toBe(end - 30 * MIN);
    const reasks = asr.filter((c) => c.kind === 'reask');
    // Every 20 min up to 5 min before the window ends…
    expect(reasks[reasks.length - 1].atMs).toBeGreaterThan(end - 25 * MIN);
    for (const c of asr) expect(c.atMs).toBeLessThan(c.windowEndMs - 4 * MIN);
    // …except the one nearest the follow-up, which the follow-up replaces.
    for (const r of reasks) expect(Math.abs(r.atMs - follow.atMs)).toBeGreaterThanOrEqual(10 * MIN);
  });

  it('settings: follow-up off, other minutes, re-asks off or every 30 (D101)', () => {
    const base = { followOn: true, followMin: 30, followSound: 'chime', reaskOn: true, reaskEvery: 20 } as const;
    const pick = (a: object) => buildCardPlan(day.dhuhr - MIN, days, { logged: new Set(), alerts: () => ({ ...base, ...a }) }).filter((c) => c.key === '2026-11-28|asr');
    expect(pick({ followOn: false }).some((c) => c.kind === 'followup')).toBe(false);
    expect(pick({ followMin: 60 }).find((c) => c.kind === 'followup')!.atMs).toBe(windowEnd(day, 'asr') - 60 * MIN);
    expect(pick({ reaskOn: false }).map((c) => c.kind)).toEqual(['adhan', 'followup']);
    const r30 = pick({ reaskEvery: 30 }).filter((c) => c.kind === 'reask');
    expect(r30[1].atMs - r30[0].atMs).toBe(30 * MIN);
  });

  it('answered prayers get no cards, and nothing is in the past', () => {
    const now = day.asr + 25 * MIN;
    const p = buildCardPlan(now, days, { logged: new Set(['2026-11-28|maghrib']) });
    expect(p.some((c) => c.key === '2026-11-28|maghrib')).toBe(false);
    expect(p.every((c) => c.atMs > now)).toBe(true);
    // Asr is still open: the remaining re-asks and the follow-up are planned.
    const asrLeft = p.filter((c) => c.key === '2026-11-28|asr').map((c) => c.kind);
    expect(asrLeft[0]).toBe('reask');
    expect(asrLeft).toContain('followup');
  });

  it('plans 3 days ahead only', () => {
    const last = plan[plan.length - 1];
    expect(last.atMs - (day.dhuhr - MIN)).toBeLessThanOrEqual(3 * 24 * 60 * MIN);
  });
});

describe('auto qada (F03)', () => {
  it('ended unanswered windows become qada, from the tracking day on', () => {
    const now = day.maghrib + MIN; // Fajr, Dhuhr and Asr ended
    const q = planAutoQada(now, days, new Set(['2026-11-28|fajr']), '2026-11-28');
    expect(q).toEqual([
      { date: '2026-11-28', prayer: 'dhuhr' },
      { date: '2026-11-28', prayer: 'asr' },
    ]);
  });

  it('never before tracking started, never on paused days', () => {
    const now = day.maghrib + MIN;
    expect(planAutoQada(now, days, new Set(), '2026-11-29')).toEqual([]);
    expect(planAutoQada(now, days, new Set(), '2026-11-28', (d) => d === '2026-11-28')).toEqual([]);
  });

  it('on the first day, a prayer that began before onboarding finished is not qada', () => {
    const now = day.maghrib + MIN;
    const q = planAutoQada(now, days, new Set(), '2026-11-28', () => false, day.fajr + 2 * 60 * MIN);
    expect(q).toEqual([
      { date: '2026-11-28', prayer: 'dhuhr' },
      { date: '2026-11-28', prayer: 'asr' },
    ]);
  });
});

const rec = (date: string, prayer: DayRecord['prayer'], status: DayRecord['status'], qadaDoneOn?: string): DayRecord => ({
  date,
  prayer,
  status,
  qadaDoneOn,
});

const dayN = (n: number) => `2026-11-${String(n).padStart(2, '0')}`;

describe('ladder (F03)', () => {
  it('target: prayed / late count; qada made up the same day repairs it', () => {
    const r = toRecords([rec('2026-11-28', 'maghrib', 'prayed'), rec('2026-11-28', 'isha', 'qada_pending', '2026-11-28')]);
    expect(targetProgress(r, ['maghrib', 'isha'], '2026-11-28')).toEqual({ done: 2, total: 2, met: true });
    const late = toRecords([rec('2026-11-28', 'maghrib', 'late'), rec('2026-11-28', 'isha', 'qada_pending', '2026-11-29')]);
    expect(targetProgress(late, ['maghrib', 'isha'], '2026-11-28')).toEqual({ done: 1, total: 2, met: false });
  });

  it('what is left today (D139): the awake prayers not completed, in order', () => {
    const r = toRecords([rec('2026-11-28', 'maghrib', 'prayed')]);
    expect(remainingToday(r, ['asr', 'maghrib', 'isha'], '2026-11-28')).toEqual(['asr', 'isha']);
    expect(remainingToday(r, ['maghrib'], '2026-11-28')).toEqual([]);
  });

  it('5 of 7 days for 2 weeks is steady; 4 of 7 is not', () => {
    const fiveOfSeven = [28, 27, 26, 25, 24, 21, 20, 19, 18, 17].map((d) => rec(dayN(d), 'isha', 'prayed'));
    expect(weekCount(toRecords(fiveOfSeven), 'isha', '2026-11-28')).toBe(5);
    expect(isSteady(toRecords(fiveOfSeven), 'isha', '2026-11-28')).toBe(true);
    const four = fiveOfSeven.filter((r) => r.date !== dayN(28));
    expect(isSteady(toRecords(four), 'isha', '2026-11-28')).toBe(false);
  });

  it('suggests the sleeping limb logged most, ties by Maghrib → Isha → Dhuhr → Asr → Fajr', () => {
    const r = toRecords([rec(dayN(27), 'asr', 'prayed'), rec(dayN(26), 'asr', 'prayed'), rec(dayN(27), 'fajr', 'prayed')]);
    expect(suggestNextPrayer(r, ['maghrib', 'isha'], '2026-11-28')).toBe('asr');
    expect(suggestNextPrayer(toRecords([]), ['maghrib', 'isha'], '2026-11-28')).toBe('dhuhr');
  });
});

describe('dua rotation (F10)', () => {
  it('no repeat within 7 days, and every dua has a source', () => {
    const week = Array.from({ length: 7 }, (_, i) => duaForDay(dayN(20 + i)).id);
    expect(new Set(week).size).toBe(7);
    for (const d of PRAYER_DUAS) {
      expect(d.source.ar).toBeTruthy();
      expect(d.source.en).toBeTruthy();
    }
  });
});

describe('alert settings (D101)', () => {
  it('per-prayer overrides sit on top of the general setting; bad values fall back', () => {
    const { alertsFor, sanitize, DEFAULT_ALERTS } = require('@/features/prayer/alerts') as typeof import('@/features/prayer/alerts');
    const s = sanitize({ all: { followMin: 45, reaskEvery: 99 }, per: { maghrib: { followOn: false } } });
    expect(s.all.followMin).toBe(45);
    expect(s.all.reaskEvery).toBe(DEFAULT_ALERTS.all.reaskEvery);
    expect(alertsFor(s, 'maghrib').followOn).toBe(false);
    expect(alertsFor(s, 'asr').followOn).toBe(true);
    expect(sanitize(null)).toEqual(DEFAULT_ALERTS);
  });
});

describe('athan volume (D144)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sound = require('@/features/habit/sound') as typeof import('@/features/habit/sound');
  it('defaults every prayer to 100 % and clamps odd values', () => {
    expect(sound.DEFAULT_SOUND.volume.fajr).toBe(100);
    expect(sound.clampVolume(140)).toBe(100);
    expect(sound.clampVolume(-5)).toBe(0);
    expect(sound.clampVolume(undefined)).toBe(100);
    expect(sound.clampVolume(62.4)).toBe(62);
  });
  it('gives the native player a 0..1 gain per prayer, and old saved settings without a volume play at full level', () => {
    const s = { ...sound.DEFAULT_SOUND, volume: { ...sound.DEFAULT_SOUND.volume, fajr: 40 } };
    expect(sound.gainFor('fajr', s)).toBeCloseTo(0.4);
    expect(sound.gainFor('isha', s)).toBe(1);
    expect(sound.gainFor('asr', { ...s, volume: undefined as never })).toBe(1);
  });
});

describe('undo time (D148)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const alerts = require('@/features/prayer/alerts') as typeof import('@/features/prayer/alerts');
  it('defaults to 10 seconds and keeps only the offered choices', () => {
    expect(alerts.sanitize({}).undoSec).toBe(10);
    expect(alerts.sanitize({ undoSec: 30 }).undoSec).toBe(30);
    expect(alerts.sanitize({ undoSec: 7 }).undoSec).toBe(10);
  });
  it('words the undo time in both languages', () => {
    expect(alerts.undoWhen(5, 'ar')).toBe('٥ ثوانٍ');
    expect(alerts.undoWhen(20, 'ar')).toBe('٢٠ ثانية');
    expect(alerts.undoWhen(60, 'ar')).toBe('دقيقة');
    expect(alerts.undoWhen(10, 'en')).toBe('10 seconds');
    expect(alerts.undoWhen(60, 'en')).toBe('1 minute');
  });
});

describe('the adhan planned far ahead', () => {
  const day = days[0];
  const now = day.fajr - MIN;
  const full = buildCardPlan(now, days, { logged: new Set() });
  const long = buildCardPlan(now, days, { logged: new Set(), quietDays: 30 });

  it('leaves the first 3 days as they were', () => {
    expect(long.filter((c) => !c.far)).toEqual(full);
  });
  it('then plans one adhan card for each prayer, up to 30 days', () => {
    const far = long.filter((c) => c.far);
    expect(far.every((c) => c.kind === 'adhan' && c.atMs > now + 3 * 24 * 60 * MIN && c.atMs <= now + 30 * 24 * 60 * MIN)).toBe(true);
    expect(new Set(long.map((c) => c.id)).size).toBe(long.length);
    expect(long.filter((c) => c.kind === 'adhan')).toHaveLength(150);
  });
});
