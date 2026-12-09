import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { clampVolume, DEFAULT_SOUND, type AdhanSound, type SoundSettings } from '@/features/habit/sound';
import { isVoiceSound, voiceOf } from '@/features/habit/voices';
import type { Prayer } from '@/features/prayer/types';

type SoundState = SoundSettings & {
  /** Bumped on every user change; the prayer store listens and rebuilds the schedule. */
  version: number;
  hydrate: () => void;
  setSound: (p: Prayer, s: AdhanSound) => void;
  setOnSilent: (on: boolean) => void;
  setCustom: (slot: 'fajr' | 'other', uri: string | null) => void;
  setVolume: (p: Prayer, v: number) => void;
};

const KEY = 'adhanSound';

const persist = (s: SoundSettings) => setSetting<SoundSettings>(KEY, { per: s.per, onSilent: s.onSilent, custom: s.custom, volume: s.volume });

/** Settings → «صوت الأذان» (F12). */
export const useSoundStore = create<SoundState>((set, get) => ({
  ...DEFAULT_SOUND,
  version: 0,
  hydrate: () => {
    const saved = getSetting<Partial<SoundSettings>>(KEY, {});
    const per = { ...DEFAULT_SOUND.per, ...saved.per };
    // A voice that is no longer bundled falls back to the full adhan (never a broken schedule).
    for (const p of Object.keys(per) as Prayer[]) if (isVoiceSound(per[p]) && !voiceOf(per[p])) per[p] = 'full';
    const volume = { ...DEFAULT_SOUND.volume };
    for (const p of Object.keys(volume) as Prayer[]) volume[p] = clampVolume(saved.volume?.[p]);
    set({ per, onSilent: saved.onSilent ?? false, custom: saved.custom ?? {}, volume });
  },
  setSound: (p, s) => {
    set({ per: { ...get().per, [p]: s }, version: get().version + 1 });
    persist(get());
  },
  setOnSilent: (on) => {
    set({ onSilent: on, version: get().version + 1 });
    persist(get());
  },
  setCustom: (slot, uri) => {
    set({ custom: { ...get().custom, [slot]: uri }, version: get().version + 1 });
    persist(get());
  },
  setVolume: (p, v) => {
    set({ volume: { ...get().volume, [p]: clampVolume(v) }, version: get().version + 1 });
    persist(get());
  },
}));
