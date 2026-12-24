import type { OverlayEntry } from '../modules/prayer-overlay';
import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { parseCalendar } from '@/features/prayer/aladhan';
import { VOICES } from '@/features/habit/voices';
import { currentCard } from '@/features/prayer/currentCard';
import { currentGentle } from '@/features/prayer/currentGentle';
import { fullAlarms, iosAnswer, iosSound, pickIos, iosContent } from '@/notifications/iosPrayer';
import { buildCardPlan } from '@/notifications/schedule';

jest.mock('expo-notifications', () => ({}));

declare const __dirname: string;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { existsSync } = require('fs') as { existsSync: (p: string) => boolean };

const days = [...parseCalendar(cairo11 as never), ...parseCalendar(cairo12 as never)];
const now = days[0].fajr - 60_000;
const entries = buildCardPlan(now, days, { logged: new Set(), quietDays: 30 }).map((c) => ({
  ...c,
  rtl: true,
  prayedStatus: 'prayed' as const,
  s: {} as Record<string, string>,
}));
const entry = (kind: (typeof entries)[number]['kind'], s: Record<string, string> = {}) => ({ ...entries[0], kind, s });

describe('iPhone prayer notifications', () => {
  it('stays within the free places and keeps one for the reminder', () => {
    const { chosen, keepAt } = pickIos(entries, 56);
    expect(chosen).toHaveLength(55);
    expect(chosen.filter((e) => e.kind === 'adhan')).toHaveLength(30);
    expect(chosen.filter((e) => e.kind === 'reask').length).toBeGreaterThan(0);
    const last = Math.max(...chosen.filter((e) => e.kind === 'adhan').map((e) => e.atMs));
    expect(keepAt!).toBeGreaterThan(now);
    expect(keepAt!).toBeLessThan(last);
  });
  it('puts adhans first when places are few', () => {
    expect(pickIos(entries, 11).chosen.every((e) => e.kind === 'adhan')).toBe(true);
    expect(pickIos(entries, 0)).toEqual({ chosen: [], keepAt: null });
  });
  it('every sound it can name is bundled', () => {
    const sounds = ['full', 'short', 'tone', ...VOICES.map((v) => `voice:${v.id}`)].map((sound) => iosSound(entry('adhan', { sound })));
    for (const file of [...sounds, iosSound(entry('reask'))]) expect(existsSync(`${__dirname}/../assets/ios-sounds/${file}`)).toBe(true);
    expect(iosSound(entry('adhan', { sound: 'silent' }))).toBe(false);
  });
  it('rings the whole adhan as an alarm only for the full recordings', () => {
    const files = ['full', ...VOICES.map((v) => `voice:${v.id}`)].map((sound) => fullAlarms([entry('adhan', { sound })])[0].request.sound);
    for (const file of files) expect(existsSync(`${__dirname}/../assets/ios-sounds/${file}`)).toBe(true);
    for (const sound of ['short', 'tone', 'silent']) expect(fullAlarms([entry('adhan', { sound })])).toEqual([]);
    expect(fullAlarms([entry('followup')])).toEqual([]);
  });
  it('records «صليت» and qada, not «later» or a plain tap', () => {
    const data = { kind: 'prayer', date: '2026-11-01', prayer: 'asr', prayedStatus: 'late', windowEndMs: 100 };
    expect(iosAnswer('prayed', data, 50)).toMatchObject({ date: '2026-11-01', prayer: 'asr', status: 'late', source: 'notification' });
    expect(iosAnswer('qada', data, 500)?.status).toBe('qada_pending');
    expect(iosAnswer('prayed', data, 500)).toBeNull();
    expect(iosAnswer('later', data, 50)).toBeNull();
    expect(iosAnswer('expo.modules.notifications.actions.DEFAULT', data, 50)).toBeNull();
  });
});

describe('the card inside the app', () => {
  const day = days[1];
  const at = (now: number, logged = new Set<string>()) => currentCard(now, days, { logged });

  it('shows the adhan card at the prayer time, then the newest card due', () => {
    expect(at(day.asr + 60_000).card).toMatchObject({ kind: 'adhan', prayer: 'asr', date: day.date });
    expect(at(day.asr + 25 * 60_000).card).toMatchObject({ kind: 'reask', prayer: 'asr' });
    expect(at(day.asr + 60_000).nextAt).toBeGreaterThan(day.asr + 60_000);
  });
  it('shows nothing for an answered prayer or after its time', () => {
    expect(at(day.asr + 60_000, new Set([`${day.date}|asr`])).card).toBeNull();
    expect(at(day.sunrise + 60_000).card).toBeNull();
  });
});

describe('the gentle cards on iPhone', () => {
  const entry = (kind: OverlayEntry['kind'], atMs: number, s: Record<string, string> = {}): OverlayEntry => ({ id: `${kind}|${atMs}`, key: 'k', date: '2026-12-25', prayer: 'asr', kind, atMs, windowEndMs: atMs + 3_600_000, rtl: true, prayedStatus: 'prayed', s });

  it('keeps azkar ahead of the frequent tasbeeh in the notification places', () => {
    const many = Array.from({ length: 40 }, (_, i) => entry('tasbeeh', 1000 + i));
    const { chosen } = pickIos([...many, entry('azkar', 999_999)], 64);
    expect(chosen).toHaveLength(12);
    expect(chosen.filter((e) => e.kind === 'azkar')).toHaveLength(1);
  });
  it('gives the Quran story a title, and names a missing prayer first', () => {
    const s = { quranTitle: 'T', quranBody: 'B', storyGateTitle: 'G', storyNeed: '[]' };
    expect(iosContent(entry('quran', 1, s))).toMatchObject({ title: 'T', body: 'B', data: { url: '/tonight' } });
    expect(iosContent(entry('quran', 1, { ...s, storyNeed: '[{"text":"N"}]' }))).toMatchObject({ title: 'G', body: 'N', data: { url: '/makeup' } });
  });
  it('shows the open card inside the app, once', () => {
    const list = [entry('hadith', 1000), entry('azkar', 2000), entry('tasbeeh', 3000, { holdSec: '10' })];
    expect(currentGentle(5000, list, () => false).entry?.kind).toBe('tasbeeh');
    expect(currentGentle(20_000, list, () => false).entry?.kind).toBe('azkar');
    expect(currentGentle(20_000, list, (id) => id.startsWith('azkar')).entry?.kind).toBe('hadith');
    expect(currentGentle(500, list, () => false)).toEqual({ entry: null, nextAt: 1000 });
  });
});
