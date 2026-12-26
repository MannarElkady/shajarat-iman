/**
 * Builds the localized prayer cards and hands them to the native module (F10). Replaces the
 * M2 expo-notifications adhan (D57).
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getSetting } from '@/db/settingsRepo';
import { DEFAULT_PAUSE_ASK, PAUSE_ASK_KEY, schedulePauseAsk } from '@/features/habit/pauseAsk';
import { getDailyHadith } from '@/features/hadith/dailySettings';
import { PrayerOverlay, type OverlayEntry } from '../../modules/prayer-overlay';
import { AT_TIME, isCueKey, type Anchor } from '@/features/habit/anchors';
import { prevOccurrenceKey } from '@/features/habit/comeback';
import { SUNNAH, SUNNAH_HOST } from '@/features/habit/invite';
import { AFTER_ADHAN, duaForDay, WUDU } from '@/features/habit/duas';
import { undoWhen } from '@/features/prayer/alerts';
import { DEFAULT_SOUND, gainFor, soundFor, type SoundSettings } from '@/features/habit/sound';
import { alertsFor, type AlertSettings } from '@/features/prayer/alerts';
import { isFriday } from '@/features/prayer/jumuah';
import type { DayTimes, Prayer } from '@/features/prayer/types';
import { loadReminders } from '@/features/calendar/remindRepo';
import i18n from '@/i18n';
import { pluralForm } from '@/lib/plural';
import { localizeDigits, type DigitStyle } from '@/lib/digits';

import { DEFAULT_AZKAR, DEFAULT_TASBEEH, type AzkarSettings, type TasbeehSettings } from '@/features/azkar/azkar';
import { azkarEntries } from './azkar';
import { getMute, muteEntries } from '@/features/mute/plan';
import { naflCards, toNaflEntry } from './nafl';
import { scheduleFastReminders } from './fastNotes';
import { dailyHadithEntries, dailyHadithPlan, loadDailyRecords, scheduleDailyHadithNotifications } from './dailyHadith';
import { excusedAskEntries } from './excusedAsk';
import { fastAskEntries, scheduleFastAsk } from './fastAsk';
import { fridayHourEntries } from './fridayHour';
import { scheduleIosPrayers } from './iosPrayer';
import { getLiveNext, liveNextEntries } from './liveNext';
import { DEFAULT_CARD_PREFS, withCardPrefs, type CardPrefs } from '@/features/prayer/cardPrefs';
import { scheduleSuhoor } from './ramadanNotes';
import { ADHAN_PREFIX, buildCardPlan, cardKey, jumuahReminders, quranReminders, type PlannedCard } from './schedule';

/** Identifiers of the Friday reminders (D93), scheduled with expo-notifications. */
export const JUMUAH_PREFIX = 'jumuah-';
/** `AndroidImportance.DEFAULT` (the enum is not visible to the import linter). */
const IMPORTANCE_DEFAULT = 5 as Notifications.NotificationChannelInput['importance'];

/** Tonight's story as the Isha card and the reminder need it (F04, F07). */
export type CardStory = {
  title: string;
  /** «٥ آيات» or «الجزء ٢ من ٧». */
  meta: string;
  /** Opened on an earlier day and not finished: readable whatever today's prayers are. */
  carried: boolean;
  /** Focus prayers (not Isha) still missing for that date. */
  need: Prayer[];
  awakeCount: number;
};

export type CardContext = {
  lang: 'ar' | 'en';
  digits: DigitStyle;
  followUpMin?: number;
  sound?: SoundSettings;
  anchors?: Anchor[];
  /** «استراحة» (F03): no cards at all while a pause is open. */
  paused?: boolean;
  /** The app's appearance: the native card follows it ('system' = the phone's setting at fire time). */
  theme?: 'system' | 'night' | 'light';
  /** 'silent' (default) | 'chime' | 'vibrate' for the Duha / Qiyam cards. */
  naflSound?: string;
  /** Unlocked sunnah keys (F03): a chip on the host prayer's card. */
  sunnah?: string[];
  /** For the comeback card: the days, when tracking began, and paused days. */
  days?: DayTimes[];
  trackingStartMs?: number;
  isPaused?: (date: string) => boolean;
  /** Tonight's story per date (null = nothing to offer). */
  story?: (date: string) => CardStory | null;
  /** Minutes after Isha for the story reminder (default 20). */
  quranOffsetMin?: number;
  /** The 'date|prayer' keys that will be missed when the card shows (the make-up reminder). */
  missed?: (atMs: number) => string[];
  /** The mosque's Jumu'ah time ('HH:mm', D94); null = the Dhuhr time. */
  jumuahTime?: string | null;
  /** The owner's alert settings (D101). */
  alerts?: AlertSettings;
  /** Morning/evening azkar cards and the tasbeeh whisper (M12). */
  azkar?: AzkarSettings;
  tasbeeh?: TasbeehSettings;
  /** How each card shows and sounds, and the lock screen's choices. */
  cards?: CardPrefs;
};

