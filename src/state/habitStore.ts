import { create } from 'zustand';

import { keptAnswers } from '@/notifications/iosPrayer';
import { PrayerOverlay } from '../../modules/prayer-overlay';
import { getSetting, setSetting } from '@/db/settingsRepo';
import type { Anchor } from '@/features/habit/anchors';
import type { SunnahKey } from '@/features/habit/invite';
import type { DayRecord } from '@/features/habit/ladder';
import { acceptFard, acceptSunnah, addMilestone, deferInvite, loadLadder, loadSunnahDone, setSunnahEnabled } from '@/features/habit/ladderRepo';
import { recordAzkarDone } from '@/features/azkar/azkarRepo';
import { endPause, pauseActive, startPause } from '@/features/habit/pause';
import {
  answeredKeys,
  applyAutoQada,
  completeQada,
  ingestAnswers,
  loadRecords,
  madeUpKeys,
  openQada,
  prayedKeys,
  removeAnswerRow,
  trackingSince,
  type OpenQada,
} from '@/features/prayer/log';
import type { NaflKey } from '@/features/prayer/nafl';
import type { DayTimes, Prayer } from '@/features/prayer/types';
import { localDayKey } from '@/lib/dates';

type HabitState = {
  /** True once the records were loaded from the database. */
  synced: boolean;
  /** A make-up the story gate asked to open on Today. */
  qadaRequest: number | null;
  /** An id opens the make-up list on that row; -1 opens it with no row asked for. */
  requestQada: (id: number | null) => void;
  awake: Prayer[];
  records: DayRecord[];
  qada: OpenQada[];
  /** «استراحة» is on (F03): no cards, no qada. */
  paused: boolean;
  /** The ladder (F03): unlocked sunnah, their records, and when the last invitation was answered. */
  sunnahUnlocked: string[];
  sunnahDone: Set<string>;
  lastInviteAt: number | null;
  /** The last season landmark the user opened ('year-month'). */
  seasonSeen: string | null;
  /**
   * Bring the log up to date: drain the answers recorded natively while the app was closed,
   * turn ended-unanswered prayers into qada, reload. Returns the answered keys (no cards for them).
   */
  sync: (days: DayTimes[], now?: number) => Set<string>;
  makeUpQada: (id: number) => void;
  /** Turn the pause on/off. The caller then refreshes the prayer store to (re)schedule the cards. */
  setPaused: (on: boolean) => void;
  /** Ladder answers. The caller then refreshes the prayer store (cards carry the plan and sunnah). */
  wake: (prayer: Prayer, plan: Anchor) => void;
  addSunnah: (key: SunnahKey) => void;
  /** «خطتي»: Duha / Qiyam on or off. The caller refreshes the prayer store (cards). */
  setNafl: (key: SunnahKey, on: boolean) => void;
  /** «صليت» from the ring sheet; undo removes it. */
  recordNafl: (key: NaflKey, date: string, done: boolean) => void;
  notNow: () => void;
  markSeasonSeen: (key: string) => void;
};

export const useHabitStore = create<HabitState>((set) => ({
  synced: false,
  qadaRequest: null,
  requestQada: (id) => set({ qadaRequest: id }),
  awake: [],
  records: [],
  qada: [],
  paused: false,
  sunnahUnlocked: [],
  sunnahDone: new Set<string>(),
  lastInviteAt: null,
  seasonSeen: null,

  sync: (days, now = Date.now()) => {
    ingestAnswers(PrayerOverlay.drainAnswers());
    ingestAnswers(keptAnswers());
    for (const key of PrayerOverlay.drainAzkar()) {
      const [date, time] = key.split('|');
      if (time === 'morning' || time === 'evening') recordAzkarDone(date, time);
    }
    const since = trackingSince();
    applyAutoQada(now, days, since);
    const logged = answeredKeys(since);
    PrayerOverlay.markLogged([...logged]);
    PrayerOverlay.markPrayed([...prayedKeys(since)]);
    PrayerOverlay.markMadeUp(madeUpKeys());
    set({
      ...loadLadder(),
      sunnahDone: loadSunnahDone(since),
      records: loadRecords(since),
      qada: openQada(),
      paused: pauseActive(),
      seasonSeen: getSetting<string | null>('seasonSeen', null),
      synced: true,
    });
    return logged;
  },

  makeUpQada: (id) => {
    completeQada(id);
    PrayerOverlay.markMadeUp(madeUpKeys());
    addMilestone('first_return');
    const since = trackingSince();
    set({ records: loadRecords(since), qada: openQada() });
  },

  setPaused: (on) => {
    const today = localDayKey(new Date());
    if (on) startPause(today);
    else endPause(today);
    set({ paused: on });
  },

  wake: (prayer, plan) => {
    acceptFard(prayer, plan);
    set(loadLadder());
  },

  addSunnah: (key) => {
    acceptSunnah(key);
    set(loadLadder());
  },

  setNafl: (key, on) => {
    setSunnahEnabled(key, on);
    set(loadLadder());
  },

  recordNafl: (key, date, done) => {
    if (done) ingestAnswers([{ date, prayer: key, status: 'prayed', source: 'app', atMs: Date.now() }]);
    else removeAnswerRow(date, key);
    PrayerOverlay.markLogged([...answeredKeys(trackingSince())]);
    set({ sunnahDone: loadSunnahDone(trackingSince()) });
  },

  notNow: () => {
    deferInvite();
    set(loadLadder());
  },

  markSeasonSeen: (key) => {
    setSetting('seasonSeen', key);
    set({ seasonSeen: key });
  },
}));
