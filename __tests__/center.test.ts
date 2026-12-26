import { DEFAULT_AZKAR } from '@/features/azkar/azkar';
import { todaysPopups, type PopupInput } from '@/features/habit/center';
import type { DayTimes } from '@/features/prayer/types';

const at = (h: number, m = 0) => new Date(2026, 11, 26, h, m).getTime();
const day: DayTimes = { date: '2026-12-26', fajr: at(5), sunrise: at(6, 30), dhuhr: at(12), asr: at(15), maghrib: at(17), isha: at(19) } as DayTimes;

const input = (over: Partial<PopupInput> = {}): PopupInput => ({
  now: at(16),
  day,
  paused: false,
  azkar: DEFAULT_AZKAR,
  azkarDone: [],
  hadith: { on: true, time: '10:00' },
  askTime: '20:00',
  nafl: [],
  removed: [],
  ...over,
});

describe('«من اليوم»', () => {
  it('holds only what has come', () => {
    expect(todaysPopups(input({ now: at(4) })).tiles).toEqual([]);
    expect(todaysPopups(input({ now: at(11) })).tiles).toEqual(['azkar_morning', 'hadith']);
    expect(todaysPopups(input()).tiles).toEqual(['azkar_morning', 'azkar_evening', 'hadith']);
  });

  it('lets a finished, removed or switched-off one go', () => {
    expect(todaysPopups(input({ azkarDone: ['2026-12-26|morning'], removed: ['hadith'] })).tiles).toEqual(['azkar_evening']);
    const off = { ...DEFAULT_AZKAR, evening: { on: false, offsetMin: 30 } };
    expect(todaysPopups(input({ azkar: off, hadith: { on: false, time: '10:00' } })).tiles).toEqual(['azkar_morning']);
  });

  it('keeps Duha until it is prayed or its time ends', () => {
    const duha = { key: 'sunnah_duha' as const, from: at(7), to: at(11, 50), done: false };
    const tiles = (now: number, done = false) => todaysPopups(input({ now, nafl: [{ ...duha, done }], hadith: { on: false, time: '10:00' } })).tiles;
    expect(tiles(at(9))).toContain('sunnah_duha');
    expect(tiles(at(9), true)).not.toContain('sunnah_duha');
    expect(tiles(at(12, 30))).not.toContain('sunnah_duha');
  });

  it('asks only the daily question during «أيام العذر», from its time', () => {
    expect(todaysPopups(input({ paused: true }))).toEqual({ excusedAsk: false, tiles: [] });
    expect(todaysPopups(input({ paused: true, now: at(20, 5) }))).toEqual({ excusedAsk: true, tiles: [] });
    expect(todaysPopups(input({ paused: true, now: at(20, 5), removed: ['excused'] })).excusedAsk).toBe(false);
  });
});
