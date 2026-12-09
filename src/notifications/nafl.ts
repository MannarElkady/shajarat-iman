/**
 * The Duha and Qiyam cards (M2): one gentle card per enabled voluntary prayer, no fard host.
 * Pure planning here; texts and the native entry below.
 */
import i18n from '@/i18n';
import { naflWindow, NAFL, type NaflKey } from '@/features/prayer/nafl';
import type { DayTimes } from '@/features/prayer/types';
import type { OverlayEntry } from '../../modules/prayer-overlay';

const DAY = 24 * 3_600_000;

export type NaflCard = { id: string; key: string; date: string; nafl: NaflKey; atMs: number; windowEndMs: number };

/** The cards for the next 3 days of the enabled nafl prayers, none for answered ones or past times. */
export function naflCards(now: number, days: DayTimes[], enabled: string[], logged: Set<string>): NaflCard[] {
  const horizon = now + 3 * DAY;
  const out: NaflCard[] = [];
  days.forEach((d, i) => {
    for (const k of NAFL) {
      if (!enabled.includes(k)) continue;
      const w = naflWindow(k, d, days[i + 1]?.fajr);
      const key = `${d.date}|${k}`;
      if (logged.has(key) || w.remindAt <= now || w.remindAt > horizon || w.end <= now) continue;
      out.push({ id: `${key}|nafl`, key, date: d.date, nafl: k, atMs: w.remindAt, windowEndMs: w.end });
    }
  });
  return out;
}

export function toNaflEntry(c: NaflCard, ctx: { lang: 'ar' | 'en'; naflSound?: string }): OverlayEntry {
  const t = i18n.getFixedT(ctx.lang);
  const duha = c.nafl === 'sunnah_duha';
  const title = t(duha ? 'nafl.duhaTitle' : 'nafl.qiyamTitle');
  const body = t(duha ? 'nafl.cardDuha' : 'nafl.cardQiyam');
  return {
    id: c.id,
    key: c.key,
    date: c.date,
    prayer: c.nafl,
    kind: 'nafl',
    atMs: c.atMs,
    windowEndMs: c.windowEndMs,
    rtl: ctx.lang === 'ar',
    prayedStatus: 'prayed',
    s: {
      eyebrow: t('nafl.planTitle'),
      title,
      bodyPre: body,
      bodyCue: '',
      bodyPost: '',
      soundNote: '',
      prayed: t('nafl.prayed'),
      later: t('nafl.later'),
      undo: t('nafl.undo'),
      undoHint: '',
      doneTitle: t('nafl.done'),
      doneSub: '',
      naflSound: ctx.naflSound ?? 'silent',
      notifTitle: title,
      notifBody: body,
      onSilent: '0',
      sound: 'silent',
    },
  };
}
