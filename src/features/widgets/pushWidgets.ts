/** Sends the widget data to the native widgets (D98). Called after every refresh of the times/records. */
import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { toRecords } from '@/features/habit/ladder';
import { getJumuahTime } from '@/features/prayer/jumuahRepo';
import { isPausedFn, trackingStartMs } from '@/features/prayer/log';
import type { DayTimes } from '@/features/prayer/types';
import i18n from '@/i18n';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { formatClock, formatDayHeader } from '@/lib/format';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';

import { ramadanState } from '@/features/ramadan/ramadan';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';

import { buildWidgetData } from './widgetData';

export function pushWidgets(days: DayTimes[], now = Date.now()) {
  if (!PrayerOverlay.available) return;
  const { language, digits, onboarded } = useAppStore.getState();
  const t = i18n.getFixedT(language);
  const { records, awake } = useHabitStore.getState();
  const ram = ramadanState(localDayKey(new Date(now)), loadRamadanCtx());
  const data = buildWidgetData({
    days: onboarded ? days : [],
    today: localDayKey(new Date(now)),
    records: toRecords(records),
    awake,
    rtl: language === 'ar',
    digits: localizeDigits('0123456789', digits),
    jumuahTime: getJumuahTime(),
    trackingStartMs: trackingStartMs(),
    isPaused: isPausedFn(),
    name: (p) => t(`prayers.${p}`),
    clock: (ms) => formatClock(ms, digits),
    header: (d) => formatDayHeader(new Date(`${d.date}T12:00:00`), d.hijri, t, digits),
    labels: {
      after: t('widget.after'),
      open: t('widget.open'),
      next: t('widget.next'),
      left: [0, 1, 2, 3, 4, 5].map((n) => t(`widget.left_${pluralForm(n, language)}`, { n: localizeDigits(n, digits) })),
      // In Ramadan the goal label leads with the day: «رمضان ١٢ · ١ من ٤».
      target: (ram.phase === 'ramadan' ? `${t('ramadan.widgetDay', { n: localizeDigits(ram.day, digits) })} · ` : '') + t('widget.target', { done: '%DONE%', total: '%TOTAL%' }),
    },
  });
  PrayerOverlay.setWidgetData(JSON.stringify(data));
}
