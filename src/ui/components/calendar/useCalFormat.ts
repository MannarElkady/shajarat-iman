import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';

/** Names and number formatting shared by the calendar pieces; built once per language/digit style. */
export function useCalFormat() {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const num = useCallback((n: number) => localizeDigits(n, digits), [digits]);
  const lists = useMemo(
    () => ({
      hijri: t('hijriMonths', { returnObjects: true }) as string[],
      months: t('date.months', { returnObjects: true }) as string[],
      week: t('date.weekdays', { returnObjects: true }) as string[],
      dow: t('calendar.dow', { returnObjects: true }) as string[],
    }),
    [t],
  );
  const gregorian = useCallback(
    (d: string) => {
      const x = new Date(`${d}T12:00:00`);
      return `${lists.week[x.getDay()]} ${num(x.getDate())} ${lists.months[x.getMonth()]}`;
    },
    [lists, num],
  );
  const hijriLabel = useCallback((h: { day: number; month: number; year: number }) => `${num(h.day)} ${lists.hijri[h.month - 1]} ${num(h.year)}`, [lists, num]);
  // One stable object, so the memoised calendar pieces only re-render when the language or digit style changes.
  return useMemo(() => ({ t, num, ...lists, gregorian, hijriLabel }), [t, num, lists, gregorian, hijriLabel]);
}
export type CalFormat = ReturnType<typeof useCalFormat>;
