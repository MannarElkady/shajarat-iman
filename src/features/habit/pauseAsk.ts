/**
 * The daily question while paused (owner, D104): one quiet notification at a time the user picks,
 * «هل انتهت استراحتك؟» with «نعم، أعد التذكير» / «ليس بعد». Nothing is scheduled when not paused.
 */
import * as Notifications from 'expo-notifications';

import { getSetting } from '@/db/settingsRepo';
import i18n from '@/i18n';
import { DEFAULT_PAUSE_ASK, parseHM } from './pauseTime';

export { DEFAULT_PAUSE_ASK };

/** expo's AndroidImportance.LOW (= 4): quiet, no pop-up. (2 would be NONE, a blocked channel.) */
const IMPORTANCE_LOW = 4 as Notifications.NotificationChannelInput['importance'];

export const PAUSE_ASK_ID = 'pause-ask';
export const PAUSE_ASK_CHANNEL = 'pause_question';
export const PAUSE_ASK_CATEGORY = 'pause-ask';
export const PAUSE_ASK_END = 'end';
export const PAUSE_ASK_KEY = 'pauseAskTime';

/** Replaces the daily question: cancelled when not paused, one daily trigger while paused. */
export async function schedulePauseAsk(paused: boolean, lang: string) {
  await Notifications.cancelScheduledNotificationAsync(PAUSE_ASK_ID).catch(() => undefined);
  if (!paused) return;
  const t = i18n.getFixedT(lang);
  await Notifications.setNotificationChannelAsync(PAUSE_ASK_CHANNEL, { name: t('pauseAsk.channel'), importance: IMPORTANCE_LOW });
  await Notifications.setNotificationCategoryAsync(PAUSE_ASK_CATEGORY, [
    { identifier: PAUSE_ASK_END, buttonTitle: t('pauseAsk.yes'), options: { opensAppToForeground: true } },
    { identifier: 'keep', buttonTitle: t('pauseAsk.no'), options: { opensAppToForeground: false } },
  ]);
  const { hour, minute } = parseHM(getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK));
  await Notifications.scheduleNotificationAsync({
    identifier: PAUSE_ASK_ID,
    content: { title: t('pauseAsk.title'), body: t('pauseAsk.body'), categoryIdentifier: PAUSE_ASK_CATEGORY, data: { kind: 'pause-ask' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: PAUSE_ASK_CHANNEL },
  });
}
