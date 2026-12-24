import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

import { soundFile } from '@/notifications/iosPrayer';

import type { AdhanPlayback, AdhanPlayer } from './adhanPlayer';

export type { AdhanPlayback, AdhanPlayer };

/** Plays the adhan from where it would be by now. */
export function playAdhan({ sound, customPath, from, onSilent, volume, onProgress }: AdhanPlayback): AdhanPlayer {
  const file = soundFile(sound);
  if (!file) {
    onProgress(null);
    return { stop: () => undefined, setVolume: () => undefined };
  }
  let done = false;
  const player = createAudioPlayer({ uri: customPath ?? new File(Paths.bundle, file).uri });
  const stop = () => {
    if (done) return;
    done = true;
    player.remove();
    onProgress(null);
  };
  player.volume = volume;
  player.addListener('playbackStatusUpdate', (s) => {
    if (done) return;
    // Opened after the adhan would have ended: nothing to play.
    if (s.didJustFinish || (s.duration > 0 && from >= s.duration)) stop();
    else if (s.duration > 0) onProgress(s.currentTime / s.duration);
  });
  void (async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: onSilent });
      if (done) return;
      if (from > 1) await player.seekTo(from);
      player.play();
    } catch {
      stop();
    }
  })();
  return {
    stop,
    setVolume: (v) => {
      if (!done) player.volume = v;
    },
  };
}
