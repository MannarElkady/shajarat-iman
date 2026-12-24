/**
 * The iPhone widgets as data: the same rules and arrangement as the Android ones (`Widgets.kt`), worked out here
 * because a widget extension runs none of the app's code. One timeline entry per change (a prayer time, a window end,
 * midnight), each a small tree of rows, columns, pictures and the live countdown. Pictures are named by what they
 * show (`Art`); `iosArt.ts` paints each once. Pure, so it is tested.
 *
 * The widget extension reads left to right, so a right-to-left row is reversed here.
 */
import { localDayKey } from '@/lib/dates';

import type { WidgetData, WidgetDay, WidgetPrayer } from './widgetData';
import { untilText } from './widgetData';

export const IOS_WIDGETS = ['Lantern', 'DayTree', 'MyTree', 'Arches', 'Branch', 'Sky'] as const;
export type IosWidgetName = (typeof IOS_WIDGETS)[number];

export type Leaf = 'on' | 'now' | 'qada' | 'up';
export type Weight = 'regular' | 'semibold' | 'bold';

export type Art =
  | { kind: 'words'; text: string; size: number; weight: Weight; shadow: boolean }
  | { kind: 'emblem'; width: number; states: Leaf[]; magic: boolean }
  | { kind: 'mark'; state: Leaf }
  | { kind: 'branch'; width: number; states: Leaf[]; rtl: boolean }
  | { kind: 'sky'; phase: string; progress: number; states: Leaf[]; rtl: boolean }
  | { kind: 'arch'; index: number; look: 'on' | 'cur' | 'dim' }
  | { kind: 'night' }
  /** The lock screen's one-colour tree: a full leaf for each prayer prayed today. */
  | { kind: 'mono'; filled: number };

/** [dark, light] */
export type Tone = [string, string];

type Box = { gap?: number; align?: string; pad?: [number, number, number, number]; w?: number; fillW?: boolean; fillH?: boolean; pill?: boolean };

export type Node =
  | ({ t: 'row' | 'col' | 'stack'; ch: Node[] } & Box)
  /** `label` is what a screen reader says for a picture of words. `cover` stretches it over its place. */
  | { t: 'img'; art: Art; w?: number; h?: number; tint?: Tone; label?: string; cover?: boolean }
  | { t: 'sym'; name: string; size: number; color: Tone }
  | { t: 'timer'; fromMs: number; toMs: number; size: number; color: Tone }
  | { t: 'space' };

export type Entry = { atMs: number; bg: Art | null; sys: Node; lock?: Node };

const INK: Tone = ['#F6F3EA', '#1E3A2F'];
const SOFT: Tone = ['#C3CEC8', '#5E6F66'];
const FAINT: Tone = ['#8F9C95', '#8A978F'];
const GOLD: Tone = ['#F0CF85', '#8A6418'];
const LEAF: Tone = ['#8FD3AE', '#2F7D57'];
const PILL_INK: Tone = ['#14201B', '#14201B'];
const WHITE: Tone = ['#FFFFFF', '#FFFFFF'];
const BROWN: Tone = ['#3A2412', '#3A2412'];
const SUN_CD: Tone = ['#FFE7A8', '#FFE7A8'];
/** English widget text scale (D139). */
const EN_SCALE = 0.85;
/** The sun moves: the sky widget is redrawn this often for the first day. */
const SUN_STEP = 30 * 60_000;

type P = WidgetPrayer & { date: string; prayer: string };
export type State = 'done' | 'qada' | 'rev' | 'now' | 'past' | 'up';

export function prayersOf(data: WidgetData): P[] {
  return data.days
    .flatMap((d) => d.prayers.map((p) => ({ ...p, date: d.date, prayer: p.key.split('|')[1] })))
    .sort((a, b) => a.atMs - b.atMs);
}

export function stateOf(p: WidgetPrayer, now: number): State {
  if (p.state) return p.state;
  if (now >= p.endMs) return p.tracked ? 'qada' : 'past';
  return now >= p.atMs ? 'now' : 'up';
}

