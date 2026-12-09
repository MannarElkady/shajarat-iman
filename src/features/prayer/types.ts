export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Prayer = (typeof PRAYERS)[number];

export type HijriDate = { day: number; month: number; year: number };

/** One day of times for the chosen location. All instants are epoch milliseconds. */
export type DayTimes = {
  /** The location's calendar date, 'YYYY-MM-DD'. */
  date: string;
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  /** Islamic midnight: the end of Isha's window (D52). */
  midnight: number;
  hijri: HijriDate;
};

/** Per-prayer minute adjustments (F02 "match your mosque"). */
export type Tune = Record<Prayer, number>;

export const ZERO_TUNE: Tune = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };

export type CalcSettings = {
  lat: number;
  lng: number;
  /** AlAdhan method id. */
  method: number;
  /** 0 = Shafi'i (the majority), 1 = Hanafi. */
  school: 0 | 1;
  tune: Tune;
};
