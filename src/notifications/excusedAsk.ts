import type { OverlayEntry } from '../../modules/prayer-overlay';

import { parseHM } from '@/features/habit/pauseTime';
import i18n from '@/i18n';

const DAY = 86_400_000;

/** The next `n` times of a daily 'HH:MM' after `now` (local time). */
export function nextDaily(now: number, hhmm: string, n = 3): number[] {
  const { hour, minute } = parseHM(hhmm);
  const d = new Date(now);
  const first = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0).getTime();
  const start = first > now ? first : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, hour, minute, 0, 0).getTime();
  return Array.from({ length: n }, (_, i) => {
    const t = new Date(start);
    return new Date(t.getFullYear(), t.getMonth(), t.getDate() + i, hour, minute, 0, 0).getTime();
  });
}

const dateOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * «هل انتهت أيام العذر؟» as a card over apps (D172, design §٥٣): silent, once a day at the chosen time, for the next 3 days,
 * only while the days are on. «نعم، انتهت» opens `shajaratiman://excused-end` (the app ends them and re-plans the cards);
 * «ليس بعد» closes it until tomorrow. Without the overlay permission the phone shows it as a notification with both buttons.
 */
export function excusedAskEntries(now: number, paused: boolean, lang: 'ar' | 'en', time: string): OverlayEntry[] {
  if (!paused) return [];
  const t = i18n.getFixedT(lang);
  return nextDaily(now, time).map((at) => {
    const date = dateOf(at);
    return {
      id: `excused|${date}`,
      key: `excused|${date}`,
      date,
      prayer: 'fajr',
      kind: 'excused' as const,
      atMs: at,
      windowEndMs: at + DAY / 2,
      rtl: lang === 'ar',
      prayedStatus: 'prayed' as const,
      s: {
        eyebrow: t('excusedCard.eyebrow'),
        title: t('excusedCard.title'),
        body: t('excusedCard.body'),
        yes: t('excusedCard.yes'),
        no: t('excusedCard.no'),
        note: t('excusedCard.note'),
        channelName: t('pauseAsk.channel'),
        notifTitle: t('pauseAsk.title'),
        notifBody: t('pauseAsk.body'),
        link: 'shajaratiman://excused-end',
      },
    };
  });
}

export { dateOf };
