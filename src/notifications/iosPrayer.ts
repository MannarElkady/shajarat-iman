/**
 * The prayer times on iPhone. Apple allows no card over other apps and plays at most 30 seconds, so the
 * same plan as Android becomes notifications with buttons, sounding the opening takbir (never a cut adhan). An iPhone keeps only the soonest 64 waiting
 * notifications of an app and drops the rest, so this file shares out those places.
 */
import * as Notifications from 'expo-notifications';

import type { Answer } from '@/features/prayer/log';
import i18n from '@/i18n';

import { PrayerAlarm, type AlarmRequest } from '../../modules/prayer-alarm';

import type { OverlayEntry } from '../../modules/prayer-overlay';

export const IOS_PREFIX = 'prayer-';
const LIMIT = 64;
/** Six days of adhans; the other places hold the gentle cards and the coming re-asks and follow-ups. */
const ADHANS = 30;
/** Azkar, Duha/Qiyam and the Friday hour first; the tasbeeh, which is frequent, takes what they leave. */
const GENTLE = 12;
const CATEGORY = 'prayer';
const FOLLOW_CATEGORY = 'prayer-follow';

export type IosPlan = { chosen: OverlayEntry[]; /** When to ask for the app to be opened, or null. */ keepAt: number | null };

/**
 * Pure: which entries get one of the `free` places. One is kept for the «open the app» reminder, then
 * the adhans, then the soonest gentle ones, then everything that asks about a prayer (re-asks, follow-ups).
 * Every answer, opening and background run shares them out again, so the coming hours are always covered.
 */
export function pickIos(entries: OverlayEntry[], free: number): IosPlan {
  const slots = Math.max(0, free - 1);
  const soonest = (kinds: string[]) => entries.filter((e) => kinds.includes(e.kind)).sort((a, b) => a.atMs - b.atMs);
  const adhans = soonest(['adhan']).slice(0, Math.min(ADHANS, slots));
  const gentle = [...soonest(['azkar', 'nafl', 'friday']), ...soonest(['tasbeeh'])].slice(0, Math.min(GENTLE, slots - adhans.length));
  const chosen = [...adhans, ...gentle, ...soonest(['followup', 'anchor', 'quran', 'reask']).slice(0, slots - adhans.length - gentle.length)];
  // A day before the last adhan (5 prayers back), so there is still time to open the app.
  const nearEnd = adhans[adhans.length - 6];
  return { chosen: chosen.sort((a, b) => a.atMs - b.atMs), keepAt: nearEnd ? nearEnd.atMs + 10 * 60_000 : null };
}

/** The chosen chime; an iPhone plays only the app's own two. */
const toneFile = (e: OverlayEntry) => (e.s.tone === 'tone' ? 'ios_tone.wav' : 'ios_reminder.wav');

/** The sound file of one notification; false = silent. An iPhone cannot vibrate without a sound. */
export function iosSound(e: OverlayEntry): string | false {
  if (e.kind !== 'adhan') {
    const choice = e.s.cardSound ?? (e.kind === 'followup' ? e.s.followSound : undefined);
    return choice === 'silent' || choice === 'vibrate' ? false : toneFile(e);
  }
  const sound = e.s.sound ?? 'full';
  if (sound === 'silent') return false;
  if (sound.startsWith('voice:')) return `ios_voice_${sound.slice(6)}.wav`;
  // The person's own file cannot be a notification sound: the bundled adhan plays instead.
  return sound === 'tone' ? 'ios_tone.wav' : 'ios_adhan.wav';
}

/** The bundled file the app itself plays for a sound choice; null = silent. */
export function soundFile(sound: string): string | null {
  if (sound === 'silent') return null;
  if (sound === 'short') return 'ios_adhan.wav';
  if (sound === 'tone') return 'ios_tone.wav';
  if (sound === 'reminder') return 'ios_reminder.wav';
  return fullAdhanFile(sound);
}

/** The whole-adhan file of a sound choice; null for the short sounds and silence. */
export function fullAdhanFile(sound: string | undefined): string | null {
  const s = sound ?? 'full';
  if (s === 'full') return 'ios_full_adhan.wav';
  return s.startsWith('voice:') ? `ios_full_voice_${s.slice(6)}.wav` : null;
}

/** The adhans that can ring whole as a system alarm. */
export function fullAlarms(chosen: OverlayEntry[], openTitle = ''): { id: string; request: AlarmRequest }[] {
  return chosen.flatMap((e) => {
    const sound = e.kind === 'adhan' ? fullAdhanFile(e.s.sound) : null;
    return sound ? [{ id: e.id, request: { atMs: e.atMs, title: e.s.notifTitle, openTitle, sound } }] : [];
  });
}

/** What a button on the notification records; null = nothing (a plain tap, «later», or too late). */
export function iosAnswer(action: string, data: Record<string, unknown> | undefined, now: number): Answer | null {
  if (data?.kind !== 'prayer' || (action !== 'prayed' && action !== 'qada')) return null;
  const { date, prayer, prayedStatus, windowEndMs } = data as { date: string; prayer: string; prayedStatus: 'prayed' | 'late'; windowEndMs: number };
  // «صليت» on an old notification says nothing about that prayer's time: the app's own list is for that.
  if (action === 'prayed' && now > windowEndMs) return null;
  return { date, prayer, status: action === 'qada' ? 'qada_pending' : prayedStatus, source: 'notification', atMs: now };
}

const PRAYER_KINDS = ['adhan', 'reask', 'followup', 'anchor'];
const NAFL_CATEGORY = 'prayer-nafl';