/** No qada for Jumu'ah (D92): unanswered after it, or made up, it is named Dhuhr. */
export function nameOf(p: WidgetPrayer, state: State, now: number) {
  return p.altName && (state === 'qada' || state === 'rev' || ((state === 'now' || state === 'past') && now >= (p.altFromMs ?? Infinity))) ? p.altName : p.name;
}

export function around(all: P[], now: number) {
  const next = all.find((p) => p.atMs > now);
  if (!next) return null;
  // Before the first saved prayer (after midnight) the last one was yesterday's Isha: about today's Isha − 24 h.
  let prev: P | undefined = all.filter((p) => p.atMs <= now).pop();
  if (!prev) {
    const isha = all.filter((p) => p.date === next.date).pop();
    if (isha) prev = { ...isha, atMs: isha.atMs - 86_400_000 };
  }
  const span = prev ? next.atMs - prev.atMs : 0;
  return { prev, next, progress: span > 0 ? Math.min(1, Math.max(0, (now - prev!.atMs) / span)) : 0 };
}

/** The highlighted prayer: the open one, else the next one today. */
const hot = (states: State[]) => (states.includes('now') ? states.indexOf('now') : states.indexOf('up'));

export function leaves(states: State[] | null): Leaf[] {
  if (!states) return ['up', 'up', 'up', 'up', 'up'];
  const h = hot(states);
  return states.map((s, i) => (s === 'done' || s === 'rev' ? 'on' : i === h ? 'now' : s === 'qada' ? 'qada' : 'up'));
}

type Today = { day: WidgetDay; states: State[] };

function todayOf(data: WidgetData, at: number): Today | null {
  const day = data.days.find((d) => d.date === localDayKey(new Date(at)));
  return day && day.prayers.length >= 5 ? { day, states: day.prayers.slice(0, 5).map((p) => stateOf(p, at)) } : null;
}

/** When something on a widget changes, from `now` to the last saved prayer. */
export function changesAt(data: WidgetData, now: number): number[] {
  const all = prayersOf(data);
  if (!all.length) return [];
  const last = all[all.length - 1].atMs;
  const times = [now];
  for (const p of all) times.push(p.atMs, p.endMs, p.altFromMs ?? 0);
  for (const d of data.days) times.push(new Date(`${d.date}T00:00:05`).getTime());
  return [...new Set(times.filter((t) => t >= now && t <= last))].sort((a, b) => a - b);
}

// ---------- building blocks ----------

function kit(data: WidgetData, at: number) {
  const k = data.rtl ? 1 : EN_SCALE;
  const words = (text: string, size: number, tint: Tone, weight: Weight = 'regular', shadow = false): Node => ({
    t: 'img', art: { kind: 'words', text, size: Math.round(size * k * 10) / 10, weight, shadow }, tint, label: text,
  });
  return {
    k,
    words,
    /** A row in reading order. */
    row: (ch: Node[], box: Box = {}): Node => ({ t: 'row', ch: data.rtl ? [...ch].reverse() : ch, ...box }),
    /** A column; its lines sit on the start side unless `align` says otherwise. */
    col: (ch: Node[], box: Box = {}): Node => ({ t: 'col', ch, align: data.rtl ? 'trailing' : 'leading', ...box }),
    stack: (ch: Node[], box: Box = {}): Node => ({ t: 'stack', ch, ...box }),
    space: (): Node => ({ t: 'space' }),
    timer: (toMs: number, size: number, color: Tone): Node => ({ t: 'timer', fromMs: at, toMs, size: size * k, color }),
    digits: (s: string) => (data.digits.length === 10 ? s.replace(/[0-9]/g, (c) => data.digits[Number(c)]) : s),
    start: data.rtl ? 'topTrailing' : 'topLeading',
    bottomStart: data.rtl ? 'bottomTrailing' : 'bottomLeading',
  };
}

type Kit = ReturnType<typeof kit>;

function emptyNode(u: Kit, label: string): Node {
  return { t: 'col', ch: [u.words(label, 13, SOFT)], align: 'center', fillW: true, fillH: true, pad: [12, 12, 12, 12] };
}