/**
 * The make-up reminder (D-QadaClock): a strip under the card's buttons and a line in the notification.
 * It reminds and opens the app's list; the native side shows it only for keys still open at that moment.
 */
function makeUpTexts(c: PlannedCard, ctx: CardContext): Record<string, string> {
  // Far ahead, what will still be open then is not known.
  if (c.kind === 'anchor' || c.far) return {};
  const keys = ctx.missed?.(c.atMs) ?? [];
  if (!keys.length) return {};
  const t = i18n.getFixedT(ctx.lang);
  const one: Record<string, string> = {};
  for (const k of keys) one[k] = t('card.makeUpOne', { prayer: t(`prayers.${k.slice(11)}`) });
  const many = ['', ''];
  for (let n = 2; n <= keys.length; n++) many.push(t(`qada.listTitle_${pluralForm(n, ctx.lang)}`, { n: localizeDigits(n, ctx.digits) }));
  return {
    makeUpKeys: JSON.stringify(keys),
    makeUpOne: JSON.stringify(one),
    makeUpMany: JSON.stringify(many),
    makeUpTail: t('card.makeUpTail'),
    makeUpOpen: t('card.makeUpOpen'),
    makeUpAction: t('card.makeUpAction'),
  };
}

/** The texts of the story box on the Isha card and of the reminder. */
function storyTexts(c: PlannedCard, ctx: CardContext): Record<string, string> {
  const story = c.prayer === 'isha' && !c.far ? ctx.story?.(c.date) : null;
  if (!story) return {};
  const t = i18n.getFixedT(ctx.lang);
  return {
    storyReady: t('card.storyReady'),
    storyMeta: `${story.title} · ${story.meta}`,
    storyRead: t('card.storyRead'),
    storyGateTitle: t('card.storyGateTitle'),
    storyMakeUp: t('card.storyMakeUp'),
    storyChannel: t('card.quranChannel'),
    // «هدف اليوم ٢ من ٢ اكتمل» only when tonight's part depends on the target.
    storyHint: story.carried ? '' : t('card.storyHint', { n: localizeDigits(story.awakeCount, ctx.digits) }),
    storyNeed: JSON.stringify(story.need.map((p) => ({ key: cardKey(c.date, p), text: t('tonight.gateMakeUp', { prayer: t(`prayers.${p}`) }) }))),
    quranTitle: t('card.quranTitle', { title: story.title }),
    quranBody: story.meta,
  };
}

/** The sunnah chips of one prayer's card, as the JSON string the native card reads. */
function sunnahChips(prayer: Prayer, unlocked: string[], lang: 'ar' | 'en') {
  const t = i18n.getFixedT(lang);
  return JSON.stringify(
    SUNNAH.filter((k) => SUNNAH_HOST[k] === prayer && unlocked.includes(k)).map((k) => ({
      key: k,
      title: k === 'sunnah_witr' ? t('sunnah.askWitr') : t('sunnah.ask'),
      line: `${t(`sunnah.line.${k}`)} · ${t('sunnah.leaf')}`,
    })),
  );
}

/** «بعد الغداء» / «قبل النوم» / «بعد {my words}». */
export function cueWhen(cue: string, lang: 'ar' | 'en') {
  const t = i18n.getFixedT(lang);
  return isCueKey(cue) ? t(`cueWhen.${cue}`) : t('cueWhen.custom', { text: cue });
}

/** 'HH:mm' → «٨:٣٠ م» / "8:30 pm". */
export function formatHM(hhmm: string, lang: 'ar' | 'en', digits: DigitStyle) {
  const [h, m] = hhmm.split(':').map(Number);
  const t = i18n.getFixedT(lang);
  const text = `${h % 12 || 12}:${String(m).padStart(2, '0')}`;
  return `${localizeDigits(text, digits)} ${h < 12 ? t('plan.am') : t('plan.pm')}`;
}

