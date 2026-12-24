import { useEffect } from 'react';
import { create } from 'zustand';

import type { RecitationEvent } from '../../../modules/prayer-overlay';
import { ayahPlayer } from '@/features/quran/ayahPlayer';
import { getReciter } from '@/features/quran/reciters';

type State = { state: RecitationEvent['state'] | 'idle'; key: string; code: string };

/** What the native player reports (M11): which ayah is loading / playing, or why it failed. */
export const useRecitation = create<State>(() => ({ state: 'idle', key: '', code: '' }));

let wired = false;
function wire() {
  if (wired) return;
  wired = true;
  ayahPlayer.listen((e) => useRecitation.setState({ state: e.state, key: e.key, code: e.code }));
}

/** Call once in a screen that shows recitation controls. */
export function useRecitationEvents() {
  useEffect(() => wire(), []);
}

export const verseKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

/** Recite one ayah with the chosen reciter (or `folder`, to preview another one); a new call replaces the one playing. */
export function playAyah(surah: number, ayah: number, folder?: string) {
  wire();
  const key = verseKey(surah, ayah);
  useRecitation.setState({ state: 'loading', key, code: '' });
  ayahPlayer.play(key, folder ?? getReciter().folder);
}

export function stopAyah() {
  ayahPlayer.stop();
  useRecitation.setState({ state: 'idle', key: '', code: '' });
}

/** Tap again on the ayah that is loading/playing = stop; otherwise play it. */
export function toggleAyah(surah: number, ayah: number) {
  const s = useRecitation.getState();
  if ((s.state === 'playing' || s.state === 'loading') && s.key === verseKey(surah, ayah)) stopAyah();
  else playAyah(surah, ayah);
}
