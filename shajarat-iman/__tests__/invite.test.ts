import { INVITE_WAIT_MS, nextInvitation, SUNNAH, type InviteInput } from '@/features/habit/invite';
import { toRecords, type DayRecord } from '@/features/habit/ladder';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { addDays, localDayKey } from '@/lib/dates';

const today = '2026-11-28';
const dayBack = (n: number) => localDayKey(addDays(new Date(`${today}T12:00:00`), -n));
/** Prayed records for `back` days from..to (inclusive). */
const prayed = (prayer: Prayer, from: number, to: number): DayRecord[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ date: dayBack(from + i), prayer, status: 'prayed' as const }));

const input = (list: DayRecord[], extra: Partial<InviteInput> = {}): InviteInput => ({
  records: toRecords(list),
  sunnahDone: new Set(),
  awake: ['maghrib', 'isha'],
  unlocked: [],
  today,
  now: 1_800_000_000_000,
  lastInviteAt: null,
  paused: false,
  ...extra,
});
const steady = [...prayed('maghrib', 1, 14), ...prayed('isha', 1, 14), ...prayed('dhuhr', 1, 4)];

describe('invitations (F03)', () => {
  it('invites the most-prayed sleeping limb when every awake limb is steady', () => {
    expect(nextInvitation(input(steady))).toEqual({ kind: 'fard', prayer: 'dhuhr' });
    expect(nextInvitation(input([...prayed('maghrib', 1, 14), ...prayed('isha', 1, 4)]))).toBeNull();
  });

  it('waits 7 days after an answer and stays quiet while paused', () => {
    const now = 1_800_000_000_000;
    expect(nextInvitation(input(steady, { lastInviteAt: now - INVITE_WAIT_MS + 1000 }))).toBeNull();
    expect(nextInvitation(input(steady, { lastInviteAt: now - INVITE_WAIT_MS }))).not.toBeNull();
    expect(nextInvitation(input(steady, { paused: true }))).toBeNull();
  });

  it('opens the sunnah stage at 18 of 21 days for each fard', () => {
    const all = PRAYERS.flatMap((p) => prayed(p, 0, 17));
    expect(nextInvitation(input(all, { awake: [...PRAYERS] }))).toEqual({ kind: 'sunnah', key: 'sunnah_fajr' });
    const short = PRAYERS.flatMap((p) => prayed(p, 0, p === 'asr' ? 16 : 17));
    expect(nextInvitation(input(short, { awake: [...PRAYERS] }))).toBeNull();
  });

  it('adds one sunnah at a time, after the last one is steady', () => {
    const base = { awake: [...PRAYERS], unlocked: ['sunnah_fajr'] };
    expect(nextInvitation(input([], base))).toBeNull();
    const sunnahDone = new Set(Array.from({ length: 14 }, (_, i) => `${dayBack(i + 1)}|sunnah_fajr`));
    expect(nextInvitation(input([], { ...base, sunnahDone }))).toEqual({ kind: 'sunnah', key: 'sunnah_maghrib' });
  });

  it('stops when everything is unlocked', () => {
    expect(nextInvitation(input([], { awake: [...PRAYERS], unlocked: [...SUNNAH] }))).toBeNull();
  });
});
