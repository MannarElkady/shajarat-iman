/**
 * «أرني هذه البطاقة» in Settings: one card as it would come, right now. It is marked as a sample, so nothing pressed
 * on it is recorded (the native side and the in-app card both check).
 */
import { TASBEEH_IDS } from '@/features/azkar/text';
import { DEFAULT_CARD_PREFS, withCardPrefs, type CardId } from '@/features/prayer/cardPrefs';
import i18n from '@/i18n';
import { localDayKey } from '@/lib/dates';

import type { OverlayEntry } from '../../modules/prayer-overlay';

import { toAzkarEntry, toTasbeehEntry } from './azkar';
import { toEntry, type CardContext } from './cards';
import { dailyHadithEntries, dailyHadithPlan, loadDailyRecords } from './dailyHadith';
import { excusedAskEntries } from './excusedAsk';
import { toNaflEntry } from './nafl';
import type { PlannedCard } from './schedule';

const PRAYER_KIND: Partial<Record<CardId, PlannedCard['kind']>> = { adhan: 'adhan', reask: 'reask', follow: 'followup', plan: 'anchor' };
const SHOWN_FOR = 10 * 60_000;

async function build(id: CardId, ctx: CardContext, now: number): Promise<OverlayEntry | null> {
  const date = localDayKey(new Date(now));
  const slot = { id: `sample|${id}`, key: `sample|${id}`, date, atMs: now, windowEndMs: now + SHOWN_FOR };
  const kind = PRAYER_KIND[id];
  if (kind) {
    const e = toEntry({ ...slot, prayer: 'asr', kind }, { ...ctx, missed: undefined, story: undefined, anchors: [{ prayer: 'asr', cue: 'lunch', time: '15:30' }] });
    // The plain card, whatever was missed before; the adhan only its first seconds.
    return { ...e, s: { ...e.s, prevKey: '', ...(kind === 'adhan' && e.s.sound !== 'silent' ? { sound: 'short' } : {}) } };
  }
  if (id === 'nafl') return toNaflEntry({ ...slot, nafl: 'sunnah_duha' }, ctx);
  if (id === 'azkar') return toAzkarEntry({ ...slot, time: 'morning' }, { lang: ctx.lang, sound: ctx.azkar?.sound ?? 'silent' });
  if (id === 'tasbeeh') return toTasbeehEntry({ ...slot, phraseId: TASBEEH_IDS[0] }, { lang: ctx.lang, holdSec: ctx.tasbeeh?.holdSec });
  if (id === 'excused') {
    const e = excusedAskEntries(now, true, ctx.lang, '21:00')[0];
    // «نعم» must not end real excused days.
    return { ...e, ...slot, s: { ...e.s, link: 'shajaratiman://' } };
  }
  const plan = dailyHadithPlan(now, { on: true, time: '10:00' }, false);
  const e = dailyHadithEntries(plan, await loadDailyRecords(plan).catch(() => ({})), ctx.lang)[0];
  return e ? { ...e, ...slot } : null;
}

export async function sampleCard(id: CardId, ctx: CardContext, now = Date.now()): Promise<OverlayEntry | null> {
  const e = await build(id, ctx, now);
  if (!e) return null;
  const marked = { ...e, s: { ...e.s, sample: '1', theme: ctx.theme ?? 'system' } };
  return withCardPrefs(marked, ctx.cards ?? DEFAULT_CARD_PREFS, i18n.getFixedT(ctx.lang)('card.quietChannel'));
}
