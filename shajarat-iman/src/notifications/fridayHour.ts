import type { OverlayEntry } from '../../modules/prayer-overlay';

import { isFriday } from '@/features/prayer/jumuah';
import type { DayTimes } from '@/features/prayer/types';
import { getItem } from '@/features/hadith/heenIndex';
import i18n from '@/i18n';
import type { DigitStyle } from '@/lib/digits';
import { formatClock } from '@/lib/format';

/** «فيه ساعة لا يوافقها عبدٌ مسلمٌ…» (agreed upon), shown word for word from the bundled library. */
export const FRIDAY_HADITH = '65753';
const HOUR = 3_600_000;

/** The last hour before Maghrib of a Friday. */
export const fridayHour = (day: DayTimes) => ({ from: day.maghrib - HOUR, to: day.maghrib });

/**
 * «ساعة الإجابة» (design §٤٥): one quiet notification an hour before Maghrib, for the Fridays in the next 8 days, shown by
 * the phone itself so its buttons work with the app closed. It disappears at Maghrib. Nothing when the switch is off.
 */
export function fridayHourEntries(now: number, days: DayTimes[], on: boolean, lang: 'ar' | 'en', digits: DigitStyle): OverlayEntry[] {
  if (!on) return [];
  const t = i18n.getFixedT(lang);
  return days
    .filter((d) => isFriday(d.date))
    .map((d) => ({ date: d.date, ...fridayHour(d) }))
    .filter((d) => d.from > now && d.from <= now + 8 * 24 * HOUR)
    .map((d) => ({
      id: `friday|${d.date}`,
      key: `friday|${d.date}`,
      date: d.date,
      prayer: 'asr',
      kind: 'friday' as const,
      atMs: d.from,
      windowEndMs: d.to,
      rtl: lang === 'ar',
      prayedStatus: 'prayed' as const,
      s: {
        notifTitle: t('ijaba.title', { time: formatClock(d.to, digits) }),
        notifBody: t('ijaba.body', { text: getItem(FRIDAY_HADITH)?.ar ?? '' }),
        read: t('ijaba.read'),
        ok: t('ijaba.ok'),
        channelName: t('ijaba.channel'),
        link: `shajaratiman://hadith/h/${FRIDAY_HADITH}`,
      },
    }));
}
