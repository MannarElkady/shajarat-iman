import { toRecords, type DayRecord } from '@/features/habit/ladder';
import { SURAHS, JUZ_STARTS } from '@/features/quran/content';
import { juzSizes, TOTAL_AYAT } from '@/features/quran/mushaf';
import { parseMilestone } from '@/features/rewards/memories';
import { findMilestones, petalDays, type Facts } from '@/features/rewards/milestones';

const SIZES = juzSizes(SURAHS.map((s) => s.ayahs), JUZ_STARTS);
const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const at = (i: number) => new Date(`${day(i)}T12:00:00`).getTime();
const base: Facts = { deeds: [], awake: ['maghrib', 'isha'], records: toRecords([]), revealed: [], seen: [], juzStarts: JUZ_STARTS, juzSizes: SIZES };
const ids = (f: Facts) => findMilestones(f).map((m) => m.id);
const rec = (i: number, prayer: 'maghrib' | 'isha'): DayRecord => ({ date: day(i), prayer, status: 'prayed' });

describe('fruit found from the history', () => {
  it('first leaf takes the date of the first deed; every hundredth prayer is a fruit', () => {
    const one = findMilestones({ ...base, deeds: [{ date: day(3), at: at(3) }] });
    expect(one).toEqual([{ id: 'first_leaf', at: at(3), date: day(3), attachedTo: undefined }]);
    const hundred = Array.from({ length: 100 }, (_, i) => ({ date: day(i), at: at(i) }));
    expect(ids({ ...base, deeds: hundred })).toContain('prayers_100');
    expect(ids({ ...base, deeds: hundred.slice(0, 99) })).not.toContain('prayers_100');
    expect(findMilestones({ ...base, deeds: hundred }).find((m) => m.id === 'prayers_100')?.at).toBe(at(99));
  });

  it('first full day and the steady week', () => {
    const records = toRecords([rec(0, 'maghrib'), rec(2, 'maghrib'), rec(2, 'isha')]);
    const deeds = [0, 2].map((i) => ({ date: day(i), at: at(i) }));
    const found = findMilestones({ ...base, deeds, records });
    expect(found.find((m) => m.id === 'first_full_day')?.date).toBe(day(2));
    expect(ids({ ...base, deeds, records })).not.toContain('steady_week');

    const week = [0, 1, 2, 3, 4].flatMap((i) => [rec(i, 'maghrib'), rec(i, 'isha')]);
    const steady = findMilestones({ ...base, deeds: [0, 1, 2, 3, 4].map((i) => ({ date: day(i), at: at(i) })), records: toRecords(week) });
    expect(steady.find((m) => m.id === 'steady_week')?.date).toBe(day(4));
  });

  it('Quran sessions and finished stories hang by their blossom', () => {
    const revealed = Array.from({ length: 6 }, (_, i) => ({ unitId: `u${i}`, part: 1, at: at(i), lastOfUnit: i === 5 }));
    const found = findMilestones({ ...base, revealed });
    expect(found.map((m) => m.id)).toEqual(expect.arrayContaining(['quran_1', 'quran_5', 'story_u5']));
    expect(found.find((m) => m.id === 'quran_5')?.attachedTo).toBe('blossom:u4:1');
    expect(found.find((m) => m.id === 'story_u5')?.attachedTo).toBe('blossom:u5:1');
    expect(ids({ ...base, revealed: revealed.slice(0, 4) })).not.toContain('quran_5');
  });

  it('a whole juz is a fruit with the latest moment; a second khatma is its own; a full khatma too', () => {
    const juz30: Facts['seen'] = [];
    SURAHS.forEach((s, i) => {
      for (let a = 1; a <= s.ayahs; a++) {
        const next = JUZ_STARTS[29];
        if (i + 1 > next.surah || (i + 1 === next.surah && a >= next.ayah)) juz30.push({ khatma: 1, key: `${i + 1}:${a}`, at: at(a % 7) });
      }
    });
    const found = findMilestones({ ...base, seen: juz30 });
    expect(found.map((m) => m.id)).toEqual(['juz_30']);
    expect(found[0].at).toBe(at(6));
    expect(ids({ ...base, seen: juz30.slice(1) })).toEqual([]);
    expect(ids({ ...base, seen: juz30.map((s) => ({ ...s, khatma: 2 })) })).toEqual(['juz_30_k2']);

    const all: Facts['seen'] = [];
    SURAHS.forEach((s, i) => {
      for (let a = 1; a <= s.ayahs; a++) all.push({ khatma: 1, key: `${i + 1}:${a}`, at: at(1) });
    });
    expect(all).toHaveLength(TOTAL_AYAT);
    const full = ids({ ...base, seen: all });
    expect(full).toContain('khatma_1');
    expect(full.filter((i) => i.startsWith('juz_'))).toHaveLength(30);
  });

  it('is idempotent: the same history gives the same fruit', () => {
    const deeds = [{ date: day(0), at: at(0) }];
    expect(findMilestones({ ...base, deeds })).toEqual(findMilestones({ ...base, deeds }));
  });
});

describe('free-reading days (petals)', () => {
  const rows = (n: number, source: string, i = 0) => Array.from({ length: n }, () => ({ source, at: at(i) }));
  it('needs 10 new ayat read in the mushaf in one day', () => {
    expect(petalDays(rows(9, 'mushaf'))).toEqual([]);
    expect(petalDays(rows(10, 'mushaf', 4))).toEqual([day(4)]);
    expect(petalDays(rows(10, 'journey'))).toEqual([]);
    expect(petalDays([...rows(10, 'mushaf', 5), ...rows(12, 'mushaf', 2)])).toEqual([day(2), day(5)]);
  });
});

describe('memory ids', () => {
  it('parses every kind of fruit id, and nothing else', () => {
    expect(parseMilestone('first_leaf')).toEqual({ kind: 'first_leaf' });
    expect(parseMilestone('quran_25')).toEqual({ kind: 'quran', n: 25 });
    expect(parseMilestone('story_yusuf')).toEqual({ kind: 'story', unitId: 'yusuf' });
    expect(parseMilestone('ladder_dhuhr')).toEqual({ kind: 'ladder', prayer: 'dhuhr' });
    expect(parseMilestone('prayers_300')).toEqual({ kind: 'prayers', n: 300 });
    expect(parseMilestone('juz_3')).toEqual({ kind: 'juz', n: 3, khatma: 1 });
    expect(parseMilestone('juz_3_k2')).toEqual({ kind: 'juz', n: 3, khatma: 2 });
    expect(parseMilestone('khatma_2')).toEqual({ kind: 'khatma', n: 2 });
    expect(parseMilestone('petals:2026-01-01')).toBeNull();
    expect(parseMilestone('ladder_sunrise')).toBeNull();
  });
});
