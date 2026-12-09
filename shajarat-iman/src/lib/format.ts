import type { TFunction } from 'i18next';

import type { HijriDate } from '@/features/prayer/types';

import { localizeDigits, type DigitStyle } from './digits';

/** «السبت ٢٨ نوفمبر» / "Saturday 28 November". */
export function formatGregorianDay(d: Date, t: TFunction, digits: DigitStyle): string {
  const weekdays = t('date.weekdays', { returnObjects: true }) as string[];
  const months = t('date.months', { returnObjects: true }) as string[];
  return `${weekdays[d.getDay()]} ${localizeDigits(d.getDate(), digits)} ${months[d.getMonth()]}`;
}

/** «١٨ جمادى الآخرة» (Umm al-Qura, from AlAdhan). */
export function formatHijri(h: HijriDate, t: TFunction, digits: DigitStyle): string {
  const months = t('hijriMonths', { returnObjects: true }) as string[];
  return `${localizeDigits(h.day, digits)} ${months[h.month - 1]}`;
}

/** The Today header: «السبت ٢٨ نوفمبر · ١٨ جمادى الآخرة». */
export function formatDayHeader(d: Date, hijri: HijriDate | undefined, t: TFunction, digits: DigitStyle): string {
  const g = formatGregorianDay(d, t, digits);
  return hijri ? `${g} · ${formatHijri(hijri, t, digits)}` : g;
}

/** Prayer time on the ring, 12-hour without am/pm as in the mockups: «٤:٥٨». */
export function formatClock(ms: number, digits: DigitStyle): string {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  return localizeDigits(`${h}:${String(d.getMinutes()).padStart(2, '0')}`, digits);
}