/** «١ من ٤» (✓ when met). */
function target(data: WidgetData, u: Kit, t: Today): Node | null {
  let done = 0;
  let total = 0;
  t.day.prayers.slice(0, 5).forEach((p, i) => {
    if (!p.awake) return;
    total++;
    if (t.states[i] === 'done' || (t.states[i] === 'rev' && p.revCounts)) done++;
  });
  if (!total) return null;
  const line = data.labels.target.replace('%DONE%', `${done}`).replace('%TOTAL%', `${total}`);
  return u.words(u.digits(line) + (done === total ? ' ✓' : ''), 10.5, GOLD);
}

const leftLine = (data: WidgetData, t: Today | null) => (t ? data.labels.left[t.states.filter((s) => s === 'up' || s === 'now').length] ?? '' : '');
const join = (...parts: string[]) => parts.filter(Boolean).join(' · ');

/** The five prayers with their times, for the wide lantern and sky, which have room a one-row widget has not. */
function five(u: Kit, t: Today, now: number, ink: Tone, soft: Tone, gold: Tone, shadow = false): Node {
  const states = leaves(t.states);
  return u.row(
    t.day.prayers.slice(0, 5).map((p, i) => ({
      t: 'col' as const,
      align: 'center',
      fillW: true,
      ch: [
        u.words(nameOf(p, t.states[i], now), 10.5, states[i] === 'now' ? gold : states[i] === 'on' ? ink : soft, states[i] === 'now' ? 'bold' : 'regular', shadow),
        u.words(p.time, 9.5, states[i] === 'now' ? gold : soft, 'regular', shadow),
      ],
    })),
    { fillW: true },
  );
}

/** Under the clock, one line: the next prayer, its time and how long until it. */
function lockLine(data: WidgetData, u: Kit, at: number): Node {
  const a = around(prayersOf(data), at)!;
  return u.row(
    [
      { t: 'sym', name: 'clock', size: 22, color: WHITE },
      u.col([u.words(join(a.next.name, a.next.time), 17, WHITE, 'bold'), u.words(untilText(data, a.next.atMs - at), 13, WHITE)]),
      u.space(),
    ],
    { gap: 8, fillW: true },
  );
}

/** Under the clock, beside the line: the tree in one colour. */
function lockTree(data: WidgetData, u: Kit, at: number): Node {
  const t = todayOf(data, at);
  const filled = leaves(t?.states ?? null).filter((s) => s === 'on').length;
  return u.stack([{ t: 'img', art: { kind: 'mono', filled }, w: 56, h: 56, label: leftLine(data, t) }], { fillW: true, fillH: true });
}

// ---------- the six ----------

