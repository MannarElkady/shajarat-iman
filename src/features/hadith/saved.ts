import { getSetting, setSetting } from '@/db/settingsRepo';

/** The hadith the owner saved: HadeethEnc ids, a private list on the phone (the M10 list of book numbers was dropped with the old texts). */
const KEY = 'heenSaved';

export const getSaved = (): string[] => getSetting<string[]>(KEY, []);
export const isSaved = (id: string) => getSaved().includes(id);

/** Saves or unsaves; returns the new state. */
export function toggleSaved(id: string): boolean {
  const list = getSaved();
  const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
  setSetting(KEY, next);
  return next.includes(id);
}
