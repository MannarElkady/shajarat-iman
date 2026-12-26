import type { OverlayEntry } from '../../modules/prayer-overlay';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { DEFAULT_CARD_PREFS, type CardPrefs } from '@/features/prayer/cardPrefs';
import { nameKey } from '@/features/prayer/jumuah';
import { PRAYERS, type DayTimes, type Prayer } from '@/features/prayer/types';
import i18n from '@/i18n';
import { defaultDigitsFor, localizeDigits, type DigitStyle } from '@/lib/digits';
import { formatClock } from '@/lib/format';

/** The always-on display switch (design §٤٤). Off until the person turns it on. */
export const getLiveNext = (): boolean => getSetting<boolean>('liveNext', false);
export const setLiveNext = (on: boolean) => setSetting('liveNext', on);

const DAY = 86_400_000;
/** The minutes before the prayer at which the second line changes, from the chosen lead time. */
export const liveSteps = (leadMin: number): number[] => [leadMin, ...[45, 30, 20, 10, 5].filter((m) => m < leadMin)];

/**
 * The always-on display (design §٤٤, Android 16 Live Update): one silent ongoing notification that names the next
 * prayer, «العصر ٢:٣٧», with the minutes left drawn by the phone. Each entry starts the chosen time (30 minutes by default) before its prayer (never
 * before the previous one) and ends at it; the native scheduler shows the current one at once. Sunrise is not a prayer:
 * after Fajr the next one is Dhuhr (or Jumu'ah on Friday). Nothing when the switch is off.
 * The phone draws it, so it is in the phone's language, not the app's: both texts are sent and the native side picks when it
 * shows it (the app's language on a phone in a third one). `left60`…`left5` are the second line as the time gets closer.
 */
export function liveNextEntries(now: number, days: DayTimes[], on: boolean, lang: 'ar' | 'en', digits: DigitStyle, choice: CardPrefs['live'] = DEFAULT_CARD_PREFS.live, horizonDays = 30): OverlayEntry[] {
  if (!on) return [];
  const words = (l: 'ar' | 'en', prayer: Prayer, date: string, at: number) => {
    const t = i18n.getFixedT(l);
    const style = l === lang ? digits : defaultDigitsFor(l);
    const left = (key: string, n: number) => t(`live.${key}`, { n: localizeDigits(n, style) });
    return {
      title: t('live.title', { name: t(`prayers.${nameKey(prayer, date)}`), time: formatClock(at, style) }),
      // Arabic counts 3–10 differently («دقائق»).
      ...Object.fromEntries(liveSteps(choice.leadMin).map((n) => [`left${n}`, left(n <= 5 ? 'underLast' : n <= 10 ? 'underFew' : 'underMany', n)])),
      channelName: t('live.channel'),
    };
  };
  const steps = days
    .flatMap((d) => PRAYERS.map((p) => ({ date: d.date, prayer: p as Prayer, at: d[p] })))
    .sort((a, b) => a.at - b.at);
  const out: OverlayEntry[] = [];
  steps.forEach((s, i) => {
    if (s.at <= now || s.at > now + horizonDays * DAY || !choice.prayers.includes(s.prayer)) return;
    const from = Math.max(s.at - choice.leadMin * 60_000, i > 0 ? steps[i - 1].at : 0);
    out.push({
      id: `live|${s.date}|${s.prayer}`,
      key: `live|${s.date}|${s.prayer}`,
      date: s.date,
      prayer: s.prayer,
      kind: 'live',
      atMs: from,
      windowEndMs: s.at,
      rtl: lang === 'ar',
      prayedStatus: 'prayed',
      s: {
        ...Object.fromEntries((['ar', 'en'] as const).flatMap((l) => Object.entries(words(l, s.prayer, s.date, s.at)).map(([k, v]) => [`${k}_${l}`, v]))),
        leadMin: String(choice.leadMin),
      },
    });
  });
  return out;
}
