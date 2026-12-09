import { DEFAULT_REMINDERS, dayInfo, fastReminders, monthDays, upcoming } from '@/features/calendar/events';
import { hijriOf } from '@/lib/hijri';

const ok = hijriOf('2026-06-24')?.month === 1; // 1 Muharram 1448 = 2026-06-16 (device calendar must know it)
const d = ok ? it : it.skip;

describe('Islamic calendar', () => {
  d('marks Ashura and its eve as fasts to remind', () => {
    const a = dayInfo('2026-06-25');
    expect(a?.hijri).toMatchObject({ month: 1, day: 10 });
    expect(a?.events).toContain('ashura');
    expect(a?.fast).toBe('recommended');
    expect(dayInfo('2026-06-24')?.events).toContain('ashura9');
  });
  d('Eid days are forbidden fasts with no reminder ids', () => {
    const eid = upcoming('2027-03-08', 3).find((x) => x.events.includes('eidFitr'));
    if (eid) {
      expect(eid.fast).toBe('forbidden');
      expect(eid.fastIds).toEqual([]);
    }
  });
  d('a month has 29 or 30 days starting on day 1', () => {
    const m = monthDays('2026-06-20');
    expect([29, 30]).toContain(m.length);
    expect(m[0].hijri.day).toBe(1);
  });
  d('reminders: the evening before an enabled fast, none for disabled kinds', () => {
    const r = fastReminders('2026-06-20', new Date(2026, 5, 20, 8, 0).getTime(), DEFAULT_REMINDERS);
    expect(r.some((x) => x.fastDate === '2026-06-25')).toBe(true);
    const off = fastReminders('2026-06-20', new Date(2026, 5, 20, 8, 0).getTime(), { ...DEFAULT_REMINDERS, ashura: false });
    expect(off.some((x) => x.fastDate === '2026-06-25')).toBe(false);
    expect(r.every((x) => x.atMs > new Date(2026, 5, 20, 8, 0).getTime())).toBe(true);
  });
  it('shift moves the calendar by a day', () => {
    expect(dayInfo('2026-06-25', 1)?.events ?? []).not.toContain('ashura');
  });
});

// D149: seasons, Sunnah days, the forbidden pre-Ramadan days and the new occasion reminders.
import { moonPhase, occasionReminders, timeline } from '@/features/calendar/events';