/** The texts and sound of one card (all strings, already localized). */
export function cardTexts(c: PlannedCard, ctx: CardContext): Record<string, string> {
  const t = i18n.getFixedT(ctx.lang);
  const lang = ctx.lang;
  // Friday Dhuhr is Jumu'ah (D92). Its follow-up points to Dhuhr: Jumu'ah has no qada of its own.
  const friday = c.prayer === 'dhuhr' && isFriday(c.date);
  const prayer = t(`prayers.${friday ? 'jumuah' : c.prayer}`);
  const dua = duaForDay(c.date);
  const anchor = ctx.anchors?.find((a) => a.prayer === c.prayer);
  const alerts = ctx.alerts ? alertsFor(ctx.alerts, c.prayer) : null;
  const mins = alerts?.followMin ?? ctx.followUpMin ?? 30;
  const follow = `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`; // «٠:٣٠»
  const sound = soundFor(c.prayer, ctx.sound ?? DEFAULT_SOUND);
  const base = {
    channelName: t('card.channel'),
    channelPlaying: t('card.channelPlaying'),
    prayed: t('card.prayed'),
    later: t('card.later'),
    // The plain adhan card (not the comeback or the re-asks): «سأصلي الآن» stops the adhan and records nothing; «سأصلي لاحقًا» (D151).
    prayNow: t('card.prayNow'),
    laterAdhan: t('card.laterAdhan'),
    // The dua after wudu: an accordion on every prayer card.
    wuduTitle: t('card.wuduTitle'),
    wuduText: WUDU[lang],
    wuduMeta: `${WUDU.where[lang]} · ${WUDU.source[lang]}`,
    qada: t('card.qada'),
    // ✕ on the answered card.
    close: t('common.close'),
    undo: t('card.undo'),
    undoHint: t('card.undoHint', { when: undoWhen(ctx.alerts?.undoSec ?? 10, lang) }),
    undoSec: String(ctx.alerts?.undoSec ?? 10),
    doneTitle: t('card.doneTitle', { prayer }),
    doneSub: t('card.doneSub'),
    qadaDoneTitle: t('card.qadaDoneTitle'),
    qadaDoneSub: t('card.qadaDoneSub'),
    // «بعد الغداء ← صلاة العصر» (the if-then cue, D33).
    anchor: friday
      ? ctx.jumuahTime
        ? t('jumuah.mosqueLine', { time: formatHM(ctx.jumuahTime, lang, ctx.digits) })
        : ''
      : anchor && anchor.cue !== AT_TIME
        ? t('card.anchorLine', { when: cueWhen(anchor.cue, lang), prayer })
        : '',
    sound: sound.sound,
    customPath: sound.customPath ?? '',
    volume: String(gainFor(c.prayer, ctx.sound ?? DEFAULT_SOUND)),
    onSilent: (ctx.sound ?? DEFAULT_SOUND).onSilent ? '1' : '0',
    sunnah: sunnahChips(c.prayer, ctx.sunnah ?? [], lang),
    sunnahDone: t('sunnah.done'),
    sunnahHint: t('sunnah.hint'),
    sunnahA11y: t('sunnah.a11y'),
    prevKey: ctx.days ? prevOccurrenceKey(c.date, c.prayer, ctx.days, ctx.trackingStartMs ?? 0, ctx.isPaused ?? (() => false)) : '',
    comebackEyebrow: t('comeback.eyebrow'),
    comebackTitle: t('comeback.title', { prayer }),
    comebackBody: t('comeback.body', { prayer }),
    comebackFooter: t('comeback.footer'),
    comebackDoneTitle: t('comeback.doneTitle'),
    comebackDoneSub: t('comeback.doneSub'),
    comebackNotifTitle: t('comeback.title', { prayer }),
    comebackNotifBody: t('comeback.body', { prayer }),
    ...storyTexts(c, ctx),
    ...makeUpTexts(c, ctx),
  };
  if (c.kind === 'quran') return base;
  if (c.kind === 'followup') {
    const title = t('card.followTitle', { prayer });
    // LRI…PDI keeps «٠:٣٠» in reading order inside Arabic text.
    const subtitle = t(friday ? 'jumuah.followSub' : 'card.followSub', { time: `⁦${localizeDigits(follow, ctx.digits)}⁩` });
    // The follow-up's own sound (D101): chime, vibrate or silent.
    const followSound = alerts?.followSound ?? 'chime';
    return { ...base, ...(friday ? { later: t('jumuah.later') } : {}), followSound, title, subtitle, notifTitle: title, notifBody: subtitle };
  }
  if (c.kind === 'anchor' && anchor?.time) {
    // D-AnchorTime: «موعدك مع العشاء».
    const title = t('card.anchorTitle', { prayer });
    const pre = t('card.anchorPre', { prayer });
    const when = cueWhen(anchor.cue, lang);
    const post = t('card.anchorPost');
    return {
      ...base,
      eyebrow: t('card.anchorEyebrow', { time: formatHM(anchor.time, lang, ctx.digits) }),
      title,
      bodyPre: pre,
      bodyCue: when,
      bodyPost: post,
      soundNote: t('card.anchorSoundNote', { n: localizeDigits(3, ctx.digits) }),
      notifTitle: title,
      notifBody: `${pre}${when}${post}`,
    };
  }
  return {
    ...base,
    eyebrow: c.kind === 'adhan' ? t('card.eyebrowAdhan') : t('card.eyebrowReask'),
    title: t('card.title', { prayer }),
    stop: t('card.stop'),
    repeatLine: t('card.repeatLine'),
    duaLabel: t('card.duaLabel'),
    duaLabelPlaying: t('card.duaLabelPlaying'),
    duaText: AFTER_ADHAN[lang],
    duaSource: AFTER_ADHAN.source[lang],
    prayerDuaTitle: t('card.prayerDuaTitle'),
    prayerDuaText: dua[lang],
    prayerDuaMeta: `${dua.where[lang]} · ${dua.source[lang]}`,
    notifTitle: c.kind === 'adhan' ? t('card.notifAdhanTitle', { prayer }) : t('card.title', { prayer }),
    notifBody: c.kind === 'adhan' ? t('card.notifAdhanBody', { prayer }) : t('card.notifReaskBody', { prayer }),
  };
}

