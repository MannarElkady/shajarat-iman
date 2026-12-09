/**
 * If-then anchors (F01 screen 3, F03 "Anchors", D33) and the focus suggestion. Pure.
 */
import { windowEnd } from '../prayer/times';
import { PRAYERS, type DayTimes, type Prayer } from '../prayer/types';

export const CUES = ['wake', 'lunch', 'work', 'home', 'dinner', 'sleep'] as const;
/** «في وقتها»: no habit cue and no custom time — the prayer-time card is the reminder (owner 2026-12-04, D134). */
export const AT_TIME = 'at_time';
export type CueKey = (typeof CUES)[number] | typeof AT_TIME;

/** A cue is a chip key or the user's own words («غير ذلك…»). */
export type Anchor = { prayer: Prayer; cue: string; time: string | null };

export const isCueKey = (cue: string): cue is CueKey => cue === AT_TIME || (CUES as readonly string[]).includes(cue);

/** Chips pre-sorted for each prayer (F01: Fajr → waking up first; Isha → dinner / before sleep). */
export const CUES_FOR: Record<Prayer, CueKey[]> = {
  fajr: ['wake', 'home', 'lunch'],
  dhuhr: ['lunch', 'work', 'home', 'wake'],
  asr: ['lunch', 'home', 'sleep'],
  maghrib: ['home', 'lunch', 'sleep'],
  isha: ['dinner', 'sleep', 'home'],
};

/**
 * The focus (awake limbs) from the prayers the user prays now (F01 screen 3, D64): every prayer
 * they already pray becomes an awake limb, in prayer order; none → Maghrib (short window, usually at home).
 */
export function suggestFocus(prayersNow: Prayer[]): Prayer[] {
  if (prayersNow.length === 0) return ['maghrib'];
  return PRAYERS.filter((p) => prayersNow.includes(p));
}

/** «خطتك» / «خطتي» (D65): a plan is complete when it has a cue and a time inside the prayer's window, or is «في وقتها» (AT_TIME). */
export function isPlanComplete(day: DayTimes | undefined, prayer: Prayer, cue: string | null, time: string | null): boolean {
  if (cue === AT_TIME) return true;
  if (!cue || !cue.trim() || !time) return false;
  return !day || isInWindow(day, prayer, time);
}

/** 'HH:mm' on the prayer's day as an instant (an Isha time after midnight belongs to the next calendar day). */
export function anchorInstant(day: DayTimes, prayer: Prayer, hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  const [y, mo, d] = day.date.split('-').map(Number);
  let at = new Date(y, mo - 1, d, h, m).getTime();
  if (prayer === 'isha' && at < day[prayer]) at += 24 * 3_600_000;
  return at;
}

/** Is the anchor time inside the prayer's window (after its time, before the window ends)? */
export function isInWindow(day: DayTimes, prayer: Prayer, hhmm: string): boolean {
  const at = anchorInstant(day, prayer, hhmm);
  return at > day[prayer] && at < windowEnd(day, prayer);
}
