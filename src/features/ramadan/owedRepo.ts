/** The fasting record (settings, so backups carry it). Private: it never leaves the phone and is never shown on a card. */
import { pausePeriods } from '@/features/habit/pause';
import { trackingStartMs } from '@/features/prayer/log';
import { getSetting, setSetting } from '@/db/settingsRepo';
import { localDayKey } from '@/lib/dates';

import { next, type RamadanCtx } from './ramadan';
import { getFasts, getFastsMadeUp, setFast, setFastsMadeUp } from './ramadanRepo';
import { ramadanDaysBetween, summarise, type Extra, type FastLog, type Reason, type Spell, type Summary } from './owed';

export const loadFastLog = (): FastLog => ({
  answers: getSetting<FastLog['answers']>('fastAnswers', {}),
  spells: getSetting<Spell[]>('fastSpells', []),
  extra: getSetting<Extra[]>('fastExtra', []),
  madeUp: getFastsMadeUp(),
  fidyaPaid: getSetting<number>('fastFidyaPaid', 0),
});

export function loadSummary(today: string, ctx: RamadanCtx): Summary {
  const log = loadFastLog();
  const pauses = pausePeriods();
  // From the day the app started, or the earliest day anything was said about.
  const from = [localDayKey(new Date(trackingStartMs())), ...Object.keys(log.answers), ...log.spells.map((s) => s.start)].sort()[0];
  return summarise(ramadanDaysBetween(from, today, ctx), log, getFasts(), pauses);
}

const saveAnswers = (a: FastLog['answers']) => setSetting('fastAnswers', a);

/** «أفطرت» for one day. */
export function answer(date: string, reason: Reason) {
  setFast(date, false);
  saveAnswers({ ...loadFastLog().answers, [date]: reason });
}

/** «صمت». */
export function fasted(date: string) {
  const { [date]: _, ...rest } = loadFastLog().answers;
  saveAnswers(rest);
  setFast(date, true);
}

/** «أكثر من يوم»: from `start` until «عدت», or the month ends. Any spell still open is closed first. */
export function startSpell(start: string, reason: Reason) {
  const spells = loadFastLog().spells.map((s) => (s.end === null ? { ...s, end: next(start, -1) } : s));
  setFast(start, false);
  const { [start]: _, ...rest } = loadFastLog().answers;
  saveAnswers(rest);
  setSetting('fastSpells', [...spells, { start, end: null, reason }]);
}

/** «نعم، عدت»: today is not counted. */
export function endSpell(today: string) {
  setSetting(
    'fastSpells',
    loadFastLog().spells.map((s) => (s.end === null ? { ...s, end: next(today, -1) } : s)),
  );
}

export const makeUp = (d: 1 | -1) => setFastsMadeUp(Math.max(0, getFastsMadeUp() + d));
export const payFidya = (n: number) => setSetting('fastFidyaPaid', Math.max(0, loadFastLog().fidyaPaid + n));
export const addExtra = (e: Extra) => setSetting('fastExtra', [...loadFastLog().extra, e]);
export const removeExtra = (i: number) => setSetting('fastExtra', loadFastLog().extra.filter((_, k) => k !== i));

/** The Eid review is offered once a year. */
export const reviewedYear = () => getSetting<number>('fastReviewed', 0);
export const markReviewed = (year: number) => setSetting('fastReviewed', year);