const findDay = (from: string, month: number, day: number): string | null => {
  const base = new Date(`${from}T12:00:00`);
  for (let i = 0; i < 420; i++) {
    const k = new Date(base.getTime() + i * 86_400_000);
    const key = `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, '0')}-${String(k.getDate()).padStart(2, '0')}`;
    const h = hijriOf(key);
    if (h && h.month === month && h.day === day) return key;
  }
  return null;
};
const nextDay = (k: string) => {
  const x = new Date(new Date(`${k}T12:00:00`).getTime() + 86_400_000);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

describe('Islamic calendar: occasions, Sunnah and reminders (D149)', () => {
  d('Ramadan: the last ten nights, odd nights and the Night of Power', () => {
    const r21 = findDay('2026-12-01', 9, 21);
    const r23 = findDay('2026-12-01', 9, 23);
    const r27 = findDay('2026-12-01', 9, 27);
    expect(dayInfo(r21!)?.events).toContain('last10');
    expect(dayInfo(r21!)?.season).toBe('last10');
    expect(dayInfo(r23!)?.events).toContain('oddNight');
    expect(dayInfo(r27!)?.events).toContain('qadr');
    expect(dayInfo(r27!)?.sunnah).toContain('qadrDua');
    expect(dayInfo(findDay('2026-12-01', 9, 17)!)?.events).toContain('badr');
  });
  d('the last day of Ramadan is Eid eve (zakat, takbeer) and the day after is Eid', () => {
    const eid = findDay('2026-12-01', 10, 1)!;
    const eve = dayInfo(new Date(new Date(`${eid}T12:00:00`).getTime() - 86_400_000).toISOString().slice(0, 10))!;
    expect(eve.events).toContain('eidEve');
    expect(eve.sunnah).toEqual(expect.arrayContaining(['zakat', 'eidTakbeerNight']));
    expect(dayInfo(eid)?.sunnah).toEqual(expect.arrayContaining(['eidDates', 'eidRoute']));
    expect(dayInfo(eid)?.fast).toBe('forbidden');
  });
  d('Dhul-Hijjah: ten days, Tarwiyah, Arafah, the Eid sunnah and the takbeer window', () => {
    const d1 = findDay('2027-04-01', 12, 1)!;
    expect(dayInfo(d1)?.season).toBe('tenDays');
    expect(dayInfo(d1)?.sunnah).toEqual(expect.arrayContaining(['qurbaniHair', 'takbeerTen']));
    expect(dayInfo(d1)?.fastIds).toContain('tenDays');
    expect(dayInfo(findDay('2027-04-01', 12, 8)!)?.events).toContain('tarwiyah');
    const adha = dayInfo(findDay('2027-04-01', 12, 10)!)!;
    expect(adha.fast).toBe('forbidden');
    expect(adha.sunnah).toEqual(expect.arrayContaining(['eidAdhaFast', 'eidRoute', 'qurbaniTime']));
    expect(dayInfo(findDay('2027-04-01', 12, 13)!)?.sunnah).toContain('takbeerMuqayyad');
  });
  d('the last two days of Sha\'ban are not for fasting; Friday gets its Sunnah and no single fast', () => {
    const r1 = findDay('2026-12-01', 9, 1)!;
    const lastShaban = new Date(new Date(`${r1}T12:00:00`).getTime() - 86_400_000).toISOString().slice(0, 10);
    expect(dayInfo(lastShaban)?.events).toContain('preRamadan');
    expect(dayInfo(lastShaban)?.fast).toBe('forbidden');
    const fri = dayInfo('2026-12-11')!; // a Friday
    expect(fri.sunnah).toEqual(expect.arrayContaining(['fridayKahf', 'fridayHour', 'fridayNoFast']));
  });
  d('the timeline lists each kind once and includes the sacred months and Ramadan', () => {
    const list = timeline('2026-12-07', 12);
    const ids = list.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('season_rajab');
    expect(ids.filter((x) => x === 'fast_whiteDays').length).toBeLessThanOrEqual(1);
    expect(timeline('2026-12-07', Infinity, 0, 366).some((x) => x.id === 'ev_ramadan')).toBe(true);
  });
  d('occasion reminders: the crescent evening, the eve of the last ten, odd nights, Eid eve, Arafah eve; off when disabled', () => {
    const now = new Date(2026, 11, 7, 8, 0).getTime();
    const all = occasionReminders('2026-12-07', now, DEFAULT_REMINDERS, 0, 420);
    const kinds = new Set(all.map((x) => x.kind));
    ['crescent', 'last10', 'witr', 'eidFitrEve', 'takbeerArafah', 'adhaEve', 'crescentQadah'].forEach((k) => expect(kinds.has(k as never)).toBe(true));
    expect(all.every((x) => x.atMs > now)).toBe(true);
    expect(occasionReminders('2026-12-07', now, { ...DEFAULT_REMINDERS, occasions: false }, 0, 420)).toEqual([]);
    // the evening of the 20th of Ramadan announces the 21st
    const r21 = findDay('2026-12-01', 9, 21)!;
    const eve = new Date(new Date(`${r21}T12:00:00`).getTime() - 86_400_000);
    const k = `${eve.getFullYear()}-${String(eve.getMonth() + 1).padStart(2, '0')}-${String(eve.getDate()).padStart(2, '0')}`;
    expect(all.some((x) => x.date === k && x.kind === 'last10')).toBe(true);
  });
  d('the ten days of Dhul-Hijjah give one reminder, the evening before the 1st', () => {
    const d1 = findDay('2027-04-01', 12, 1)!;
    const before = new Date(new Date(`${d1}T12:00:00`).getTime() - 20 * 86_400_000);
    const k = `${before.getFullYear()}-${String(before.getMonth() + 1).padStart(2, '0')}-${String(before.getDate()).padStart(2, '0')}`;
    const r = fastReminders(k, before.getTime(), DEFAULT_REMINDERS, 0, 40).filter((x) => x.ids.includes('tenDays'));
    expect(r).toHaveLength(1);
    expect(r[0].fastDate).toBe(d1);
  });
  it('the Moon grows and wanes through the month', () => {
    expect(moonPhase(1).lit).toBeLessThan(0.1);
    expect(moonPhase(15).lit).toBeGreaterThan(0.9);
    expect(moonPhase(5).waxing).toBe(true);
    expect(moonPhase(22).waxing).toBe(false);
    void nextDay;
  });
});

// D150: the month-grouped list with filters, and the single-day reminders.
import { dayNameKey, pruneDays, timelineByMonth } from '@/features/calendar/events';

describe('Islamic calendar: list groups and day reminders (D150)', () => {
  d('groups the year by Hijri month and filters by kind', () => {
    const all = timelineByMonth('2026-12-07', 0, 'all');
    expect(all.length).toBeGreaterThan(3);
    expect(all.every((g) => g.items.length > 0)).toBe(true);
    const months = all.map((g) => g.id);
    expect(new Set(months).size).toBe(months.length);
    const fast = timelineByMonth('2026-12-07', 0, 'fast').flatMap((g) => g.items.map((i) => i.id));
    expect(fast).toContain('fast_whiteDays');
    expect(fast).not.toContain('ev_ramadan');
    const season = timelineByMonth('2026-12-07', 0, 'season').flatMap((g) => g.items.map((i) => i.id));
    expect(season).toContain('season_rajab');
    expect(season).toContain('ev_ramadan');
    const event = timelineByMonth('2026-12-07', 0, 'event').flatMap((g) => g.items.map((i) => i.id));
    expect(event).toContain('ev_isra');
    expect(event).not.toContain('season_rajab');
  });
  d('names a day by its occasion, else its fast, else its season', () => {
    expect(dayNameKey(dayInfo(findDay('2026-12-01', 9, 17)!)!)).toBe('calendar.ev_badr');
    expect(dayNameKey(dayInfo(findDay('2026-12-01', 7, 3)!)!)).toBe('calendar.season_rajab');
  });
  it('keeps only future days, once each, sorted', () => {
    expect(pruneDays(['2026-12-20', '2026-12-05', '2026-12-20', '2026-12-10'], '2026-12-07')).toEqual(['2026-12-10', '2026-12-20']);
  });
});
