import { getSetting, setSetting } from '@/db/settingsRepo';

import { DEFAULT_AZKAR, DEFAULT_TASBEEH, type AzkarSettings, type AzkarTime, type TasbeehSettings } from './azkar';
import { addLog, todaysProgress, type Progress } from './progress';

export const getAzkar = (): AzkarSettings => {
  const s = getSetting<Partial<AzkarSettings>>('azkar', {});
  return { ...DEFAULT_AZKAR, ...s, morning: { ...DEFAULT_AZKAR.morning, ...s.morning }, evening: { ...DEFAULT_AZKAR.evening, ...s.evening } };
};
export const setAzkar = (s: AzkarSettings) => setSetting('azkar', s);

export const getTasbeeh = (): TasbeehSettings => ({ ...DEFAULT_TASBEEH, ...getSetting<Partial<TasbeehSettings>>('tasbeeh', {}) });
export const setTasbeeh = (s: TasbeehSettings) => setSetting('tasbeeh', s);

/** Today's counts for both lists (a new day starts empty). */
export const getAzkarProgress = (date: string): Progress => todaysProgress(getSetting<Partial<Progress> | null>('azkarProgress', null), date);
export const setAzkarProgress = (p: Progress) => setSetting('azkarProgress', p);

/** The lists finished so far ('date|morning' / 'date|evening'): dew and firefly lights on the tree. */
export const getAzkarDone = (): string[] => getSetting<string[]>('azkarDone', []);
export const recordAzkarDone = (date: string, time: AzkarTime): string[] => {
  const next = addLog(getAzkarDone(), date, time);
  setSetting('azkarDone', next);
  return next;
};
