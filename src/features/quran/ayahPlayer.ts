/** Plays one ayah. Android: the native player; iPhone: ayahPlayer.ios.ts. */
import { PrayerOverlay, type RecitationEvent } from '../../../modules/prayer-overlay';

export const ayahPlayer = {
  listen: (cb: (e: RecitationEvent) => void) => void PrayerOverlay.onRecitation(cb),
  play: (verseKey: string, folder: string) => PrayerOverlay.playAyah(verseKey, folder),
  stop: () => PrayerOverlay.stopAyah(),
};
