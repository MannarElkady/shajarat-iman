/**
 * The adhan sound choices (F12 §1). Pure.
 */
import type { Prayer } from '../prayer/types';

/** `voice:<id>` is a bundled voice (D103). */
export type AdhanSound = 'full' | 'short' | 'tone' | 'silent' | `voice:${string}`;

export type SoundSettings = {
  per: Record<Prayer, AdhanSound>;
  /** «شغّل الأذان حتى في الوضع الصامت» (uses the alarm volume). */
  onSilent: boolean;
  /** The user's own files (app-storage URIs), one for Fajr and one for the other prayers. */
  custom: { fajr?: string | null; other?: string | null };
  /** Per-prayer level 0–100 (%), applied inside the app on top of the phone's volume (D144). */
  volume: Record<Prayer, number>;
};

/** Full adhan by default for every prayer, Fajr included; the user picks any option or voice per prayer. */
export const DEFAULT_SOUND: SoundSettings = {
  per: { fajr: 'full', dhuhr: 'full', asr: 'full', maghrib: 'full', isha: 'full' },
  onSilent: false,
  custom: {},
  volume: { fajr: 100, dhuhr: 100, asr: 100, maghrib: 100, isha: 100 },
};

/** A saved level → a safe 0–100 whole number (anything odd is 100). */
export const clampVolume = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : 100);

/** The 0..1 gain the native player uses for a prayer. */
export const gainFor = (p: Prayer, s: SoundSettings): number => clampVolume(s.volume?.[p]) / 100;

export const customSlot = (p: Prayer): 'fajr' | 'other' => (p === 'fajr' ? 'fajr' : 'other');

/** What actually plays for a prayer's adhan card. */
export function soundFor(p: Prayer, s: SoundSettings): { sound: AdhanSound; customPath: string | null } {
  const choice = s.per[p];
  // A bundled voice plays for any prayer, Fajr included (D103).
  if (choice.startsWith('voice:')) return { sound: choice, customPath: null };
  if (choice !== 'full') return { sound: choice, customPath: null };
  const file = s.custom[customSlot(p)];
  if (file) return { sound: 'full', customPath: file };
  return { sound: 'full', customPath: null };
}
