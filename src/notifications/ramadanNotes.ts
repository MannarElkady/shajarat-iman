import * as Notifications from 'expo-notifications';

import i18n from '@/i18n';
import type { DayTimes } from '@/features/prayer/types';
import { ramadanState, suhoorAt } from '@/features/ramadan/ramadan';
import { getSuhoorMin, loadRamadanCtx } from '@/features/ramadan/ramadanRepo';

const PREFIX = 'suhoor|';
const IMPORTANCE_DEFAULT = 5 as Notifications.NotificationChannelInput['importance'];

/** The suhoor reminder (M7): in Ramadan, `suhoorMin` minutes before Fajr, for the next 3 days. Replaced on every reschedule. */
export async function scheduleSuhoor(days: DayTimes[], lang: 'ar' | 'en', paused: boolean, now = Date.now()) {
  const old = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(old.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (paused) return;
  const ctx = loadRamadanCtx();
  const min = getSuhoorMin();
  const t = i18n.getFixedT(lang);
  await Notifications.setNotificationChannelAsync('suhoor', { name: t('ramadan.suhoorChannel'), importance: IMPORTANCE_DEFAULT });
  // The saved days start last month, so look from now.
  for (const d of days.filter((d) => d.fajr > now).slice(0, 4)) {
    if (ramadanState(d.date, ctx).phase !== 'ramadan') continue;
    const at = suhoorAt(d.fajr, min);
    if (at <= now || at > now + 3 * 86_400_000) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${d.date}`,
      content: { title: t('ramadan.suhoorTitle'), body: t('ramadan.suhoorBody', { min }), data: { kind: 'suhoor' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'suhoor' },
    });
  }
}
