/** Entries for the azkar card and the tasbeeh whisper (M12). The card counts (beads) and records a finished list for the tree; the whisper is never recorded. */
import { MORNING, EVENING, itemText, tasbeehText, TASBEEH_IDS, type AzkarItem } from '@/features/azkar/text';
import { azkarSlots, tasbeehSlots, type AzkarSettings, type AzkarSlot, type TasbeehSettings, type TasbeehSlot } from '@/features/azkar/azkar';
import type { DayTimes } from '@/features/prayer/types';
import i18n from '@/i18n';
import type { OverlayEntry } from '../../modules/prayer-overlay';

export function toAzkarEntry(slot: AzkarSlot, ctx: { lang: 'ar' | 'en'; sound: string }): OverlayEntry {
  const t = i18n.getFixedT(ctx.lang);
  const list: AzkarItem[] = slot.time === 'morning' ? MORNING : EVENING;
  const eyebrow = t(`azkar.${slot.time}`);
  const title = t(`azkar.${slot.time}Title`);
  const items = list.map((i) => ({ text: itemText(i, ctx.lang), repeat: t(`azkar.repeat_${i.repeat}`), n: i.repeat, src: i.src[ctx.lang], quran: !!i.q }));
  return {
    id: slot.id,
    key: slot.key,
    date: slot.date,
    prayer: `azkar_${slot.time}`,
    kind: 'azkar',
    atMs: slot.atMs,
    windowEndMs: slot.windowEndMs,
    rtl: ctx.lang === 'ar',
    prayedStatus: 'prayed',
    s: {
      time: slot.time,
      eyebrow,
      title,
      items: JSON.stringify(items),
      read: t('azkar.read'),
      later: t('azkar.later'),
      sound: 'silent',
      azkarSound: ctx.sound,
      notifTitle: eyebrow,
      notifBody: `${title} — ${t('azkar.notifBody')}`,
      link: `shajaratiman://azkar?time=${slot.time}`,
      channelName: t('azkar.channel'),
    },
  };
}

export function toTasbeehEntry(slot: TasbeehSlot, ctx: { lang: 'ar' | 'en'; holdSec?: number }): OverlayEntry {
  return {
    id: slot.id,
    key: slot.key,
    date: slot.date,
    prayer: 'tasbeeh',
    kind: 'tasbeeh',
    atMs: slot.atMs,
    windowEndMs: slot.windowEndMs,
    rtl: ctx.lang === 'ar',
    prayedStatus: 'prayed',
    s: { text: tasbeehText(slot.phraseId, ctx.lang), sound: 'silent', holdSec: String(ctx.holdSec ?? 10) },
  };
}

/** The azkar cards and tasbeeh whispers for the next 3 days. */
export function azkarEntries(now: number, days: DayTimes[], lang: 'ar' | 'en', azkar: AzkarSettings, tasbeeh: TasbeehSettings): OverlayEntry[] {
  return [
    ...azkarSlots(now, days, azkar).map((s) => toAzkarEntry(s, { lang, sound: azkar.sound })),
    ...tasbeehSlots(now, days, tasbeeh, TASBEEH_IDS).map((s) => toTasbeehEntry(s, { lang, holdSec: tasbeeh.holdSec })),
  ];
}
