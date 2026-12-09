import type { OverlayEntry } from '../../modules/prayer-overlay';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { nameKey } from '@/features/prayer/jumuah';
import { PRAYERS, type DayTimes, type Prayer } from '@/features/prayer/types';
import i18n from '@/i18n';
import type { DigitStyle } from '@/lib/digits';
import { formatClock } from '@/lib/format';

/** The always-on display switch (design §٤٤). Off until the person turns it on. */
export const getLiveNext = (): boolean => getSetting<boolean>('liveNext', false);
export const setLiveNext = (on: boolean) => setSetting('liveNext', on);

const DAY = 86_400_000;

/**
 * The always-on display (design §٤٤, Android 16 Live Update): one silent ongoing notification that always names the next
 * prayer, «العصر ٢:٣٧» with a countdown drawn by the phone. Each entry starts at the previous prayer and ends at its own,
 * where the next one takes over; the native scheduler shows the current one at once. Sunrise is not a prayer: after Fajr
 * the next one is Dhuhr (or Jumu'ah on Friday). Nothing when the switch is off.
 */
export function liveNextEntries(now: number, days: DayTimes[], on: boolean, lang: 'ar' | 'en', digits: DigitStyle, horizonDays = 3): OverlayEntry[] {
  if (!on) return [];
  const t = i18n.getFixedT(lang);
  const steps = days
    .flatMap((d) => PRAYERS.map((p) => ({ date: d.date, prayer: p as Prayer, at: d[p] })))
    .sort((a, b) => a.at - b.at);
  const out: OverlayEntry[] = [];
  steps.forEach((s, i) => {
    if (s.at <= now || s.at > now + horizonDays * DAY) return;
    // The first prayer in the list has nothing before it: it starts now.
    const from = i > 0 ? steps[i - 1].at : now;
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
        title: t('live.title', { name: t(`prayers.${nameKey(s.prayer, s.date)}`), time: formatClock(s.at, digits) }),
        body: t('live.body'),
        channelName: t('live.channel'),
      },
    });
  });
  return out;
}
