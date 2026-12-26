/** What was removed from «من اليوم» (or opened, for the hadith) today. Yesterday's list is forgotten. */
import { getSetting, setSetting } from '@/db/settingsRepo';

const KEY = 'center';
type Saved = { date: string; removed: string[] };

export function removedToday(date: string): string[] {
  const v = getSetting<Partial<Saved> | null>(KEY, null);
  return v?.date === date && Array.isArray(v.removed) ? v.removed : [];
}

export function removeToday(date: string, key: string) {
  const list = removedToday(date);
  if (!list.includes(key)) setSetting(KEY, { date, removed: [...list, key] } satisfies Saved);
}
