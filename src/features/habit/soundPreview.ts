/** ▶ in Settings → «صوت الأذان». Android: the native player; iPhone: soundPreview.ios.ts. */
import { PrayerOverlay } from '../../../modules/prayer-overlay';

export const soundPreview = {
  onChange: (cb: (playing: boolean) => void) => PrayerOverlay.onPreviewChange(cb),
  play: (sound: string, customPath: string | null, volume: number) => PrayerOverlay.previewSound(sound, customPath, volume),
  setVolume: (volume: number) => PrayerOverlay.setPreviewVolume(volume),
  stop: () => PrayerOverlay.stopPreview(),
};
