/** Ayah-by-ayah recitation on iPhone, from the same files and with the same states as Android's Recitation.kt. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import type { RecitationEvent } from '../../../modules/prayer-overlay';

let emit: (e: RecitationEvent) => void = () => undefined;
let player: AudioPlayer | null = null;
let timeout: ReturnType<typeof setTimeout> | null = null;

const release = () => {
  if (timeout) clearTimeout(timeout);
  timeout = null;
  player?.remove();
  player = null;
};

export function ayahUrl(verseKey: string, folder: string): string | null {
  const [surah, ayah] = verseKey.split(':').map(Number);
  if (!(surah >= 1 && surah <= 114 && ayah >= 1) || !/^[A-Za-z0-9_]+$/.test(folder)) return null;
  const pad = (n: number) => String(n).padStart(3, '0');
  return `https://everyayah.com/data/${folder}/${pad(surah)}${pad(ayah)}.mp3`;
}

export const ayahPlayer = {
  listen: (cb: (e: RecitationEvent) => void) => void (emit = cb),
  play: (verseKey: string, folder: string) => {
    release();
    const url = ayahUrl(verseKey, folder);
    if (!url) return emit({ state: 'error', key: verseKey, code: 'failed' });
    emit({ state: 'loading', key: verseKey, code: '' });
    const p = createAudioPlayer({ uri: url });
    player = p;
    // No answer in 12 s (offline, or a dead connection): say so instead of loading forever.
    timeout = setTimeout(() => {
      release();
      emit({ state: 'error', key: verseKey, code: 'network' });
    }, 12_000);
    let playing = false;
    p.addListener('playbackStatusUpdate', (s) => {
      if (player !== p) return;
      if (s.playing && !playing) {
        playing = true;
        if (timeout) clearTimeout(timeout);
        emit({ state: 'playing', key: verseKey, code: '' });
      }
      if (s.didJustFinish) {
        release();
        emit({ state: 'ended', key: verseKey, code: '' });
      }
    });
    void setAudioModeAsync({ playsInSilentMode: true })
      .then(() => {
        if (player === p) p.play();
      })
      .catch(() => {
        release();
        emit({ state: 'error', key: verseKey, code: 'failed' });
      });
  },
  stop: () => {
    const was = !!player;
    release();
    if (was) emit({ state: 'ended', key: '', code: '' });
  },
};
