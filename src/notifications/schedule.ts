import { anchorInstant } from '@/features/habit/anchors';
import { DEFAULT_ALERTS, type PrayerAlerts } from '@/features/prayer/alerts';
import { isFriday, jumuahAt, reminderAt } from '@/features/prayer/jumuah';
import { timeline, windowEnd } from '@/features/prayer/times';
import type { DayTimes, Prayer } from '@/features/prayer/types';

export const ADHAN_PREFIX = 'adhan-';
const MAX = 15; // 5 prayers × 3 days (F07 rule 1)

export type AdhanEntry = { id: string; prayer: Prayer; at: number };

/** Pure: the next adhan notifications from `now` (≤15, none in the past). M2 interim, kept for reference. */
export function buildAdhanSchedule(now: number, days: DayTimes[]): AdhanEntry[] {
  return timeline(days)
    .filter((e) => e.at > now + 5_000)
    .slice(0, MAX)
    .map((e) => ({ id: `${ADHAN_PREFIX}${e.date}-${e.prayer}`, prayer: e.prayer, at: e.at }));
}

const MIN = 60_000;

export type CardKind = 'adhan' | 'reask' | 'followup' | 'anchor' | 'quran';

export type PlannedCard = {
  id: string;
  /** 'YYYY-MM-DD|prayer' */
  key: string;
  date: string;
  prayer: Prayer;
  kind: CardKind;
  atMs: number;
  windowEndMs: number;
  /** Planned far ahead: the adhan alone, with nothing that depends on what happens until then. */
  far?: boolean;
};

export type CardOptions = {
  /** Keys of prayers already answered (no cards for them). */
  logged: Set<string>;
  /** Minutes before the window ends for the follow-up (F07: 15–60, default 30). */
  followUpMin?: number;
  reaskEveryMin?: number;
  maxReasks?: number;
  /** How far ahead to plan (F07: 3 days). */
  days?: number;
  /** Past `days`, plan the adhan alone up to this many days, in case the app cannot plan again in time. */
  quietDays?: number;
  /** Anchor times ('HH:mm') per prayer (D33): an «موعدك مع…» card at that time. */
  anchorTimes?: Partial<Record<Prayer, string | null>>;
  /** The mosque's Jumu'ah time ('HH:mm', D94); null = the Dhuhr time. */
  jumuahTime?: string | null;
  /** The owner's alert settings per prayer (D101); default = DEFAULT_ALERTS. */
  alerts?: (p: Prayer) => PrayerAlerts;
};

export const cardKey = (date: string, prayer: string) => `${date}|${prayer}`;

/**
 * Pure: the prayer cards to schedule (F10, D29, D101): the adhan card at the prayer time, then
 * re-asks at the chosen interval until the next adhan (the window end), and the follow-up the
 * chosen minutes before the window ends (it replaces the nearest re-ask). Each part can be off.
 * Answered prayers get none; nothing is planned in the past or after the window.
 * With `quietDays`, the prayers past `days` get their adhan card only.
 */
