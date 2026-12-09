import * as Notifications from 'expo-notifications';

import i18n from '@/i18n';
import { dayInfo, dayNameKey, fastReminders, occasionReminders } from '@/features/calendar/events';
import { calendarShift, loadDayReminders, loadReminders } from '@/features/calendar/remindRepo';
import { localDayKey } from '@/lib/dates';

const PREFIX = 'fast|';
const IMPORTANCE_DEFAULT = 5 as Notifications.NotificationChannelInput['importance'];

/**
 * The evening reminders of the Islamic calendar (M9, D149): the evening before each enabled fast (Arafah, Ashura, six of
 * Shawwal, the ten days of Dhul-Hijjah, White Days, Mondays and Thursdays) and the occasion nights (the crescent, the last
 * ten nights, the Eid eves). The next 30–45 days, replaced on every reschedule; none while paused.
 */
export async function scheduleFastReminders(lang: 'ar' | 'en', paused: boolean, now = Date.now()) {
  const old = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(old.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (paused) return;
  const t = i18n.getFixedT(lang);
  const today = localDayKey(new Date(now));
  const settings = loadReminders();
  const shift = calendarShift();
  const fasts = fastReminders(today, now, settings, shift);
  const occ = occasionReminders(today, now, settings, shift);
  const mine = loadDayReminders(today).filter((d) => d <= localDayKey(new Date(now + 400 * 86_400_000)));
  if (!fasts.length && !occ.length && !mine.length) return;
  await Notifications.setNotificationChannelAsync('fasting', { name: t('calendar.fastChannel'), importance: IMPORTANCE_DEFAULT });
  for (const r of fasts) {
    const what = t(`calendar.fast_${r.ids[0]}`);
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${r.fastDate}`,
      content: { title: t('calendar.remindTitle', { what }), body: t('calendar.remindBody'), data: { kind: 'fast', url: '/calendar' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.atMs, channelId: 'fasting' },
    });
  }
  for (const r of occ) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}occ|${r.date}|${r.kind}`,
      content: { title: t(`calendar.occT_${r.kind}`), body: t(`calendar.occB_${r.kind}`), data: { kind: 'fast', url: '/calendar' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.atMs, channelId: 'fasting' },
    });
  }
  // «ذكّرني»: single days chosen in the day sheet — the evening before, at the same time as the others (D150).
  for (const date of mine) {
    const info = dayInfo(date, shift);
    const key = info ? dayNameKey(info) : null;
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = settings.time.split(':').map(Number);
    const atMs = new Date(y, m - 1, d - 1, hh, mm).getTime();
    if (!key || atMs <= now) continue;
    const sunnah = info?.sunnah[0];
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}day|${date}`,
      content: { title: t('calendar.remindTitle', { what: t(key) }), body: sunnah ? t(`calendar.sn_${sunnah}`) : t('calendar.remindBody'), data: { kind: 'fast', url: '/calendar' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: atMs, channelId: 'fasting' },
    });
  }
}
