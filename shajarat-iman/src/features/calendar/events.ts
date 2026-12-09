/**
 * The Islamic calendar (M9, D104, D149). Pure. Dates come from the app's Umm al-Qura calendar (`hijriOf`), moved by the
 * `ramadanShift` setting (the sighting can differ by a day). Mawlid, Isra and the historical dates (Badr, the Conquest of
 * Makkah) are only dates (no ruling, owner's choice). Every Sunnah practice carries its source in the i18n text.
 */
import { addDays, localDayKey } from '@/lib/dates';
import { hijriOf } from '@/lib/hijri';
import type { HijriDate } from '@/features/prayer/types';

export type EventId =
  | 'newYear'
  | 'ashura9'
  | 'ashura'
  | 'mawlid'
  | 'isra'
  | 'halfShaban'
  | 'ramadan'
  | 'badr'
  | 'fath'
  | 'last10'
  | 'oddNight'
  | 'qadr'
  | 'eidEve'
  | 'eidFitr'
  | 'shawwal6'
  | 'tarwiyah'
  | 'dhulHijja10'
  | 'arafah'
  | 'eidAdha'
  | 'tashreeq'
  | 'preRamadan'
  | 'doubt';

/** A stretch of the year with its own mood (the ribbon above the grid). */
export type SeasonId = 'muharram' | 'rajab' | 'shaban' | 'ramadan' | 'last10' | 'qadah' | 'tenDays';

/** A Sunnah practice of the day (text and source in `calendar.sn_<id>`). */
export type SunnahId =
  | 'crescent'
  | 'umrah'
  | 'qadrDua'
  | 'zakat'
  | 'eidTakbeerNight'
  | 'eidDates'
  | 'eidRoute'
  | 'eidTakbeer'
  | 'qurbaniHair'
  | 'takbeerTen'
  | 'takbeerMuqayyad'
  | 'eidAdhaFast'
  | 'qurbaniTime'
  | 'fridayKahf'
  | 'fridaySalawat'
  | 'fridayHour'
  | 'fridayNoFast';

/** What the day asks about fasting: recommended (a green dot), forbidden (orange), nothing. */
export type FastKind = 'recommended' | 'forbidden' | null;
export type FastId = 'monThu' | 'whiteDays' | 'arafah' | 'ashura' | 'shawwal' | 'tenDays';

export type DayInfo = {
  date: string;
  hijri: HijriDate;
  events: EventId[];
  season: SeasonId | null;
  sunnah: SunnahId[];
  fast: FastKind;
  /** Which reminder switch covers this fast. */
  fastIds: FastId[];
};

export const key = (d: Date) => localDayKey(d);
export const shifted = (dateKey: string, shift: number): HijriDate | null => hijriOf(key(addDays(new Date(`${dateKey}T12:00:00`), -shift)));

const plus = (dateKey: string, n: number) => key(addDays(new Date(`${dateKey}T12:00:00`), n));

function eventsOf(h: HijriDate, nx: HijriDate | null, nx2: HijriDate | null): EventId[] {
  const { month: m, day: d } = h;
  const out: EventId[] = [];
  if (m === 1 && d === 1) out.push('newYear');
  if (m === 1 && d === 9) out.push('ashura9');
  if (m === 1 && d === 10) out.push('ashura');
  if (m === 3 && d === 12) out.push('mawlid');
  if (m === 7 && d === 27) out.push('isra');
  if (m === 8 && d === 15) out.push('halfShaban');
  // The last two days of Sha'ban: one must not run ahead of Ramadan by fasting (Bukhari 1914).
  if (m === 8 && (nx?.month === 9 || (nx2?.month === 9 && nx2.day === 1))) out.push('preRamadan');
  if (m === 8 && d === 30) out.push('doubt');
  if (m === 9 && d === 1) out.push('ramadan');
  if (m === 9 && d === 17) out.push('badr');
  if (m === 9 && d === 20) out.push('fath');
  const lastOfRamadan = m === 9 && nx?.month === 10;
  if (m === 9 && d === 21) out.push('last10');
  else if (m === 9 && (d === 23 || d === 25 || (d === 29 && !lastOfRamadan))) out.push('oddNight');
  if (m === 9 && d === 27) out.push('qadr');
  if (lastOfRamadan) out.push('eidEve');
  if (m === 10 && d === 1) out.push('eidFitr');
  if (m === 10 && d >= 2 && d <= 7) out.push('shawwal6');
  if (m === 12 && d === 8) out.push('tarwiyah');
  if (m === 12 && d === 9) out.push('arafah');
  if (m === 12 && d === 10) out.push('eidAdha');
  if (m === 12 && d >= 11 && d <= 13) out.push('tashreeq');
  return out;
}