export function toEntry(c: PlannedCard, ctx: CardContext): OverlayEntry {
  return {
    ...c,
    rtl: ctx.lang === 'ar',
    prayedStatus: c.kind === 'followup' ? 'late' : 'prayed',
    s: cardTexts(c, ctx),
  };
}

let cleanedM2 = false;

/** How far the adhan is planned, so it goes on if the app is not opened and the background job is blocked. */
const ADHAN_DAYS = 30;

/** Replace every scheduled card (3 days ahead, the adhan alone up to 30), skipping answered prayers. */
export async function rescheduleCards(days: DayTimes[], logged: Set<string>, ctx: CardContext, now = Date.now()) {
  // One-time cleanup of the M2 expo-notifications adhan (D57).
  if (!cleanedM2) {
    cleanedM2 = true;
    const old = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
    await Promise.all(old.filter((n) => n.identifier.startsWith(ADHAN_PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  }
  // Paused: replace the stored list with an empty one. Only cancelling would keep the list, and a
  // reboot or a clock change would register those cards again.
  await scheduleJumuahReminders(days, logged, ctx, now).catch(() => undefined);
  // «هل انتهت أيام العذر؟» (D172): a card over apps on Android (or the phone's notification with both buttons); the plain
  // expo notification only where there is no card (iOS), so it is never asked twice.
  await schedulePauseAsk(!!ctx.paused && !PrayerOverlay.available, ctx.lang).catch(() => undefined);
  // «حديث اليوم» (D172): none when off or during «أيام العذر»; iOS gets a quiet notification instead of the card.
  const hadithPlan = dailyHadithPlan(now, getDailyHadith(), !!ctx.paused);
  const cards = ctx.cards ?? DEFAULT_CARD_PREFS;
  const quiet = i18n.getFixedT(ctx.lang)('card.quietChannel');
  const hadith = dailyHadithEntries(hadithPlan, await loadDailyRecords(hadithPlan).catch(() => ({})), ctx.lang).map((e) => withCardPrefs(e, cards, quiet));
  if (!PrayerOverlay.available) await scheduleDailyHadithNotifications(hadith, ctx.lang).catch(() => undefined);
  const themed = (list: OverlayEntry[]) => list.map((e) => ({ ...e, s: { ...e.s, theme: ctx.theme ?? 'system' } }));
  await scheduleSuhoor(days, ctx.lang, !!ctx.paused, now).catch(() => undefined);
  await scheduleFastReminders(ctx.lang, !!ctx.paused, now).catch(() => undefined);
  // «هل عدت إلى الصيام؟»: only while a reason lasts more than a day, and never beside «أيام العذر».
  const askTime = getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK);
  const fasting = ctx.paused ? [] : fastAskEntries(now, ctx.lang, askTime).map((e) => withCardPrefs(e, cards, quiet));
  if (!PrayerOverlay.available) await scheduleFastAsk(fasting, ctx.lang).catch(() => undefined);
  // Paused: only the daily question remains (no prayer, azkar or hadith cards).
  if (ctx.paused && Platform.OS === 'ios') await scheduleIosPrayers([], ctx.lang).catch(() => undefined);
  if (ctx.paused)
    return PrayerOverlay.schedule(themed(excusedAskEntries(now, true, ctx.lang, getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK)).map((e) => withCardPrefs(e, cards, quiet))), i18n.getFixedT(ctx.lang)('card.channel'));
  const anchorTimes = Object.fromEntries((ctx.anchors ?? []).map((a) => [a.prayer, a.time]));
  const alerts = ctx.alerts;
  const plan = buildCardPlan(now, days, {
    logged,
    followUpMin: ctx.followUpMin,
    anchorTimes,
    jumuahTime: ctx.jumuahTime,
    alerts: alerts ? (p) => alertsFor(alerts, p) : undefined,
    quietDays: ADHAN_DAYS,
  });
  const reminders = cards.storyOff ? [] : quranReminders(now, days, ctx.quranOffsetMin ?? 20, logged).filter((c) => ctx.story?.(c.date));
  const nafl = cards.naflOff ? [] : naflCards(now, days, ctx.sunnah ?? [], logged).map((c) => toNaflEntry(c, ctx));
  const azkar = azkarEntries(now, days, ctx.lang, ctx.azkar ?? DEFAULT_AZKAR, ctx.tasbeeh ?? DEFAULT_TASBEEH);
  const planned = [...[...plan, ...reminders].map((c) => toEntry(c, ctx)), ...nafl, ...azkar].map((e) => withCardPrefs(e, cards, quiet));
  // iPhone: the same plan as notifications, after all the others so it takes only the places they leave.
  if (Platform.OS === 'ios') {
    const friday = fridayHourEntries(now, days, loadReminders().fridayHour, ctx.lang, ctx.digits);
    await scheduleIosPrayers([...planned, ...friday], ctx.lang, !!ctx.sound?.onSilent);
  }
  const mute = muteEntries(now, days, getMute(), 3, ctx.lang === 'ar');
  const friday = fridayHourEntries(now, days, loadReminders().fridayHour, ctx.lang, ctx.digits);
  const live = liveNextEntries(now, days, getLiveNext(), ctx.lang, ctx.digits, cards.live);
  const entries = themed([...planned, ...mute, ...friday, ...live, ...hadith, ...fasting]);
  return PrayerOverlay.schedule(entries, i18n.getFixedT(ctx.lang)('card.channel'));
}

/**
 * The Friday reminder (D93): «الجمعة اليوم — اغتسل وبكّر واقرأ الكهف», an hour before Jumu'ah.
 * Replaced on every reschedule; none while paused. A tap opens Surat al-Kahf (`data.url`).
 */
async function scheduleJumuahReminders(days: DayTimes[], logged: Set<string>, ctx: CardContext, now: number) {
  const old = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(old.filter((n) => n.identifier.startsWith(JUMUAH_PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (ctx.paused) return;
  const t = i18n.getFixedT(ctx.lang);
  await Notifications.setNotificationChannelAsync('jumuah', { name: t('jumuah.channel'), importance: IMPORTANCE_DEFAULT });
  for (const r of jumuahReminders(now, days, ctx.jumuahTime ?? null, logged)) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${JUMUAH_PREFIX}${r.date}`,
      content: { title: t('jumuah.reminderTitle'), body: t('jumuah.reminderBody'), data: { kind: 'jumuah', url: '/mushaf/18' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.atMs, channelId: 'jumuah' },
    });
  }
}

/** Development helper: show a card now (screenshots). */
export function previewCard(prayer: Prayer, kind: PlannedCard['kind'], date: string, ctx: CardContext, comeback = false) {
  const now = Date.now();
  const c: PlannedCard = { id: `preview|${kind}`, key: `${date}|${prayer}`, date, prayer, kind, atMs: now, windowEndMs: now + 3_600_000 };
  const entry = toEntry(c, ctx);
  // A key that was never prayed forces the comeback variant.
  // Otherwise the plain card, whatever was missed before.
  entry.s.prevKey = comeback ? 'preview|never' : '';
  PrayerOverlay.preview(entry);
}
