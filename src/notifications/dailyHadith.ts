import * as Notifications from 'expo-notifications';

import type { OverlayEntry } from '../../modules/prayer-overlay';

import type { DailyHadith } from '@/features/hadith/dailySettings';
import { getHadith, type HeenRecord } from '@/features/hadith/heen';
import { getCategory } from '@/features/hadith/heenIndex';
import { label } from '@/features/hadith/text';
import { hadithOfDay } from '@/features/hadith/today';
import i18n from '@/i18n';
import { dateOf, nextDaily } from './excusedAsk';

const HOUR = 3_600_000;
export const DAILY_HADITH_PREFIX = 'daily-hadith-';
const CHANNEL = 'daily_hadith';

export type DailyHadithSlot = { date: string; atMs: number; id: string };

/** The next 3 days of «حديث اليوم» at the chosen time; none when off or during «أيام العذر» (D172). Pure. */
export function dailyHadithPlan(now: number, cfg: DailyHadith, paused: boolean): DailyHadithSlot[] {
  if (!cfg.on || paused) return [];
  return nextDaily(now, cfg.time).map((atMs) => {
    const date = dateOf(atMs);
    return { date, atMs, id: hadithOfDay(date).id };
  });
}

type Rec = Pick<HeenRecord, 'x' | 'k' | 'g' | 'en'>;

/**
 * «حديث اليوم» over apps (D172, design §٥٤): the hadith word for word (HadeethEnc's own English when the app is in English and
 * it has one), its topic, its own source and grade, «اقرأ الشرح» (its page) and «حسنًا». Silent; nothing is
 * recorded and the tree never changes. It closes by itself three hours later. Pure.
 */
export function dailyHadithEntries(plan: DailyHadithSlot[], recs: Record<string, Rec | null>, lang: 'ar' | 'en'): OverlayEntry[] {
  const t = i18n.getFixedT(lang);
  return plan.flatMap((p) => {
    const r = recs[p.id];
    if (!r) return [];
    const en = lang === 'en' && r.en?.x ? r.en : null;
    const item = hadithOfDay(p.date);
    const cat = item.cats[0] ? getCategory(item.cats[0]) : undefined;
    const text = en ? en.x : r.x;
    return [
      {
        id: `hadith|${p.date}`,
        key: `hadith|${p.date}`,
        date: p.date,
        prayer: 'fajr',
        kind: 'hadith' as const,
        atMs: p.atMs,
        windowEndMs: p.atMs + 3 * HOUR,
        rtl: lang === 'ar',
        prayedStatus: 'prayed' as const,
        s: {
          eyebrow: cat ? (lang === 'en' ? cat.en : cat.ar) : t('dailyHadith.title'),
          title: t('dailyHadith.title'),
          text,
          source: `${label(en ? en.k : r.k)} · ${label(en ? en.g : r.g)}`,
          note: t('dailyHadith.note'),
          read: t('dailyHadith.read'),
          ok: t('dailyHadith.ok'),
          channelName: t('dailyHadith.channel'),
          notifTitle: t('dailyHadith.title'),
          notifBody: text,
          link: `shajaratiman://hadith/h/${p.id}`,
        },
      },
    ];
  });
}

/** The records of a plan (each read from the bundled library). */
export async function loadDailyRecords(plan: DailyHadithSlot[]): Promise<Record<string, Rec | null>> {
  const out: Record<string, Rec | null> = {};
  for (const p of plan) if (!(p.id in out)) out[p.id] = await getHadith(p.id).catch(() => null);
  return out;
}

/** iOS (no card over apps): the same hadith as a quiet notification a day for 3 days; a tap opens its page. */
export async function scheduleDailyHadithNotifications(entries: OverlayEntry[], lang: 'ar' | 'en') {
  const old = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(old.filter((n) => n.identifier.startsWith(DAILY_HADITH_PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!entries.length) return;
  const t = i18n.getFixedT(lang);
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: t('dailyHadith.channel'), importance: 5 as Notifications.NotificationChannelInput['importance'] });
  for (const e of entries) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${DAILY_HADITH_PREFIX}${e.date}`,
      content: { title: e.s.notifTitle, body: e.s.notifBody, ...(e.s.cardSound === 'chime' ? { sound: e.s.tone === 'tone' ? 'ios_tone.wav' : 'ios_reminder.wav' } : {}), data: { kind: 'hadith', windowEndMs: e.windowEndMs, url: `/hadith/h/${e.s.link.split('/').pop()}` } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: e.atMs, channelId: CHANNEL },
    });
  }
}