export function seasonOf(h: HijriDate): SeasonId | null {
  if (h.month === 1) return 'muharram';
  if (h.month === 7) return 'rajab';
  if (h.month === 8) return 'shaban';
  if (h.month === 9) return h.day >= 21 ? 'last10' : 'ramadan';
  if (h.month === 11) return 'qadah';
  if (h.month === 12 && h.day <= 10) return 'tenDays';
  return null;
}

function sunnahOf(h: HijriDate, events: EventId[], wd: number): SunnahId[] {
  const out: SunnahId[] = [];
  const { month: m, day: d } = h;
  // The new crescent is looked for on the evening of the 29th (the dua when it is seen, Tirmidhi 3451).
  if (d === 29 && !events.includes('eidEve')) out.push('crescent');
  if (m === 9) out.push('umrah');
  if (m === 9 && d >= 21) out.push('qadrDua');
  if (events.includes('eidEve')) out.push('zakat', 'eidTakbeerNight');
  if (m === 10 && d === 1) out.push('eidDates', 'eidRoute', 'eidTakbeer', 'zakat');
  if (m === 12 && d === 1) out.push('qurbaniHair');
  if (m === 12 && d <= 9) out.push('takbeerTen');
  if (m === 12 && d >= 9 && d <= 13) out.push('takbeerMuqayyad');
  if (m === 12 && d === 10) out.push('eidAdhaFast', 'eidRoute', 'qurbaniTime');
  if (m === 12 && d >= 11 && d <= 13) out.push('qurbaniTime');
  if (wd === 5) out.push('fridayKahf', 'fridaySalawat', 'fridayHour', 'fridayNoFast');
  return out;
}

const cache = new Map<string, DayInfo | null>();

export function dayInfo(dateKey: string, shift = 0): DayInfo | null {
  const ck = `${shift}|${dateKey}`;
  const hit = cache.get(ck);
  if (hit !== undefined) return hit;
  const h = shifted(dateKey, shift);
  if (!h) {
    cache.set(ck, null);
    return null;
  }
  const events = eventsOf(h, shifted(plus(dateKey, 1), shift), shifted(plus(dateKey, 2), shift));
  const wd = new Date(`${dateKey}T12:00:00`).getDay(); // 1 Monday, 4 Thursday, 5 Friday
  const fastIds: FastId[] = [];
  if (events.includes('arafah')) fastIds.push('arafah');
  if (events.includes('ashura') || events.includes('ashura9')) fastIds.push('ashura');
  if (events.includes('shawwal6')) fastIds.push('shawwal');
  if (h.month === 12 && h.day <= 8) fastIds.push('tenDays');
  if (h.day >= 13 && h.day <= 15 && h.month !== 9) fastIds.push('whiteDays');
  if ((wd === 1 || wd === 4) && h.month !== 9) fastIds.push('monThu');
  const forbidden = events.some((e) => e === 'eidFitr' || e === 'eidAdha' || e === 'tashreeq' || e === 'preRamadan' || e === 'doubt');
  // Ramadan itself is obligatory: no «recommended» dots, no reminders.
  const fast: FastKind = forbidden ? 'forbidden' : fastIds.length ? 'recommended' : null;
  const info: DayInfo = { date: dateKey, hijri: h, events, season: seasonOf(h), sunnah: sunnahOf(h, events, wd), fast, fastIds: forbidden ? [] : fastIds };
  if (cache.size > 3000) cache.clear();
  cache.set(ck, info);
  return info;
}

const monthCache = new Map<string, DayInfo[]>();

/** The days of the Hijri month containing `anchor` (a 'YYYY-MM-DD'), first day to last. Remembered: flipping back to a month costs nothing (D150). */
export function monthDays(anchor: string, shift = 0): DayInfo[] {
  const hit = monthCache.get(`${shift}|${anchor}`);
  if (hit) return hit;
  const out = computeMonth(anchor, shift);
  if (monthCache.size > 60) monthCache.clear();
  monthCache.set(`${shift}|${anchor}`, out);
  return out;
}

function computeMonth(anchor: string, shift: number): DayInfo[] {
  let start = anchor;
  for (let i = 0; i < 31; i++) {
    const h = shifted(start, shift);
    if (!h || h.day === 1) break;
    start = plus(start, -1);
  }
  const out: DayInfo[] = [];
  let cur = start;
  const first = shifted(start, shift);
  for (let i = 0; i < 31; i++) {
    const info = dayInfo(cur, shift);
    if (!info || !first || info.hijri.month !== first.month) break;
    out.push(info);
    cur = plus(cur, 1);
  }
  return out;
}

