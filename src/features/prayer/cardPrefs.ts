/**
 * How each card shows and sounds, and when the next prayer shows on the lock screen (design «البطاقات والشاشة»). Pure.
 * Only what had no place before is kept here: the follow-up's, azkar's and Duha/Qiyam's sounds stay where they were.
 * Every default is what the app did before this page existed.
 */
import type { OverlayEntry } from '../../../modules/prayer-overlay';

import { PRAYERS, type Prayer } from './types';

export type CardId = 'adhan' | 'reask' | 'follow' | 'plan' | 'nafl' | 'azkar' | 'tasbeeh' | 'hadith' | 'excused';
export const CARD_IDS: CardId[] = ['adhan', 'reask', 'follow', 'plan', 'nafl', 'azkar', 'tasbeeh', 'hadith', 'excused'];

export type ShownAs = 'card' | 'notification';
export type CardSound = 'chime' | 'vibrate' | 'silent';
export type CardTone = 'reminder' | 'tone' | 'own';
/** The cards whose sound is saved here. */
export type OwnSoundId = 'reask' | 'plan' | 'hadith' | 'excused';

export const LEAD_CHOICES = [15, 30, 45, 60] as const;
export type LeadMin = (typeof LEAD_CHOICES)[number];

export type CardPrefs = {
  show: Partial<Record<CardId, ShownAs>>;
  sound: Partial<Record<OwnSoundId, CardSound>>;
  tone: CardTone;
  /** The person's own chime, copied into app storage; used when `tone` is «own». */
  tonePath: string;
  toneName: string;
  /** 0.1–1, of the phone's own level. */
  volume: number;
  /** Duha and Qiyam cards switched off (they stay in the plan and on the tree). */
  naflOff: boolean;
  /** The «tonight's story» notification switched off. */
  storyOff: boolean;
  live: { leadMin: LeadMin; prayers: Prayer[] };
};

export const DEFAULT_CARD_PREFS: CardPrefs = {
  show: {},
  sound: {},
  tone: 'reminder',
  tonePath: '',
  toneName: '',
  volume: 1,
  naflOff: false,
  storyOff: false,
  live: { leadMin: 30, prayers: [...PRAYERS] },
};

export const DEFAULT_SOUND_OF: Record<OwnSoundId, CardSound> = { reask: 'chime', plan: 'chime', hadith: 'silent', excused: 'silent' };

const SOUNDS: CardSound[] = ['chime', 'vibrate', 'silent'];
const OWN: OwnSoundId[] = ['reask', 'plan', 'hadith', 'excused'];

/** Keeps only known values (an older or broken saved setting falls back to the defaults). */
export function sanitizeCardPrefs(raw: unknown): CardPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof CardPrefs, unknown>>;
  const show: CardPrefs['show'] = {};
  const shown = (r.show ?? {}) as Record<string, unknown>;
  // The tasbeeh line has no notification.
  for (const id of CARD_IDS) if (id !== 'tasbeeh' && shown[id] === 'notification') show[id] = 'notification';
  const sound: CardPrefs['sound'] = {};
  const sounds = (r.sound ?? {}) as Record<string, unknown>;
  for (const id of OWN) if (SOUNDS.includes(sounds[id] as CardSound)) sound[id] = sounds[id] as CardSound;
  const tonePath = typeof r.tonePath === 'string' ? r.tonePath : '';
  const live = (r.live ?? {}) as { leadMin?: unknown; prayers?: unknown };
  const prayers = Array.isArray(live.prayers) ? PRAYERS.filter((p) => (live.prayers as unknown[]).includes(p)) : [];
  const volume = typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.min(1, Math.max(0.1, r.volume)) : 1;
  return {
    show,
    sound,
    tone: r.tone === 'tone' || (r.tone === 'own' && tonePath) ? r.tone : 'reminder',
    tonePath,
    toneName: typeof r.toneName === 'string' ? r.toneName : '',
    volume,
    naflOff: r.naflOff === true,
    storyOff: r.storyOff === true,
    live: {
      leadMin: LEAD_CHOICES.includes(live.leadMin as LeadMin) ? (live.leadMin as LeadMin) : 30,
      // None chosen would be a switch that does nothing: the switch is how to turn it off.
      prayers: prayers.length ? prayers : [...PRAYERS],
    },
  };
}

const KIND_CARD: Partial<Record<OverlayEntry['kind'], CardId>> = {
  adhan: 'adhan',
  reask: 'reask',
  followup: 'follow',
  anchor: 'plan',
  nafl: 'nafl',
  azkar: 'azkar',
  tasbeeh: 'tasbeeh',
  hadith: 'hadith',
  excused: 'excused',
  // The fasting question follows the «أيام العذر» question's settings: it is asked the same way.
  fastback: 'excused',
};

export const cardOf = (kind: OverlayEntry['kind']): CardId | null => KIND_CARD[kind] ?? null;
export const shownAs = (p: CardPrefs, id: CardId): ShownAs => p.show[id] ?? 'card';

/** What an entry sounds like; null for the adhan (its own page) and the tasbeeh (always silent). */
export function soundOf(e: Pick<OverlayEntry, 'kind' | 's'>, p: CardPrefs): CardSound | null {
  const saved = (v: string | undefined, fallback: CardSound) => (SOUNDS.includes(v as CardSound) ? (v as CardSound) : fallback);
  switch (e.kind) {
    case 'followup':
      return saved(e.s.followSound, 'chime');
    case 'azkar':
      return saved(e.s.azkarSound, 'silent');
    case 'nafl':
      return saved(e.s.naflSound, 'silent');
    case 'reask':
      return p.sound.reask ?? DEFAULT_SOUND_OF.reask;
    case 'anchor':
      return p.sound.plan ?? DEFAULT_SOUND_OF.plan;
    case 'hadith':
      return p.sound.hadith ?? DEFAULT_SOUND_OF.hadith;
    case 'excused':
    case 'fastback':
      return p.sound.excused ?? DEFAULT_SOUND_OF.excused;
    default:
      return null;
  }
}

/**
 * The common values the phone reads for every card: how it shows, how it sounds, and the chime.
 * Entries saved before these existed have none, and the native side then behaves as it did.
 */
export function withCardPrefs(e: OverlayEntry, p: CardPrefs, quietChannel: string): OverlayEntry {
  const id = cardOf(e.kind);
  if (!id) return e;
  const sound = soundOf(e, p);
  return {
    ...e,
    s: {
      ...e.s,
      show: shownAs(p, id),
      ...(sound ? { cardSound: sound } : {}),
      tone: p.tone === 'own' ? 'reminder' : p.tone,
      tonePath: p.tone === 'own' ? p.tonePath : '',
      chimeVolume: String(p.volume),
      quietChannel,
    },
  };
}
