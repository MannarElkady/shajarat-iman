/**
 * The bundled adhan voices (D103): `content/adhan-voices.json`, each one a raw resource
 * `voice_<id>.ogg` (or .mp3) in the native module. A voice is chosen as the sound string `voice:<id>`. Pure.
 */
import raw from '../../../content/adhan-voices.json';

export type Voice = {
  id: string;
  ar: string;
  en: string;
  reciter: string;
  source: string;
  licence: string;
  /** Has «الصلاة خير من النوم»: true / false, or null when not checked yet. */
  fajrPhrase: boolean | null;
  /** The owner chose to bundle it without an explicit licence (D103). */
  ownerDecision?: boolean;
  sizeKB: number;
};

export const VOICES: readonly Voice[] = raw as Voice[];

export const VOICE_PREFIX = 'voice:';

export const voiceSound = (id: string): `voice:${string}` => `${VOICE_PREFIX}${id}`;

export const isVoiceSound = (s: string) => s.startsWith(VOICE_PREFIX);

export const voiceById = (id: string) => VOICES.find((v) => v.id === id);

/** The voice behind a `voice:<id>` sound string, if it is still bundled. */
export const voiceOf = (s: string) => (isVoiceSound(s) ? voiceById(s.slice(VOICE_PREFIX.length)) : undefined);

export const voiceName = (v: Voice, lang: string) => (lang === 'ar' ? v.ar : v.en);
