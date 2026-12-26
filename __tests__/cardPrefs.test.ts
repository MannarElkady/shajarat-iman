jest.mock('@/db/settingsRepo', () => ({ getSetting: jest.fn((_k: string, f: unknown) => f), setSetting: jest.fn() }));

import type { OverlayEntry } from '../modules/prayer-overlay';
import { DEFAULT_CARD_PREFS, sanitizeCardPrefs, soundOf, withCardPrefs } from '@/features/prayer/cardPrefs';
import type { DayTimes } from '@/features/prayer/types';
import { initI18n } from '@/i18n';
import { iosContent, iosSound, soundFile } from '@/notifications/iosPrayer';
import { liveNextEntries, liveSteps } from '@/notifications/liveNext';

declare const __dirname: string;
const { readFileSync } = require('fs') as { readFileSync: (path: string, enc: 'utf8') => string };

const entry = (kind: OverlayEntry['kind'], s: Record<string, string> = {}): OverlayEntry => ({ id: kind, key: kind, date: '2026-12-10', prayer: 'asr', kind, atMs: 1, windowEndMs: 2, rtl: true, prayedStatus: 'prayed', s });

describe('the card choices', () => {
  it('by default are what the app did before', () => {
    const d = DEFAULT_CARD_PREFS;
    expect(sanitizeCardPrefs(undefined)).toEqual(d);
    expect(sanitizeCardPrefs({ volume: 'loud', tone: 'x', live: { leadMin: 7, prayers: [] } })).toEqual(d);
    expect(soundOf(entry('reask'), d)).toBe('chime');
    expect(soundOf(entry('anchor'), d)).toBe('chime');
    expect(soundOf(entry('followup'), d)).toBe('chime');
    expect(soundOf(entry('followup', { followSound: 'vibrate' }), d)).toBe('vibrate');
    for (const k of ['nafl', 'azkar', 'hadith', 'excused'] as const) expect(soundOf(entry(k), d)).toBe('silent');
    expect(soundOf(entry('adhan'), d)).toBeNull();
  });
  it('keeps only known values', () => {
    const p = sanitizeCardPrefs({ show: { reask: 'notification', tasbeeh: 'notification', nothing: 'x' }, sound: { plan: 'silent', adhan: 'chime' }, volume: 3, live: { leadMin: 60, prayers: ['isha', 'sunrise', 'fajr'] } });
    expect(p.show).toEqual({ reask: 'notification' });
    expect(p.sound).toEqual({ plan: 'silent' });
    expect(p.volume).toBe(1);
    expect(p.live).toEqual({ leadMin: 60, prayers: ['fajr', 'isha'] });
    // «my own file» without a file is the app's chime.
    expect(sanitizeCardPrefs({ tone: 'own' }).tone).toBe('reminder');
    expect(sanitizeCardPrefs({ tone: 'own', tonePath: 'file:///a.mp3' }).tone).toBe('own');
  });
  it('sends the phone the common values, and nothing for notifications that are not cards', () => {
    const p = sanitizeCardPrefs({ show: { follow: 'notification' }, tone: 'own', tonePath: 'file:///a.mp3', volume: 0.5 });
    expect(withCardPrefs(entry('followup', { followSound: 'silent' }), p, 'quiet').s).toMatchObject({ show: 'notification', cardSound: 'silent', tone: 'reminder', tonePath: 'file:///a.mp3', chimeVolume: '0.5', quietChannel: 'quiet' });
    expect(withCardPrefs(entry('adhan'), p, 'quiet').s.cardSound).toBeUndefined();
    for (const k of ['quran', 'friday', 'mute', 'live'] as const) expect(withCardPrefs(entry(k), p, 'quiet')).toEqual(entry(k));
  });
  it('sounds the same choice on an iPhone', () => {
    expect(iosSound(entry('reask', { cardSound: 'chime', tone: 'tone' }))).toBe('ios_tone.wav');
    expect(iosSound(entry('reask', { cardSound: 'silent' }))).toBe(false);
    expect(iosSound(entry('anchor', { cardSound: 'vibrate' }))).toBe(false);
    expect(iosContent(entry('nafl', { cardSound: 'chime', naflSound: 'chime' })).sound).toBe('ios_reminder.wav');
    expect(soundFile('reminder')).toBe('ios_reminder.wav');
  });
});

describe('when the next prayer shows', () => {
  beforeAll(() => initI18n('ar'));
  const at = (hm: string) => new Date(`2026-12-10T${hm}:00`).getTime();
  const days = [{ date: '2026-12-10', fajr: at('05:00'), sunrise: at('06:30'), dhuhr: at('12:00'), asr: at('15:00'), maghrib: at('17:00'), isha: at('18:30') } as DayTimes];
  it('starts the chosen time before, for the chosen prayers only', () => {
    const out = liveNextEntries(at('13:00'), days, true, 'ar', 'arab', { leadMin: 45, prayers: ['asr', 'isha'] });
    expect(out.map((e) => e.prayer)).toEqual(['asr', 'isha']);
    expect(out[0]).toMatchObject({ atMs: at('14:15'), windowEndMs: at('15:00') });
    expect(out[0].s).toMatchObject({ leadMin: '45', left45_ar: 'أقل من ٤٥ دقيقة', left30_ar: 'أقل من ٣٠ دقيقة', left10_ar: 'أقل من ١٠ دقائق' });
    expect(out[0].s.left60_ar).toBeUndefined();
  });
  it('has a text for every step the phone will ask for', () => {
    expect(liveSteps(15)).toEqual([15, 10, 5]);
    expect(liveSteps(30)).toEqual([30, 20, 10, 5]);
    expect(liveSteps(60)).toEqual([60, 45, 30, 20, 10, 5]);
    for (const leadMin of [15, 30, 45, 60] as const) {
      const [e] = liveNextEntries(at('13:00'), days, true, 'en', 'latn', { leadMin, prayers: ['asr'] });
      for (const n of liveSteps(leadMin)) expect(e.s[`left${n}_en`]).toContain(`${n}`);
    }
  });
});

it('the live notification keeps a white sign readable', () => {
  const kt = readFileSync(`${__dirname}/../modules/prayer-overlay/android/src/main/java/app/shajaratiman/prayeroverlay/Fallback.kt`, 'utf8');
  const colours = [...kt.matchAll(/Look\(R\.drawable\.ic_live_\w+, "(#[0-9A-F]{6})", "#[0-9A-F]{6}"\)/g)].map((m) => m[1]);
  expect(colours).toHaveLength(6); // the five prayers and the fallback
  const channel = (hex: string) => {
    const v = parseInt(hex, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (c: string) => 0.2126 * channel(c.slice(1, 3)) + 0.7152 * channel(c.slice(3, 5)) + 0.0722 * channel(c.slice(5, 7));
  for (const c of colours) expect(1.05 / (luminance(c) + 0.05)).toBeGreaterThanOrEqual(4.5);
});