function build(name: IosWidgetName, data: WidgetData, at: number, all: P[]): Entry {
  const u = kit(data, at);
  const night: Art = { kind: 'night' };
  const a = around(all, at);
  const t = todayOf(data, at);
  const missing = data.days.length ? data.labels.stale : data.labels.open;
  if (!a || ((name === 'DayTree' || name === 'Arches' || name === 'Branch') && !t)) {
    return { atMs: at, bg: night, sys: emptyNode(u, missing), lock: name === 'Lantern' || name === 'MyTree' ? emptyNode(u, missing) : undefined };
  }
  const states = leaves(t?.states ?? null);
  const emblem = (width: number, magic: boolean): Node => ({ t: 'img', art: { kind: 'emblem', width, states, magic }, w: width, h: Math.round((width * 78) / 68) });
  const after = (size: number, tint: Tone) => u.words(data.labels.after, size, tint);
  const goal = t ? target(data, u, t) : null;
  const header = t ? u.words(t.day.header, 10.5, SOFT) : u.space();

  if (name === 'Lantern') {
    const top = u.row(
      [
        emblem(60, false),
        u.col([u.words(a.next.name, 22, INK, 'bold'), u.words(join(a.next.time, leftLine(data, t)), 11.5, SOFT)]),
        u.space(),
        { t: 'col', ch: [after(11, PILL_INK), u.timer(a.next.atMs, 20, PILL_INK)], align: 'center', pill: true, pad: [5, 14, 6, 14] },
      ],
      { gap: 8, fillW: true },
    );
    const sys = u.col(t ? [top, u.space(), five(u, t, at, INK, FAINT, GOLD)] : [top], { pad: [10, 12, 10, 12], fillW: true, fillH: true });
    return { atMs: at, bg: night, sys, lock: lockLine(data, u, at) };
  }

  if (name === 'MyTree') {
    // As on Android: the emblem in the middle, the prayer over its top corner and the countdown under it.
    const words = u.col(
      [
        u.row([u.col([u.words(a.next.name, 17.5, INK, 'bold'), u.words(a.next.time, 11, SOFT)]), u.space()], { fillW: true }),
        u.space(),
        { t: 'row', ch: data.rtl ? [u.timer(a.next.atMs, 17.5, GOLD), after(11, SOFT)] : [after(11, SOFT), u.timer(a.next.atMs, 17.5, GOLD)], gap: 5 },
      ],
      { align: 'center', pad: [9, 12, 8, 12], fillW: true, fillH: true },
    );
    return { atMs: at, bg: night, sys: u.stack([emblem(70, true), words], { fillW: true, fillH: true }), lock: lockTree(data, u, at) };
  }

  if (name === 'DayTree') {
    const names = u.row(
      t!.day.prayers.slice(0, 5).map((p, i) => ({
        t: 'col' as const, align: 'center', w: 34,
        ch: [u.words(nameOf(p, t!.states[i], at), 9.5, states[i] === 'on' ? LEAF : states[i] === 'now' ? GOLD : FAINT, states[i] === 'now' ? 'bold' : 'regular')],
      })),
    );
    const side = u.col(
      [
        u.words(t!.day.header, 10.5, GOLD),
        u.words(a.next.name, 30, INK, 'bold'),
        u.words(a.next.time, 13.5, SOFT),
        { ...u.row([after(11.5, PILL_INK), u.timer(a.next.atMs, 18, PILL_INK)], { gap: 6 }), pill: true, pad: [4, 12, 5, 12] } as Node,
        ...(goal ? [goal] : []),
      ],
      { gap: 3 },
    );
    const art = u.col([emblem(100, true), names], { align: 'center' });
    return { atMs: at, bg: night, sys: u.row([side, u.space(), art], { pad: [6, 14, 8, 6], fillW: true, fillH: true }) };
  }

  if (name === 'Arches') {
    const head = u.row([emblem(23, false), header, u.space(), ...(goal ? [goal] : [])], { gap: 6, fillW: true });
    const arches = u.row(
      t!.day.prayers.slice(0, 5).map((p, i) => {
        const look = states[i] === 'now' ? 'cur' : states[i] === 'up' ? 'dim' : 'on';
        const big = states[i] === 'on' || states[i] === 'now';
        return u.stack(
          [
            { t: 'img', art: { kind: 'arch', index: i, look }, cover: true },
            {
              t: 'col', align: 'center', fillH: true, fillW: true, pad: [20, 0, 6, 0],
              ch: [
                { t: 'img', art: { kind: 'mark', state: states[i] }, w: big ? 30 : 24, h: big ? 30 : 24 },
                u.space(),
                u.words(nameOf(p, t!.states[i], at), 12.5, WHITE, 'bold', true),
                u.words(p.time, 10.5, WHITE, 'regular', true),
              ],
            },
          ],
          { fillW: true, fillH: true },
        );
      }),
      { gap: 6, fillW: true, fillH: true },
    );
    return { atMs: at, bg: night, sys: u.col([head, arches], { gap: 6, pad: [7, 9, 9, 9], align: 'center', fillW: true, fillH: true }) };
  }

  if (name === 'Branch') {
    const h = hot(t!.states);
    const head = u.row([header, u.space(), ...(goal ? [goal] : [])], { gap: 8, fillW: true });
    const names = u.row(
      t!.day.prayers.slice(0, 5).map((p, i) => ({
        t: 'col' as const, align: 'center', fillW: true,
        ch: [u.words(nameOf(p, t!.states[i], at), 11.5, i === h ? GOLD : INK, 'semibold'), u.words(p.time, 10, SOFT)],
      })),
      { fillW: true },
    );
    const foot = u.row([u.space(), u.words(a.next.name, 12, GOLD, 'semibold'), after(11, SOFT), u.timer(a.next.atMs, 15, GOLD)], { gap: 5, fillW: true });
    const art: Node = { t: 'img', art: { kind: 'branch', width: 276, states, rtl: data.rtl }, w: 276, h: 56 };
    return { atMs: at, bg: night, sys: u.col([head, art, names, u.space(), foot], { align: 'center', pad: [8, 12, 8, 12], fillW: true, fillH: true }) };
  }

  // «سماء اليوم»
  const phase = a.prev?.prayer ?? 'night';
  const bright = phase === 'dhuhr' || phase === 'jumuah' || phase === 'asr';
  const ink = bright ? BROWN : WHITE;
  const top = u.col([u.words(a.next.name, 24, ink, 'bold', !bright), u.words(a.next.time, 12, ink, 'regular', !bright)]);
  const sys = u.col(
    [
      u.row([top, u.space()], { fillW: true }),
      u.space(),
      u.row([after(11.5, ink), u.timer(a.next.atMs, 21, bright ? BROWN : SUN_CD), u.space()], { gap: 5, fillW: true }),
      ...(t ? [five(u, t, at, WHITE, WHITE, SUN_CD, true)] : []),
    ],
    { pad: [11, 16, 8, 16], fillW: true, fillH: true },
  );
  // The progress is rounded so that nearby moments share one painted sky.
  const sky: Art = { kind: 'sky', phase, progress: Math.round(a.progress * 20) / 20, states, rtl: data.rtl };
  return { atMs: at, bg: sky, sys };
}

