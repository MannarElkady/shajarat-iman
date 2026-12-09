/**
 * AlAdhan API client (D51): the monthly calendar gives the 5 times, sunrise, Islamic midnight
 * and the Umm al-Qura Hijri date for each day.
 */
import type { CalcSettings, DayTimes } from './types';

const BASE = 'https://api.aladhan.com/v1';

/** AlAdhan's `tune` order: Imsak, Fajr, Sunrise, Dhuhr, Asr, Maghrib, Sunset, Isha, Midnight. */
function tuneParam({ tune }: CalcSettings) {
  return [0, tune.fajr, 0, tune.dhuhr, tune.asr, tune.maghrib, 0, tune.isha, 0].join(',');
}

export function calendarUrl(s: CalcSettings, year: number, month: number) {
  const q = [
    `latitude=${s.lat.toFixed(4)}`,
    `longitude=${s.lng.toFixed(4)}`,
    `method=${s.method}`,
    `school=${s.school}`,
    `tune=${tuneParam(s)}`,
    'calendarMethod=UAQ',
    'iso8601=true',
  ].join('&');
  return `${BASE}/calendar/${year}/${month}?${q}`;
}

type ApiDay = {
  timings: Record<string, string>;
  date: { gregorian: { date: string }; hijri: { day: string; month: { number: number }; year: string } };
};

/** Parse a calendar response into our day records (ISO strings with offsets → epoch ms). */
export function parseCalendar(json: { code: number; data: ApiDay[] }): DayTimes[] {
  if (json.code !== 200 || !Array.isArray(json.data)) throw new Error('Unexpected AlAdhan response');
  return json.data.map((d) => {
    const at = (k: string) => {
      const ms = Date.parse(d.timings[k]);
      if (Number.isNaN(ms)) throw new Error(`Bad time ${k}: ${d.timings[k]}`);
      return ms;
    };
    const [dd, mm, yyyy] = d.date.gregorian.date.split('-');
    return {
      date: `${yyyy}-${mm}-${dd}`,
      fajr: at('Fajr'),
      sunrise: at('Sunrise'),
      dhuhr: at('Dhuhr'),
      asr: at('Asr'),
      maghrib: at('Maghrib'),
      isha: at('Isha'),
      midnight: at('Midnight'),
      hijri: { day: Number(d.date.hijri.day), month: d.date.hijri.month.number, year: Number(d.date.hijri.year) },
    };
  });
}

export async function fetchMonth(s: CalcSettings, year: number, month: number): Promise<DayTimes[]> {
  const res = await fetch(calendarUrl(s, year, month));
  if (!res.ok) throw new Error(`AlAdhan ${res.status}`);
  return parseCalendar(await res.json());
}