export const nextMonthAnchor = (days: DayInfo[]) => plus(days[days.length - 1].date, 1);
export const prevMonthAnchor = (days: DayInfo[]) => plus(days[0].date, -1);

/** The next `n` marked days (events or recommended fasts) from `from` (inclusive), within a year. */
export function upcoming(from: string, n: number, shift = 0): DayInfo[] {
  const out: DayInfo[] = [];
  for (let i = 0; i < 400 && out.length < n; i++) {
    const info = dayInfo(plus(from, i), shift);
    if (info && (info.events.length || info.fast === 'recommended')) {
      // Monday/Thursday alone are too frequent to list: only a real occasion or a white day counts here.
      // The three White Days are one entry (the 13th); only a real occasion or another fast adds a line.
      const whiteRest = info.fastIds.length === 1 && info.fastIds[0] === 'whiteDays' && info.hijri.day > 13;
      if (!whiteRest && (info.events.length || info.fastIds.some((f) => f !== 'monThu'))) out.push(info);
    }
  }
  return out;
}

export type TimelineIcon = 'moon' | 'leaf' | 'star' | 'lantern';
export type TimelineItem = { id: string; nameKey: string; date: string; icon: TimelineIcon };

/** Events that are not worth a line of their own in the «coming up» list (they belong to a bigger entry). */
const QUIET: EventId[] = ['tashreeq', 'oddNight', 'ashura9', 'preRamadan', 'doubt', 'eidEve', 'tarwiyah', 'shawwal6'];

/**
 * «Coming up» (D149): one line per KIND of occasion (no White Days three times), seasons and sacred months included,
 * Ramadan lit. `n` = how many lines; `Infinity` for the whole year («all occasions»).
 */
export function timeline(from: string, n: number, shift = 0, days = 400): TimelineItem[] {
  const out: TimelineItem[] = [];
  const seen = new Set<string>();
  const add = (id: string, nameKey: string, date: string, icon: TimelineIcon) => {
    if (seen.has(id) || out.length >= n) return;
    seen.add(id);
    out.push({ id, nameKey, date, icon });
  };
  for (let i = 0; i < days && out.length < n; i++) {
    const date = plus(from, i);
    const info = dayInfo(date, shift);
    if (!info) continue;
    const { month: m, day: d } = info.hijri;
    if (d === 1 && (m === 1 || m === 7 || m === 8 || m === 11)) add(`season_${info.season}`, `calendar.season_${info.season}`, date, m === 8 ? 'leaf' : 'moon');
    if (m === 12 && d === 1) add('season_tenDays', 'calendar.season_tenDays', date, 'star');
    for (const e of info.events) {
      if (QUIET.includes(e)) continue;
      add(`ev_${e}`, `calendar.ev_${e}`, date, e === 'ramadan' ? 'lantern' : e === 'last10' || e === 'qadr' ? 'lantern' : 'star');
    }
    if (info.events.includes('ashura9')) add('ev_ashura', 'calendar.ev_ashuraBoth', date, 'leaf');
    if (info.events.includes('shawwal6')) add('ev_shawwal6', 'calendar.ev_shawwal6', date, 'leaf');
    if (info.fastIds.includes('whiteDays') && d === 13) add('fast_whiteDays', 'calendar.fast_whiteDays', date, 'leaf');
  }
  return out;
}

export type FastReminders = {
  monThu: boolean;
  whiteDays: boolean;
  arafah: boolean;
  ashura: boolean;
  shawwal: boolean;
  /** The first nine days of Dhul-Hijjah (D149): one reminder the evening before the 1st. */
  tenDays: boolean;
  /** Evening reminders of the occasions and Sunnah nights (the crescent, the last ten nights, Eid eves…) (D149). */
  occasions: boolean;
  /** «ساعة الإجابة»: every Friday an hour before Maghrib (design §٤٥); off until chosen. */
  fridayHour: boolean;
  time: string;
  addToCalendar: boolean;
};
export const DEFAULT_REMINDERS: FastReminders = {
  monThu: false,
  whiteDays: false,
  arafah: true,
  ashura: true,
  shawwal: true,
  tenDays: true,
  occasions: true,
  fridayHour: false,
  time: '21:00',
  addToCalendar: false,
};

export type Reminder = { date: string; fastDate: string; atMs: number; ids: FastId[] };

const at = (dateKey: string, time: string) => {
  const [hh, mm] = time.split(':').map(Number);
  const [y, mo, d] = dateKey.split('-').map(Number);
  return new Date(y, mo - 1, d, hh, mm).getTime();
};