/** The whole timeline of one widget, from `now`, ending on the «open the app» message. */
export function iosTimeline(name: IosWidgetName, data: WidgetData, now: number): Entry[] {
  const all = prayersOf(data);
  let times = changesAt(data, now);
  if (name === 'Sky' && times.length) {
    for (let at = now + SUN_STEP; at < now + 86_400_000; at += SUN_STEP) times.push(at);
    times = [...new Set(times)].sort((x, y) => x - y).filter((t) => t <= all[all.length - 1].atMs);
  }
  // The lock screen line says the minutes: a step for each in the last hour of the coming day's prayers,
  // and one at each whole hour before it.
  if (name === 'Lantern' && times.length) {
    const last = times[times.length - 1];
    for (const p of all.filter((x) => x.atMs > now && x.atMs <= now + 86_400_000)) {
      for (let m = 1; m <= 60; m++) times.push(p.atMs - m * 60_000);
      for (let h = 2; h <= 12; h++) times.push(p.atMs - h * 3_600_000);
    }
    times = [...new Set(times)].sort((x, y) => x - y).filter((x) => x >= now && x <= last);
  }
  if (!times.length) times = [now];
  // `around` has no next prayer at the last one, so the last entry is the message by itself.
  return times.map((at) => build(name, data, at, all));
}

/** Each prayer's sign and the colour of its sky, as on Android (`LIVE_LOOK` in Fallback.kt). */
const LIVE_LOOK: Record<string, [string, string]> = {
  fajr: ['sunrise.fill', '#B9C4F5'],
  dhuhr: ['sun.max.fill', '#F7DE9A'],
  asr: ['sun.min.fill', '#F2B978'],
  maghrib: ['sunset.fill', '#F4B6A8'],
  isha: ['moon.fill', '#9FC3F0'],
};

/** The Live Activity: the next prayer with its sign, its time and the countdown. */
export function iosLive(data: WidgetData, now: number): { toMs: number; banner: Node; mark: Node; time: Node } | null {
  const all = prayersOf(data);
  const a = around(all, now);
  if (!a) return null;
  const u = kit(data, now);
  const [name, tone] = LIVE_LOOK[a.next.key.split('|')[1]] ?? LIVE_LOOK.dhuhr;
  const color: Tone = [tone, tone]; // always on the dark card
  const sign = (size: number): Node => ({ t: 'sym', name, size, color });
  const banner = u.row(
    [
      sign(32),
      u.col([u.words(data.labels.next, 11, SOFT), u.words(join(a.next.name, a.next.time), 18, INK, 'bold')]),
      u.space(),
      u.col([u.words(data.labels.after, 11, color), u.timer(a.next.atMs, 20, color)], { align: 'center' }),
    ],
    { gap: 10, fillW: true },
  );
  return { toMs: a.next.atMs, banner, mark: sign(18), time: u.timer(a.next.atMs, 12, color) };
}
