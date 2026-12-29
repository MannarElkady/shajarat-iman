import { DEFAULT_AZKAR } from '@/features/azkar/azkar';
import { DEFAULT_REMINDERS } from '@/features/calendar/events';
import { CENTER_ORDER, centerOrder, isNow, timedCards, type TimedInput } from '@/features/habit/center';
import type { DayTimes } from '@/features/prayer/types';
import { SCENES, type SceneKind } from '@/features/rewards/living/scenes';

// Saturday 26 December 2026; the 1st of January 2027 is a Friday.
const at = (h: number, m = 0, date = '2026-12-26') => {
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m).getTime();
};
const times = (date: string): DayTimes => ({ date, fajr: at(5, 0, date), sunrise: at(6, 30, date), dhuhr: at(12, 0, date), asr: at(15, 0, date), maghrib: at(17, 0, date), isha: at(19, 0, date) }) as DayTimes;

const input = (over: Partial<TimedInput> = {}): TimedInput => ({
  now: at(16),
  today: '2026-12-26',
  day: times('2026-12-26'),
  paused: false,
  azkar: DEFAULT_AZKAR,
  azkarDone: [],
  hadith: { on: true, time: '10:00' },
  askTime: '20:00',
  nafl: [],
  ramadan: false,
  suhoorMin: 30,
  mosque: null,
  jumuahAnswered: false,
  reminders: { ...DEFAULT_REMINDERS, occasions: false },
  shift: 0,
  myDays: [],
  removed: [],
  ...over,
});
const due = (over: Partial<TimedInput> = {}) => centerOrder(timedCards(input(over)).due);

describe('«ما ينتظرك»: the order', () => {
  it('has a place for every drawing, once', () => {
    expect([...CENTER_ORDER].sort()).toEqual(Object.keys(SCENES).sort());
  });

  it('puts what passes soon first', () => {
    expect(centerOrder({ backup: true, qada: true, iftar: true, hadith: true })).toEqual(['iftar', 'qada', 'hadith', 'backup']);
    expect((['iftar', 'duha', 'qada', 'backup'] as SceneKind[]).map(isNow)).toEqual([true, true, false, false]);
  });
});

describe('«ما ينتظرك»: the timed cards', () => {
  it('holds only what has come', () => {
    expect(due({ now: at(4) })).toEqual([]);
    expect(due({ now: at(11) })).toEqual(['azkarMorning', 'hadith']);
    expect(due()).toEqual(['azkarMorning', 'azkarEvening', 'hadith']);
  });

  it('lets a finished, removed or switched-off one go', () => {
    expect(due({ azkarDone: ['2026-12-26|morning'], removed: ['hadith'] })).toEqual(['azkarEvening']);
    const off = { ...DEFAULT_AZKAR, evening: { on: false, offsetMin: 30 } };
    expect(due({ azkar: off, hadith: { on: false, time: '10:00' } })).toEqual(['azkarMorning']);
  });

  it('keeps Duha until it is prayed or its time ends', () => {
    const duha = { key: 'sunnah_duha' as const, from: at(7), to: at(11, 50), done: false };
    const has = (now: number, done = false) => due({ now, nafl: [{ ...duha, done }] }).includes('duha');
    expect(has(at(9))).toBe(true);
    expect(has(at(9), true)).toBe(false);
    expect(has(at(12, 30))).toBe(false);
  });

  it('asks only the daily question during «أيام العذر», from its time', () => {
    expect(due({ paused: true })).toEqual([]);
    expect(due({ paused: true, now: at(20, 5) })).toEqual(['excused']);
    expect(due({ paused: true, now: at(20, 5), removed: ['excused'] })).toEqual([]);
  });

  it('brings suhoor only in Ramadan, in the minutes before Fajr', () => {
    expect(due({ now: at(4, 40), ramadan: true })).toContain('suhoor');
    expect(due({ now: at(4, 20), ramadan: true })).not.toContain('suhoor');
    expect(due({ now: at(5, 1), ramadan: true })).not.toContain('suhoor');
    expect(due({ now: at(4, 40) })).not.toContain('suhoor');
  });

  it('brings Jumu\'ah and the last hour on Fridays', () => {
    const date = '2027-01-01';
    const friday = (h: number, m = 0, over: Partial<TimedInput> = {}) => due({ now: at(h, m, date), today: date, day: times(date), ...over });
    const hourOn = { reminders: { ...DEFAULT_REMINDERS, occasions: false, fridayHour: true } };
    expect(friday(11, 30)).toContain('jumuah');
    expect(friday(11, 30, { jumuahAnswered: true })).not.toContain('jumuah');
    expect(friday(14)).not.toContain('jumuah');
    expect(friday(16, 30, hourOn)).toContain('fridayHour');
    expect(friday(16, 30)).not.toContain('fridayHour');
    expect(friday(17, 30, hourOn)).not.toContain('fridayHour');
    expect(due(hourOn)).not.toContain('jumuah');
  });

  it('brings tomorrow\'s fast and the night\'s occasion from the reminder hour', () => {
    // Sunday 27 December: Monday's fast is reminded that evening.
    const sunday = (h: number, over: Partial<TimedInput> = {}) => timedCards(input({ now: at(h, 30, '2026-12-27'), today: '2026-12-27', day: times('2026-12-27'), reminders: { ...DEFAULT_REMINDERS, monThu: true, occasions: false }, ...over }));
    expect(sunday(20).tomorrow).toBeNull();
    expect(sunday(21).tomorrow).toEqual({ date: '2026-12-28', ids: ['monThu'] });
    expect(sunday(21, { paused: true }).tomorrow).toBeNull();
    expect(sunday(21, { reminders: { ...DEFAULT_REMINDERS, occasions: false } }).tomorrow).toBeNull();
    expect(sunday(21, { reminders: { ...DEFAULT_REMINDERS, occasions: false }, myDays: ['2026-12-28'] }).tomorrow).toEqual({ date: '2026-12-28', ids: [] });
    expect(sunday(21, { removed: ['tomorrowFast'] }).due.tomorrowFast).toBe(false);
  });
});
