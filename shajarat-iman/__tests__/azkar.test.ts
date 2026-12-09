import { azkarSlots, DEFAULT_AZKAR, DEFAULT_TASBEEH, tasbeehSlots } from '@/features/azkar/azkar';
import type { DayTimes } from '@/features/prayer/types';

const h = (hh: number, mm = 0, d = 3) => new Date(2026, 11, d, hh, mm).getTime();
const day = (d: number): DayTimes =>
  ({
    date: `2026-12-0${d}`,
    fajr: h(5, 0, d),
    sunrise: h(6, 30, d),
    dhuhr: h(12, 0, d),
    asr: h(15, 0, d),
    maghrib: h(18, 0, d),
    isha: h(19, 30, d),
    midnight: h(23, 0, d),
    hijri: { day: 1, month: 1, year: 1448 },
  }) as DayTimes;
const days = [day(3), day(4), day(5)];
const now = h(0, 1, 3);

describe('azkar cards', () => {
  it('morning = fajr + 30, evening = asr + 30, open for 3 h', () => {
    const s = azkarSlots(now, days, DEFAULT_AZKAR);
    expect(s).toHaveLength(6);
    expect(s[0]).toMatchObject({ key: '2026-12-03|azkar_morning', atMs: h(5, 30), windowEndMs: h(8, 30) });
    expect(s[1]).toMatchObject({ key: '2026-12-03|azkar_evening', atMs: h(15, 30) });
  });
  it('off, past and far slots are dropped', () => {
    expect(azkarSlots(now, days, { ...DEFAULT_AZKAR, morning: { on: false, offsetMin: 30 } }).every((x) => x.time === 'evening')).toBe(true);
    expect(azkarSlots(h(6), [day(3)], DEFAULT_AZKAR).map((x) => x.time)).toEqual(['evening']);
  });
});

describe('tasbeeh whispers', () => {
  const on = { ...DEFAULT_TASBEEH, on: true };
  const all = ['t1', 't2', 't3'];
  it('is empty when off', () => expect(tasbeehSlots(now, days, DEFAULT_TASBEEH, all)).toEqual([]));
  it('every 2 h from 08:00 to 22:00 skips slots within 15 min of a prayer', () => {
    const s = tasbeehSlots(now, [day(3)], on, all);
    // 08,10,12,14,16,18,20 → 12:00 is dhuhr, 18:00 is maghrib: both dropped
    expect(s.map((x) => new Date(x.atMs).getHours())).toEqual([8, 10, 14, 16, 20]);
    expect(s[0].windowEndMs).toBe(s[0].atMs + 10 * 60_000);
  });
  it('rotates the phrases and uses all when none are chosen', () => {
    const s = tasbeehSlots(now, [day(3)], on, all);
    // the slot's position in the day (08:00 = 0, 10:00 = 1, 14:00 = 3 …) picks the phrase
    expect(s.map((x) => x.phraseId)).toEqual(['t1', 't2', 't1', 't2', 't1']);
    expect(tasbeehSlots(now, [day(3)], { ...on, phrases: ['t5'] }, all).every((x) => x.phraseId === 't5')).toBe(true);
  });
  it('every 10 minutes gives many slots, still capped', () => {
    const s = tasbeehSlots(now, [day(3)], { ...on, everyMin: 10 }, all);
    expect(s.length).toBeGreaterThan(50);
    expect(s.length).toBeLessThanOrEqual(150);
  });
  it('caps the slots', () => {
    const many = [day(3), day(4), day(5)];
    expect(tasbeehSlots(now, many, { ...on, everyMin: 30, from: '00:10', to: '23:50' }, all).length).toBeLessThanOrEqual(150);
  });
});

describe('tasbeeh display time (D136)', () => {
  it('defaults to 10 s and travels to the native whisper', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { toTasbeehEntry } = require('@/notifications/azkar') as typeof import('@/notifications/azkar');
    expect(DEFAULT_TASBEEH.holdSec).toBe(10);
    const slot = { id: 'x', key: 'x', date: '2026-12-04', atMs: 1, windowEndMs: 2, phraseId: 'subhan' };
    expect(toTasbeehEntry(slot, { lang: 'ar' }).s.holdSec).toBe('10');
    expect(toTasbeehEntry(slot, { lang: 'en', holdSec: 30 }).s.holdSec).toBe('30');
    // An older saved setting without holdSec merges with the defaults (azkarRepo spreads DEFAULT_TASBEEH first).
    expect({ ...DEFAULT_TASBEEH, ...{ on: true, everyMin: 60 } }.holdSec).toBe(10);
  });
});

describe('azkar screen helpers (D138)', () => {
  it('opens on morning before noon and evening after', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { defaultAzkarTime } = require('@/features/azkar/azkar') as typeof import('@/features/azkar/azkar');
    expect(defaultAzkarTime(new Date(2026, 11, 4, 6, 0))).toBe('morning');
    expect(defaultAzkarTime(new Date(2026, 11, 4, 11, 59))).toBe('morning');
    expect(defaultAzkarTime(new Date(2026, 11, 4, 12, 0))).toBe('evening');
  });
  it('names Quran items by surah and ayah, and shows the three surahs apart', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { itemName, itemParts, MORNING } = require('@/features/azkar/text') as typeof import('@/features/azkar/text');
    const kursi = MORNING.find((i) => i.id === 'kursi')!;
    const three = MORNING.find((i) => i.id === 'muawwidhat')!;
    const named = (id: string) => (id === 'kursi' ? 'آية الكرسي' : null);
    expect(itemName(kursi, 'ar', 'arab', named)).toBe('آية الكرسي · البقرة ٢٥٥');
    expect(itemName(three, 'ar', 'arab', named)).toBe('الإخلاص · الفلق · الناس');
    expect(itemParts(three, 'ar')).toHaveLength(3);
    expect(itemName(MORNING.find((i) => i.id === 'bismillah')!, 'ar', 'arab', named)).toBeNull();
  });
});