export function buildCardPlan(now: number, days: DayTimes[], opts: CardOptions): PlannedCard[] {
  const base: PrayerAlerts = {
    ...DEFAULT_ALERTS.all,
    ...(opts.followUpMin ? { followMin: opts.followUpMin } : {}),
    ...(opts.reaskEveryMin ? { reaskEvery: opts.reaskEveryMin } : {}),
  };
  const maxReasks = opts.maxReasks ?? Infinity;
  const fullDays = opts.days ?? 3;
  const horizon = now + fullDays * 24 * 60 * MIN;
  const last = now + Math.max(fullDays, opts.quietDays ?? 0) * 24 * 60 * MIN;
  const out: PlannedCard[] = [];

  for (const e of timeline(days)) {
    if (e.at > last) break;
    const day = days.find((d) => d.date === e.date)!;
    const end = windowEnd(day, e.prayer);
    const key = cardKey(e.date, e.prayer);
    if (end <= now || opts.logged.has(key)) continue;

    const a = opts.alerts ? opts.alerts(e.prayer) : base;
    const every = a.reaskEvery * MIN;
    const followAt = end - a.followMin * MIN;
    // Friday (D92, D94): the Jumu'ah card at the mosque time, no re-asks and no anchor card (the phone
    // stays quiet during the khutbah), then the usual follow-up.
    const friday = e.prayer === 'dhuhr' && isFriday(e.date);
    const startAt = friday ? jumuahAt(day, opts.jumuahTime ?? null) : e.at;
    const hasFollowUp = a.followOn && followAt > startAt + 10 * MIN; // only when the window is long enough
    const reaskLimit = end - 5 * MIN;
    const add = (kind: CardKind, atMs: number, n = 0) => {
      if (atMs > now) out.push({ id: `${key}|${kind}${n || ''}`, key, date: e.date, prayer: e.prayer, kind, atMs, windowEndMs: end });
    };

    if (e.at > horizon) {
      if (startAt > now) out.push({ id: `${key}|adhan`, key, date: e.date, prayer: e.prayer, kind: 'adhan', atMs: startAt, windowEndMs: end, far: true });
      continue;
    }
    add('adhan', startAt);
    if (friday) {
      if (hasFollowUp) add('followup', followAt);
      continue;
    }
    let reasks: number[] = [];
    for (let i = 1; a.reaskOn && i <= maxReasks; i++) {
      const at = e.at + i * every;
      if (at >= reaskLimit) break;
      reasks.push(at);
    }
    // The follow-up takes the place of the nearest re-ask (never two cards within half an interval).
    if (hasFollowUp) reasks = reasks.filter((r) => Math.abs(r - followAt) >= every / 2);
    // The anchor-time card replaces the nearest re-ask, so there are never more cards than planned (F10).
    const hhmm = opts.anchorTimes?.[e.prayer];
    const anchorAt = hhmm ? anchorInstant(day, e.prayer, hhmm) : null;
    if (anchorAt !== null && anchorAt > e.at && anchorAt < reaskLimit) {
      if (reasks.length) {
        let nearest = 0;
        reasks.forEach((r, i) => {
          if (Math.abs(r - anchorAt) < Math.abs(reasks[nearest] - anchorAt)) nearest = i;
        });
        reasks.splice(nearest, 1);
      }
      add('anchor', anchorAt);
    }
    reasks.forEach((at, i) => add('reask', at, i + 1));
    if (hasFollowUp) add('followup', followAt);
  }
  return out.sort((a, b) => a.atMs - b.atMs);
}

/**
 * The story reminder (F07): Isha + `offsetMin` for the next days. It shares Isha's key, so an
 * answered Isha cancels it (the Isha card already offered the story).
 */
export function quranReminders(now: number, days: DayTimes[], offsetMin: number, logged: Set<string>): PlannedCard[] {
  const horizon = now + 3 * 24 * 60 * MIN;
  return days
    .map((d) => ({ d, atMs: d.isha + offsetMin * MIN, key: cardKey(d.date, 'isha') }))
    .filter(({ atMs, key }) => atMs > now && atMs <= horizon && !logged.has(key))
    .map(({ d, atMs, key }) => ({ id: `${key}|quran`, key, date: d.date, prayer: 'isha', kind: 'quran', atMs, windowEndMs: d.midnight }));
}

/**
 * The Friday reminder (D93): one notification `REMINDER_BEFORE_MIN` before Jumu'ah, for the Fridays
 * in the next 8 days. None in the past, before Fajr, or once Friday's Dhuhr is answered.
 */
export function jumuahReminders(now: number, days: DayTimes[], mosque: string | null, logged: Set<string>): { date: string; atMs: number }[] {
  const horizon = now + 8 * 24 * 60 * MIN;
  return days
    .filter((d) => isFriday(d.date) && !logged.has(cardKey(d.date, 'dhuhr')))
    .map((d) => ({ date: d.date, atMs: reminderAt(d, mosque) }))
    .filter((r): r is { date: string; atMs: number } => r.atMs !== null && r.atMs > now && r.atMs <= horizon);
}
