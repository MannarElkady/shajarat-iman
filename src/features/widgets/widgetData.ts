/**
 * The data the two home-screen widgets draw (D98). Pure: built in JS from the same records the app
 * shows, saved natively, and redrawn there at each boundary (prayer time, window end, Jumu'ah end,
 * midnight) and on every native answer. The native side only merges live answers and the clock.
 */
import { completedOn, recKey, type Records } from '../habit/ladder';
import { isFriday, jumuahAt, jumuahEnds } from '../prayer/jumuah';
import { windowEnd } from '../prayer/times';
import { PRAYERS, type DayTimes } from '../prayer/types';

export type WidgetPrayer = {
  key: string;
  name: string;
  /** Friday Dhuhr: the name once Jumu'ah is over unanswered («الظهر»), from `altFromMs`. */
  altName?: string;
  altFromMs?: number;
  atMs: number;
  endMs: number;
  time: string;
  /** From the records: '' (none yet), 'done', 'qada' (open make-up), 'rev' (made up). */
  state: '' | 'done' | 'qada' | 'rev';
  /** Counts for today's target when done (awake limb; a make-up counts only on its own day). */
  awake: boolean;
  revCounts: boolean;
  /** Missing it would become a qada (tracked, not paused). */
  tracked: boolean;
};

export type WidgetDay = { date: string; header: string; prayers: WidgetPrayer[] };

export type WidgetData = {
  rtl: boolean;
  /** The ten digits to use ('0123456789' or Arabic-Indic). */
  digits: string;
  /** `tomorrow` holds %NAME%, `target` holds %DONE% and %TOTAL% (filled natively). */
  labels: {
    after: string;
    open: string;
    /** The saved days ran out: open the app to get new times. */
    stale: string;
    target: string;
    /** «الصلاة القادمة», on the lock screen. */
    next: string;
    /** «بقيت ٣ صلوات» for 0 … 5 prayers left today. */
    left: string[];
    /** «بعد ١٨ دقيقة» and «بعد أكثر من ساعتين», each as one, two, few, many; %N% is the number. */
    until: { min: string[]; over: string[] };
  };
  days: WidgetDay[];
};

/**
 * The lock screen's countdown in words: minutes in the last hour, before that «more than N hours».
 * The Android widgets say it the same way (`untilText` in Widgets.kt).
 */
export function untilText(data: Pick<WidgetData, 'labels' | 'digits'>, msLeft: number): string {
  const mins = Math.max(1, Math.ceil(msLeft / 60_000));
  const [n, forms] = mins <= 60 ? [mins, data.labels.until.min] : [Math.floor((mins - 1) / 60), data.labels.until.over];
  const form = n === 1 ? 0 : n === 2 ? 1 : n % 100 >= 3 && n % 100 <= 10 ? 2 : 3;
  const shown = data.digits.length === 10 ? `${n}`.replace(/[0-9]/g, (c) => data.digits[Number(c)]) : `${n}`;
  return (forms[form] ?? '').replace('%N%', shown);
}

type Input = {
  days: DayTimes[];
  today: string;
  records: Records;
  awake: string[];
  rtl: boolean;
  digits: string;
  jumuahTime: string | null;
  trackingStartMs: number;
  isPaused: (date: string) => boolean;
  name: (p: string) => string;
  clock: (ms: number) => string;
  header: (day: DayTimes) => string;
  labels: WidgetData['labels'];
};

/** How far the widgets can go on without the app being opened. */
export const WIDGET_DAYS = 30;

/** Today and the days after it, as many as are saved up to `WIDGET_DAYS`. */
export function buildWidgetData(i: Input): WidgetData {
  const days = i.days.filter((d) => d.date >= i.today).slice(0, WIDGET_DAYS);
  return {
    rtl: i.rtl,
    digits: i.digits,
    labels: i.labels,
    days: days.map((d) => ({
      date: d.date,
      header: i.header(d),
      prayers: PRAYERS.map((p) => {
        const r = i.records.get(recKey(d.date, p));
        const state: WidgetPrayer['state'] = !r ? '' : r.status !== 'qada_pending' ? 'done' : r.qadaDoneOn ? 'rev' : 'qada';
        const friday = p === 'dhuhr' && isFriday(d.date);
        const atMs = friday ? jumuahAt(d, i.jumuahTime) : d[p];
        const base: WidgetPrayer = {
          key: recKey(d.date, p),
          name: i.name(friday && state !== 'qada' && state !== 'rev' ? 'jumuah' : p),
          atMs,
          endMs: windowEnd(d, p),
          time: i.clock(atMs),
          state,
          awake: i.awake.includes(p),
          revCounts: !!r && completedOn(r, d.date),
          tracked: d[p] >= i.trackingStartMs && !i.isPaused(d.date),
        };
        // No qada for Jumu'ah (D92): unanswered after it, the widget names it Dhuhr.
        return friday && !state ? { ...base, altName: i.name('dhuhr'), altFromMs: jumuahEnds(d, i.jumuahTime) } : base;
      }),
    })),
  };
}
