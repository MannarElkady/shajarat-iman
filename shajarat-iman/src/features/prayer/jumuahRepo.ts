/** The mosque's Jumu'ah time (D94): 'HH:mm', or null to use the Dhuhr time. */
import { getSetting, setSetting } from '@/db/settingsRepo';

export const getJumuahTime = () => getSetting<string | null>('jumuahTime', null);
export const setJumuahTime = (hhmm: string | null) => setSetting('jumuahTime', hhmm);
