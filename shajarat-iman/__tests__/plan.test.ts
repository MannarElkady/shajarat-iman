import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { anchorInstant, AT_TIME, isCueKey, isInWindow, isPlanComplete, suggestFocus } from '@/features/habit/anchors';
import { DEFAULT_SOUND, soundFor, type SoundSettings } from '@/features/habit/sound';
import { parseCalendar } from '@/features/prayer/aladhan';
import { findDay, windowEnd } from '@/features/prayer/times';
import { buildCardPlan } from '@/notifications/schedule';

const days = [...parseCalendar(cairo11 as never), ...parseCalendar(cairo12 as never)];
const day = findDay(days, '2026-11-28')!;
const MIN = 60_000;
const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

describe('focus (F01 screen 3, D64)', () => {
  it('every prayer the user already prays is focus, in prayer order; none → Maghrib', () => {
    expect(suggestFocus([])).toEqual(['maghrib']);
    expect(suggestFocus(['asr'])).toEqual(['asr']);
    expect(suggestFocus(['isha', 'fajr', 'maghrib'])).toEqual(['fajr', 'maghrib', 'isha']);
    expect(suggestFocus(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])).toHaveLength(5);
  });
});

describe('plan validity (D65)', () => {
  it('needs a cue and a time inside the window', () => {
    const inside = hhmm(day.isha + 60 * MIN);
    expect(isPlanComplete(day, 'isha', 'dinner', inside)).toBe(true);
    expect(isPlanComplete(day, 'isha', 'dinner', null)).toBe(false);
    expect(isPlanComplete(day, 'isha', '   ', inside)).toBe(false);
    // «كل الصلوات في وقتها» (D134): complete with no time at all.
    expect(isPlanComplete(day, 'isha', AT_TIME, null)).toBe(true);
    expect(isCueKey(AT_TIME)).toBe(true);
    expect(isPlanComplete(day, 'isha', null, inside)).toBe(false);
    expect(isPlanComplete(day, 'isha', 'dinner', hhmm(day.isha - 30 * MIN))).toBe(false);
  });
});

describe('anchor time (D33)', () => {
  it('accepts a time inside the window and rejects one outside', () => {
    expect(isInWindow(day, 'isha', hhmm(day.isha + 60 * MIN))).toBe(true);
    expect(isInWindow(day, 'isha', hhmm(day.isha - 30 * MIN))).toBe(false);
    expect(isInWindow(day, 'maghrib', hhmm(day.isha + 10 * MIN))).toBe(false); // after Maghrib ended
  });

  it('an Isha time after midnight belongs to the next calendar day', () => {
    expect(anchorInstant(day, 'isha', '00:10')).toBeGreaterThan(day.isha);
  });
});

describe('anchor-time card (F10)', () => {
  it('replaces the nearest re-ask, inside the window only', () => {
    const at = hhmm(day.isha + 45 * MIN);
    const plan = buildCardPlan(day.isha - MIN, days, { logged: new Set(), anchorTimes: { isha: at } });
    const isha = plan.filter((c) => c.key === '2026-11-28|isha');
    expect(isha.slice(0, 4).map((c) => c.kind)).toEqual(['adhan', 'reask', 'anchor', 'reask']);
    // One anchor card, and no re-ask within 10 min of it (it took the nearest one's place).
    expect(isha.filter((c) => c.kind === 'anchor')).toHaveLength(1);
    const anchor = isha.find((c) => c.kind === 'anchor')!;
    expect(anchor.atMs).toBe(anchorInstant(day, 'isha', at));
    expect(anchor.atMs).toBeLessThan(windowEnd(day, 'isha'));
  });

  it('is skipped when the time is outside the window', () => {
    const plan = buildCardPlan(day.dhuhr, days, { logged: new Set(), anchorTimes: { asr: hhmm(day.asr - 20 * MIN) } });
    expect(plan.some((c) => c.kind === 'anchor')).toBe(false);
  });
});

describe('adhan sound (F12)', () => {
  it('full by default for every prayer, Fajr included', () => {
    expect(soundFor('asr', DEFAULT_SOUND)).toEqual({ sound: 'full', customPath: null });
    expect(soundFor('fajr', DEFAULT_SOUND)).toEqual({ sound: 'full', customPath: null });
  });

  it('a picked file wins for its slot; silent / tone are kept', () => {
    const s: SoundSettings = { ...DEFAULT_SOUND, custom: { fajr: 'file:///fajr.mp3' }, per: { ...DEFAULT_SOUND.per, isha: 'silent' } };
    expect(soundFor('fajr', s)).toEqual({ sound: 'full', customPath: 'file:///fajr.mp3' });
    expect(soundFor('dhuhr', s)).toEqual({ sound: 'full', customPath: null });
    expect(soundFor('isha', s)).toEqual({ sound: 'silent', customPath: null });
  });
});
