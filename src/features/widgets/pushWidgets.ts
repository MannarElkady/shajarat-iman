const PLURALS = ['one', 'two', 'few', 'many'] as const;

/** Sends the widget data to the native widgets (D98). Called after every refresh of the times/records. */
import { toRecords } from '@/features/habit/ladder';
import { getJumuahTime } from '@/features/prayer/jumuahRepo';
import { isPausedFn, trackingStartMs } from '@/features/prayer/log';
import type { DayTimes } from '@/features/prayer/types';
import i18n from '@/i18n';
import { localDayKey } from '@/lib/dates';
import { defaultDigitsFor, localizeDigits } from '@/lib/digits';
import { formatClock, formatDayHeader } from '@/lib/format';
import { phoneLanguage } from '@/lib/phoneLanguage';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';

import { ramadanState } from '@/features/ramadan/ramadan';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';

import { buildWidgetData } from './widgetData';
import { sendWidgets, widgetsAvailable } from './widgetSink';

export function pushWidgets(days: DayTimes[], now = Date.now()) {
  if (!widgetsAvailable()) return;
  const app = useAppStore.getState();
  const { records, awake } = useHabitStore.getState();
  const ram = ramadanState(localDayKey(new Date(now)), loadRamadanCtx());
  const build = (language: typeof app.language, digits: typeof app.digits) => {
    const t = i18n.getFixedT(language);
    return buildWidgetData({
      days: app.onboarded ? days : [],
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
        stale: t('widget.stale'),
        next: t('widget.next'),
        left: [0, 1, 2, 3, 4, 5].map((n) => t(`widget.left_${pluralForm(n, language)}`, { n: localizeDigits(n, digits) })),
        until: { min: PLURALS.map((f) => t(`widget.inMin_${f}`)), over: PLURALS.map((f) => t(`widget.overHour_${f}`)) },
        // In Ramadan the goal label leads with the day: «رمضان ١٢ · ١ من ٤».
        target: (ram.phase === 'ramadan' ? `${t('ramadan.widgetDay', { n: localizeDigits(ram.day, digits) })} · ` : '') + t('widget.target', { done: '%DONE%', total: '%TOTAL%' }),
      },
    });
  };
  sendWidgets(build(app.language, app.digits), () => {
    const lang = phoneLanguage(app.language);
    return build(lang, lang === app.language ? app.digits : defaultDigitsFor(lang));
  });
}
