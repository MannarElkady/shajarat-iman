/** Gentle cards already closed or opened from their notification: not shown again. */
import { getSetting, setSetting } from '@/db/settingsRepo';

const KEY = 'iosCardsSeen';

export const wasSeen = (id: string) => getSetting<string[]>(KEY, []).includes(id);
export const markSeen = (id: string) => {
  if (!wasSeen(id)) setSetting(KEY, [...getSetting<string[]>(KEY, []), id].slice(-40));
};
