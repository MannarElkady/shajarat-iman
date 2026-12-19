/**
 * The «حديث اليوم» card over apps (D172, design §٥٤): on by default at 10:00, set in Settings › الذكر. It never touches the
 * tree, the ladder or the stats, and it stops during «أيام العذر». Backed up with the other settings.
 */
import { getSetting, setSetting } from '@/db/settingsRepo';

export type DailyHadith = { on: boolean; time: string };
export const DAILY_HADITH_KEY = 'dailyHadith';
export const DEFAULT_DAILY_HADITH: DailyHadith = { on: true, time: '10:00' };

export function getDailyHadith(): DailyHadith {
  const v = getSetting<Partial<DailyHadith>>(DAILY_HADITH_KEY, DEFAULT_DAILY_HADITH);
  return { on: typeof v?.on === 'boolean' ? v.on : true, time: typeof v?.time === 'string' && /^\d{1,2}:\d{2}$/.test(v.time) ? v.time : '10:00' };
}

export const setDailyHadith = (v: DailyHadith) => setSetting(DAILY_HADITH_KEY, v);
