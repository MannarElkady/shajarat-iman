import { changesAt, iosLive, iosTimeline, IOS_WIDGETS, type Node } from '@/features/widgets/iosModel';
import { buildWidgetData, type WidgetData } from '@/features/widgets/widgetData';
import type { DayTimes } from '@/features/prayer/types';

const at = (date: string, time: string) => new Date(`${date}T${time}:00`).getTime();
const day = (date: string): DayTimes => ({
  date, hijri: { day: 1, month: 1, year: 1448 }, timezone: 'Africa/Cairo',
  fajr: at(date, '05:00'), sunrise: at(date, '06:30'), dhuhr: at(date, '12:00'), asr: at(date, '15:00'), maghrib: at(date, '17:00'), isha: at(date, '18:30'),
}) as unknown as DayTimes;

const data = (rtl = true, days = ['2026-12-23', '2026-12-24']): WidgetData =>
  buildWidgetData({
    days: days.map(day), today: days[0] ?? '2026-12-23', records: new Map(), awake: ['fajr'], rtl, digits: '0123456789', jumuahTime: null,
    trackingStartMs: 0, isPaused: () => false, name: (p) => p, clock: (ms) => new Date(ms).toTimeString().slice(0, 5), header: (d) => d.date,
    labels: { after: 'after', open: 'open', stale: 'stale', target: '%DONE%/%TOTAL%', next: 'next', left: ['0', '1', '2', '3', '4', '5'], until: { min: ['m1', 'm2', 'm%N%', 'M%N%'], over: ['h1', 'h2', 'h%N%', 'H%N%'] } },
  });

const all = (n: Node): Node[] => [n, ...('ch' in n ? n.ch.flatMap(all) : [])];
const words = (n: Node) => all(n).flatMap((x) => (x.t === 'img' && x.art.kind === 'words' ? [x.art.text] : []));
const timers = (n: Node) => all(n).flatMap((x) => (x.t === 'timer' ? [x.toMs] : []));

const NOW = at('2026-12-23', '13:00');

test('every widget counts down to the next prayer now and after each change', () => {
  for (const name of IOS_WIDGETS) {
    const [first] = iosTimeline(name, data(), NOW);
    if (name === 'Arches') expect(words(first.sys)).toContain('asr');
    else expect(timers(first.sys)).toContain(at('2026-12-23', '15:00'));
  }
  const times = changesAt(data(), NOW);
  expect(times[0]).toBe(NOW);
  expect(times).toContain(at('2026-12-23', '15:00'));
  expect(times).toContain(at('2026-12-23', '06:30') + 86_400_000);
});

test('the last entry and an empty list say to open the app', () => {
  const timeline = iosTimeline('Lantern', data(), NOW);
  expect(words(timeline[timeline.length - 1].sys)).toEqual(['stale']);
  expect(words(iosTimeline('DayTree', data(true, []), NOW)[0].sys)).toEqual(['open']);
});

test('a right-to-left row is reversed, because the widget reads left to right', () => {
  const names = (rtl: boolean) => words(iosTimeline('Branch', data(rtl), NOW)[0].sys).filter((w) => ['fajr', 'isha'].includes(w));
  expect(names(false)).toEqual(['fajr', 'isha']);
  expect(names(true)).toEqual(['isha', 'fajr']);
});

test('only the lantern and my tree have a lock screen look', () => {
  expect(IOS_WIDGETS.filter((n) => iosTimeline(n, data(), NOW)[0].lock)).toEqual(['Lantern', 'MyTree']);
});

test('the Live Activity names the next prayer and ends at its time', () => {
  const live = iosLive(data(), NOW)!;
  expect(live.toMs).toBe(at('2026-12-23', '15:00'));
  expect(words(live.banner)).toContain('asr · 15:00');
  expect(iosLive(data(true, []), NOW)).toBeNull();
});
