/** ▶ on iPhone: the same files the card plays. */
import { playAdhan } from '@/ui/components/prayerCard/adhanPlayer';

let current: ReturnType<typeof playAdhan> | null = null;
let changed: (playing: boolean) => void = () => undefined;

const stop = () => {
  current?.stop();
  current = null;
};

export const soundPreview = {
  onChange: (cb: (playing: boolean) => void) => {
    changed = cb;
    return () => void (changed = () => undefined);
  },
  play: (sound: string, customPath: string | null, volume: number) => {
    stop();
    const mine = playAdhan({
      sound,
      customPath,
      from: 0,
      onSilent: true,
      volume,
      onProgress: (p) => {
        if (current === mine) changed(p !== null);
      },
    });
    current = mine;
    changed(true);
  },
  setVolume: (volume: number) => current?.setVolume(volume),
  stop: () => {
    const was = !!current;
    stop();
    if (was) changed(false);
  },
};