/** The answers the native side saved from notification buttons. */
export function keptAnswers(): Answer[] {
  return PrayerAlarm.drainAnswers().flatMap((k) => iosAnswer(k.action, { ...k, kind: 'prayer' }, k.atMs) ?? []);
}

// No button opens the app: the answer is saved where it is pressed, as on Android.
async function setButtons(chosen: OverlayEntry[]) {
  const button = (identifier: string, buttonTitle: string, opensAppToForeground = false) => ({ identifier, buttonTitle, options: { opensAppToForeground } });
  const e = chosen.find((c) => PRAYER_KINDS.includes(c.kind));
  if (e) {
    await Notifications.setNotificationCategoryAsync(CATEGORY, [button('prayed', e.s.prayed), button('later', e.s.later), button('qada', e.s.qada)]);
    await Notifications.setNotificationCategoryAsync(FOLLOW_CATEGORY, [button('prayed', e.s.prayed), button('qada', e.s.qada)]);
  }
  const nafl = chosen.find((c) => c.kind === 'nafl');
  if (nafl) await Notifications.setNotificationCategoryAsync(NAFL_CATEGORY, [button('prayed', nafl.s.prayed), button('later', nafl.s.later)]);
}

/** A chime, or silence, for the cards that are silent unless chosen. */
const chime = (e: OverlayEntry, choice: string | undefined) => (choice === 'chime' ? toneFile(e) : false);

/** What one entry says, how it sounds and what a tap does. */
export function iosContent(e: OverlayEntry, ringing = false): Notifications.NotificationContentInput {
  const c = content(e, ringing);
  // Every notification says when it stops mattering, so the app can clear it then.
  return { ...c, data: { ...c.data, windowEndMs: e.windowEndMs } };
}

/** An iPhone keeps a delivered notification for ever; Android removes its own when the time passes. */
export async function clearExpired(now = Date.now()) {
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  const old = shown.filter((n) => Number(n.request.content.data?.windowEndMs) < now);
  await Promise.all(old.map((n) => Notifications.dismissNotificationAsync(n.request.identifier)));
}

function content(e: OverlayEntry, ringing: boolean): Notifications.NotificationContentInput {
  const s = e.s;
  if (e.kind === 'quran') {
    // Tonight's story; while a prayer of the day is missing, it says which (as Android does).
    const need = (JSON.parse(s.storyNeed || '[]') as { text: string }[])[0];
    return { title: need ? s.storyGateTitle : s.quranTitle, body: need ? need.text : s.quranBody, sound: 'ios_reminder.wav', data: { kind: 'link', id: e.id, url: need ? '/makeup' : '/tonight' } };
  }
  if (e.kind === 'azkar') return { title: s.notifTitle, body: s.notifBody, sound: chime(e, s.azkarSound), data: { kind: 'link', id: e.id, url: `/azkar?time=${s.time}` } };
  if (e.kind === 'friday') return { title: s.notifTitle, body: s.notifBody, sound: 'ios_reminder.wav', data: { kind: 'link', id: e.id, url: s.link.replace('shajaratiman:/', '') } };
  if (e.kind === 'tasbeeh') return { title: s.text, sound: false, interruptionLevel: 'passive' };
  const data = { kind: 'prayer', date: e.date, prayer: e.prayer, prayedStatus: e.prayedStatus };
  if (e.kind === 'nafl') return { title: s.notifTitle, body: s.notifBody, sound: chime(e, s.naflSound), categoryIdentifier: NAFL_CATEGORY, data };
  return {
    title: s.notifTitle,
    body: s.notifBody,
    sound: ringing ? false : iosSound(e),
    categoryIdentifier: e.kind === 'followup' ? FOLLOW_CATEGORY : CATEGORY,
    interruptionLevel: e.kind === 'adhan' ? 'timeSensitive' : 'active',
    data,
  };
}

/**
 * Replaces the waiting notifications of the plan (prayers and gentle cards). Call it after every other
 * notification is scheduled: it takes the places they leave. An empty list (paused) only removes what was there.
 * With `fullAdhan` (the person turned it on), the adhans also ring whole as system alarms.
 */
export async function scheduleIosPrayers(entries: OverlayEntry[], lang: 'ar' | 'en', fullAdhan = false) {
  await clearExpired();
  const waiting = await Notifications.getAllScheduledNotificationsAsync();
  const mine = waiting.filter((n) => n.identifier.startsWith(IOS_PREFIX));
  await Promise.all(mine.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  const { chosen, keepAt } = pickIos(entries, LIMIT - (waiting.length - mine.length));
  // Replaced even when off or empty, so no old alarm stays behind.
  const alarms = fullAdhan ? fullAlarms(chosen, i18n.getFixedT(lang)('ios.open')) : [];
  const accepted = await PrayerAlarm.replace(alarms.map((a) => a.request)).catch(() => 0);
  // The alarm is their sound, so their notification stays quiet.
  const ringing = new Set(alarms.slice(0, accepted).map((a) => a.id));
  if (!entries.length) return;
  await setButtons(chosen);
  const date = Notifications.SchedulableTriggerInputTypes.DATE;
  for (const e of chosen) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${IOS_PREFIX}${e.id}`,
      content: iosContent(e, ringing.has(e.id)),
      trigger: { type: date, date: e.atMs },
    });
  }
  if (keepAt) {
    const t = i18n.getFixedT(lang);
    await Notifications.scheduleNotificationAsync({
      identifier: `${IOS_PREFIX}keep`,
      content: { title: t('ios.keepTitle'), body: t('ios.keepBody') },
      trigger: { type: date, date: keepAt },
    });
  }
}
