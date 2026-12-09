/**
 * The owner's alert settings (D101): the follow-up card «هل صليت؟» and the re-ask cards after the
 * adhan, for all prayers with optional per-prayer overrides. Pure.
 */
import type { Prayer } from './types';

export type AlertSound = 'chime' | 'vibrate' | 'silent';

export type PrayerAlerts = {
  /** The follow-up card before the prayer's time ends. */
  followOn: boolean;
  /** How long before the time ends. */
  followMin: number;
  followSound: AlertSound;
  /** Re-ask cards after the adhan, repeated until the next adhan (the window end). */
  reaskOn: boolean;
  reaskEvery: number;
};

/** How long «تراجع» (undo) stays after answering a card (D148): seconds. */
export const UNDO_CHOICES = [5, 10, 20, 30, 60] as const;
export type UndoSec = (typeof UNDO_CHOICES)[number];

export type AlertSettings = { all: PrayerAlerts; per: Partial<Record<Prayer, Partial<PrayerAlerts>>>; undoSec: UndoSec };

/** The wheel's values: 5-minute steps (owner: the same picker as the clock). */
const steps = (from: number, to: number) => Array.from({ length: (to - from) / 5 + 1 }, (_, i) => from + i * 5);
export const FOLLOW_CHOICES = steps(10, 90);
export const REASK_CHOICES = steps(5, 60);
export const SOUND_CHOICES = ['chime', 'vibrate', 'silent'] as const;

/** Today's behaviour: follow-up 30 min before the end with a chime, re-asks every 20 min. */
export const DEFAULT_ALERTS: AlertSettings = {
  all: { followOn: true, followMin: 30, followSound: 'chime', reaskOn: true, reaskEvery: 20 },
  per: {},
  undoSec: 10,
};

/** The settings that apply to one prayer (its override on top of «all»). */
export const alertsFor = (s: AlertSettings, p: Prayer): PrayerAlerts => ({ ...s.all, ...(s.per[p] ?? {}) });

/** Keeps only known values (an older or broken saved setting falls back to the defaults). */
export function sanitize(raw: unknown): AlertSettings {
  const ok = (v: Partial<PrayerAlerts> | undefined): Partial<PrayerAlerts> => {
    const out: Partial<PrayerAlerts> = {};
    if (!v || typeof v !== 'object') return out;
    if (typeof v.followOn === 'boolean') out.followOn = v.followOn;
    if (FOLLOW_CHOICES.includes(v.followMin as number)) out.followMin = v.followMin;
    if (SOUND_CHOICES.includes(v.followSound as never)) out.followSound = v.followSound;
    if (typeof v.reaskOn === 'boolean') out.reaskOn = v.reaskOn;
    if (REASK_CHOICES.includes(v.reaskEvery as number)) out.reaskEvery = v.reaskEvery;
    return out;
  };
  const r = (raw ?? {}) as { all?: Partial<PrayerAlerts>; per?: Record<string, Partial<PrayerAlerts>>; undoSec?: number };
  const per: AlertSettings['per'] = {};
  for (const [p, v] of Object.entries(r.per ?? {})) {
    const clean = ok(v);
    if (Object.keys(clean).length) per[p as Prayer] = clean;
  }
  const undoSec = (UNDO_CHOICES as readonly number[]).includes(r.undoSec as number) ? (r.undoSec as UndoSec) : DEFAULT_ALERTS.undoSec;
  return { all: { ...DEFAULT_ALERTS.all, ...ok(r.all) }, per, undoSec };
}

/** «٥ ثوانٍ» / «٢٠ ثانية» / «دقيقة» for the undo hint (the Arabic number agreement is chosen here, not by i18next). */
export function undoWhen(sec: number, lang: 'ar' | 'en'): string {
  if (lang === 'en') return sec === 60 ? '1 minute' : `${sec} seconds`;
  if (sec === 60) return 'دقيقة';
  const n = String(sec).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  return sec <= 10 ? `${n} ثوانٍ` : `${n} ثانية`;
}
