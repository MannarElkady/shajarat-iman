/** What fits the time of day on «البستان» (design §٤٣): which card lights up, never an extra line. Pure. */
import type { AzkarTime } from '@/features/azkar/azkar';

/** The azkar list of the moment: morning until noon, evening from the afternoon, none in between. */
export const azkarTimeOf = (hour: number): AzkarTime | null => (hour < 12 ? 'morning' : hour >= 15 ? 'evening' : null);

/** The azkar card is lit while the list of the moment still has items. */
export function azkarNow(hour: number, left: Record<AzkarTime, number>): AzkarTime | null {
  const time = azkarTimeOf(hour);
  return time && left[time] > 0 ? time : null;
}

/** Friday daytime: Surat al-Kahf shows inside the Quran card. */
export const kahfNow = (hour: number, weekday: number) => weekday === 5 && hour < 18;