/** One reminder the evening before each enabled fast in the next `horizon` days (none for past times). */
export function fastReminders(today: string, now: number, s: FastReminders, shift = 0, horizon = 30): Reminder[] {
  const out: Reminder[] = [];
  for (let i = 1; i <= horizon + 1; i++) {
    const fastDate = plus(today, i);
    const info = dayInfo(fastDate, shift);
    // The ten days are one reminder (the evening before the 1st), not one a night.
    const ids = info?.fastIds.filter((f) => s[f] && (f !== 'tenDays' || info.hijri.day === 1)) ?? [];
    if (!ids.length) continue;
    const eve = plus(fastDate, -1);
    const atMs = at(eve, s.time);
    if (atMs > now) out.push({ date: eve, fastDate, atMs, ids });
  }
  return out;
}

export type OccKind = 'crescent' | 'crescentQadah' | 'last10' | 'witr' | 'eidFitrEve' | 'takbeerArafah' | 'adhaEve';
export type OccReminder = { date: string; atMs: number; kind: OccKind };

/**
 * The occasion reminders (D149), each at the chosen evening time ON the date listed: the crescent evening of every
 * month, the eve of the last ten nights and of each odd night, the eve of Eid al-Fitr (zakat, takbeer), the eve of
 * Arafah (takbeer) and the eve of Eid al-Adha. Pure; none for past times.
 */
export function occasionReminders(today: string, now: number, s: FastReminders, shift = 0, horizon = 45): OccReminder[] {
  if (!s.occasions) return [];
  const out: OccReminder[] = [];
  for (let i = 0; i <= horizon; i++) {
    const date = plus(today, i);
    const info = dayInfo(date, shift);
    if (!info) continue;
    const tomorrow = dayInfo(plus(date, 1), shift);
    const kinds: OccKind[] = [];
    if (info.sunnah.includes('crescent')) kinds.push(info.hijri.month === 11 ? 'crescentQadah' : 'crescent');
    if (tomorrow?.events.includes('last10')) kinds.push('last10');
    else if (tomorrow?.events.includes('oddNight') || tomorrow?.events.includes('qadr')) kinds.push('witr');
    if (info.events.includes('eidEve')) kinds.push('eidFitrEve');
    if (info.events.includes('tarwiyah')) kinds.push('takbeerArafah');
    if (info.events.includes('arafah')) kinds.push('adhaEve');
    for (const kind of kinds) {
      const atMs = at(date, s.time);
      if (atMs > now) out.push({ date, atMs, kind });
    }
  }
  return out;
}

/** The Moon's look on a Hijri day: how much of the disc is lit (0..1) and whether it is waxing. */
export function moonPhase(day: number): { lit: number; waxing: boolean } {
  const age = Math.min(Math.max(day - 0.5, 0), 29.53);
  return { lit: (1 - Math.cos((2 * Math.PI * age) / 29.53)) / 2, waxing: age < 14.77 };
}

export type TimelineFilter = 'all' | 'fast' | 'event' | 'season';
export type MonthGroup = { id: string; hijriMonth: number; hijriYear: number; items: TimelineItem[] };

const FAST_IDS = new Set(['ev_ashura', 'ev_shawwal6', 'ev_arafah', 'fast_whiteDays']);
const kindOf = (id: string): Exclude<TimelineFilter, 'all'> =>
  FAST_IDS.has(id) ? 'fast' : id.startsWith('season_') || id === 'ev_ramadan' || id === 'ev_last10' ? 'season' : 'event';

/**
 * «Coming up» grouped by Hijri month for the list with its filter chips (D150): الكل · صيام · مناسبات · مواسم.
 * One line per kind, as `timeline` gives it; months keep their order.
 */
export function timelineByMonth(from: string, shift = 0, filter: TimelineFilter = 'all', days = 366): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const item of timeline(from, Infinity, shift, days)) {
    if (filter !== 'all' && kindOf(item.id) !== filter) continue;
    const h = dayInfo(item.date, shift)?.hijri;
    if (!h) continue;
    const id = `${h.year}-${h.month}`;
    let g = groups[groups.length - 1];
    if (!g || g.id !== id) {
      g = { id, hijriMonth: h.month, hijriYear: h.year, items: [] };
      groups.push(g);
    }
    g.items.push(item);
  }
  return groups;
}

/** The i18n key that names a day (its first occasion, else its first fast, else its season, else null). */
export function dayNameKey(info: DayInfo): string | null {
  if (info.events.length) return `calendar.ev_${info.events[0]}`;
  if (info.fastIds.length) return `calendar.fast_${info.fastIds[0]}`;
  if (info.season) return `calendar.season_${info.season}`;
  if (info.sunnah.includes('fridayKahf')) return 'calendar.fridayName';
  return null;
}

/** Single days chosen with «ذكّرني» (D150): only future days, once each, in order. */
export const pruneDays = (days: string[], today: string): string[] => [...new Set(days)].filter((d) => d > today).sort();
