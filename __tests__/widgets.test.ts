import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { toRecords, type DayRecord } from '@/features/habit/ladder';
import { parseCalendar } from '@/features/prayer/aladhan';
import { anchorInstant } from '@/features/habit/anchors';
import { findDay } from '@/features/prayer/times';
import { buildWidgetData, untilText } from '@/features/widgets/widgetData';

const days = parseCalendar(cairo12 as never);
const labels = { after: 'بعد', open: 'افتح التطبيق', stale: 'حدّث', next: 'الصلاة القادمة', left: ['', '', '', '', '', ''], until: { min: ['m1', 'm2', 'm%N%', 'M%N%'], over: ['h1', 'h2', 'h%N%', 'H%N%'] }, target: 'هدف اليوم {{done}} من {{total}}' };
const build = (today: string, recs: DayRecord[] = [], jumuahTime: string | null = null, paused = false) =>
  buildWidgetData({
    days,
    today,
    records: toRecords(recs),
    awake: ['dhuhr', 'maghrib', 'isha'],
    rtl: true,
    digits: '٠١٢٣٤٥٦٧٨٩',
    jumuahTime,
    trackingStartMs: 0,
    isPaused: () => paused,
    name: (p) => `n:${p}`,
    clock: (ms) => `c:${ms}`,
    header: (d) => `h:${d.date}`,
    labels,
  });

describe('widget data (D98)', () => {
  it('30 days from today, five prayers each', () => {
    const w = build('2026-12-01');
    expect(w.days).toHaveLength(30);
    expect(w.days.slice(0, 3).map((d) => d.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(w.days[0].prayers.map((p) => p.key.split('|')[1])).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(w.days[0].header).toBe('h:2026-12-01');
  });
  it('still has a next prayer 4 and 29 days after the app was last opened', () => {
    const all = build('2026-12-01').days.flatMap((d) => d.prayers);
    for (const later of [3, 28]) {
      const now = days[later].dhuhr;
      expect(all.some((p) => p.atMs > now)).toBe(true);
    }
  });
  it('sends all it has when fewer days are saved', () => {
    expect(build('2026-12-29').days.map((d) => d.date)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31']);
  });
  it('states come from the records', () => {
    const w = build('2026-12-01', [
      { date: '2026-12-01', prayer: 'fajr', status: 'qada_pending' },
      { date: '2026-12-01', prayer: 'dhuhr', status: 'prayed' },
      { date: '2026-12-01', prayer: 'asr', status: 'qada_pending', qadaDoneOn: '2026-12-01' },
    ]);
    expect(w.days[0].prayers.map((p) => p.state)).toEqual(['qada', 'done', 'rev', '', '']);
    expect(w.days[0].prayers[2].revCounts).toBe(true);
    expect(w.days[0].prayers.map((p) => p.awake)).toEqual([false, true, false, true, true]);
  });
  it('Friday Dhuhr is Jumu\'ah at the mosque time, Dhuhr after it ends (no qada for Jumu\'ah)', () => {
    const fri = findDay(days, '2026-12-04')!;
    const p = build('2026-12-04', [], '13:15').days[0].prayers[1];
    expect(p.name).toBe('n:jumuah');
    expect(p.atMs).toBe(anchorInstant(fri, 'dhuhr', '13:15'));
    expect(p.altName).toBe('n:dhuhr');
    expect(p.altFromMs).toBeGreaterThan(p.atMs);
    const missed = build('2026-12-04', [{ date: '2026-12-04', prayer: 'dhuhr', status: 'qada_pending' }]).days[0].prayers[1];
    expect(missed.name).toBe('n:dhuhr');
    expect(missed.altName).toBeUndefined();
  });
  it('paused days are not tracked', () => {
    expect(build('2026-12-01', [], null, true).days[0].prayers.every((p) => !p.tracked)).toBe(true);
  });
});

it('words the lock screen countdown: minutes in the last hour, before that more than N hours', () => {
  const data = { labels, digits: '0123456789' };
  const min = 60_000;
  expect(untilText(data, 1)).toBe('m1');
  expect(untilText(data, 2 * min)).toBe('m2');
  expect(untilText(data, 17 * min + 1)).toBe('M18');
  expect(untilText(data, 60 * min)).toBe('M60');
  expect(untilText(data, 61 * min)).toBe('h1');
  expect(untilText(data, 121 * min)).toBe('h2');
  expect(untilText(data, 200 * min)).toBe('h3');
  expect(untilText({ labels, digits: '٠١٢٣٤٥٦٧٨٩' }, 5 * min)).toBe('m٥');
});
