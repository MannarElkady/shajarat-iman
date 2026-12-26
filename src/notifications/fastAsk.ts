import * as Notifications from 'expo-notifications';

import type { OverlayEntry } from '../../modules/prayer-overlay';

import { forTheMonth, openSpell } from '@/features/ramadan/owed';
import { loadFastLog } from '@/features/ramadan/owedRepo';
import { ramadanState } from '@/features/ramadan/ramadan';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';
import i18n from '@/i18n';
import { dateOf, nextDaily } from './excusedAsk';

const PREFIX = 'fast-ask|';
export const FAST_ASK_CATEGORY = 'fast-ask';
export const FAST_ASK_YES = 'back';

/**
 * «هل عدت إلى الصيام؟», once a day while «أكثر من يوم» is open, the way «أيام العذر» is asked: the same time, silent, for
 * the next 3 days of this Ramadan. It never names the reason. «نعم» opens `shajaratiman://fast-back`; no answer keeps the
 * days counting.
 */
export function fastAskEntries(now: number, lang: 'ar' | 'en', time: string): OverlayEntry[] {
  const ctx = loadRamadanCtx();
  const open = openSpell(dateOf(now), loadFastLog(), ctx);
  if (!open || forTheMonth(open.spell.reason)) return [];
  const t = i18n.getFixedT(lang);
  return nextDaily(now, time)
    .filter((at) => dateOf(at) > open.spell.start && ramadanState(dateOf(at), ctx).phase === 'ramadan')
    .map((at) => {
      const date = dateOf(at);
      return {
        id: `fastback|${date}`,
        key: `fastback|${date}`,
        date,
        prayer: 'fajr',
        kind: 'fastback' as const,
        atMs: at,
        windowEndMs: at + 12 * 3_600_000,
        rtl: lang === 'ar',
        prayedStatus: 'prayed' as const,
        s: {
          eyebrow: t('fasting.askEyebrow'),
          title: t('fasting.askTitle'),
          body: t('fasting.askBody'),
          yes: t('fasting.askYes'),
          no: t('fasting.askNo'),
          note: t('excusedCard.note'),
          channelName: t('fasting.askChannel'),
          notifTitle: t('fasting.askTitle'),
          notifBody: t('fasting.askBody'),
          link: 'shajaratiman://fast-back',
        },
      };
    });
}

/** Where there is no card over apps (iPhone): the same question as a notification with both answers. */
export async function scheduleFastAsk(entries: OverlayEntry[], lang: 'ar' | 'en') {
  const old = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(old.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!entries.length) return;
  const t = i18n.getFixedT(lang);
  await Notifications.setNotificationChannelAsync('fast_question', { name: t('fasting.askChannel'), importance: 2 as Notifications.NotificationChannelInput['importance'] });
  await Notifications.setNotificationCategoryAsync(FAST_ASK_CATEGORY, [
    { identifier: FAST_ASK_YES, buttonTitle: t('fasting.askYes'), options: { opensAppToForeground: true } },
    { identifier: 'keep', buttonTitle: t('fasting.askNo'), options: { opensAppToForeground: false } },
  ]);
  for (const e of entries) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${e.date}`,
      content: { title: e.s.notifTitle, body: e.s.notifBody, categoryIdentifier: FAST_ASK_CATEGORY, data: { kind: 'fast-ask' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: e.atMs, channelId: 'fast_question' },
    });
  }
}
