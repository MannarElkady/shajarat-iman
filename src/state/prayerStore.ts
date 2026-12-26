import { AppState } from 'react-native';
import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/settingsRepo';
import type { Place } from '@/features/location/nominatim';
import { cachedDays, ensureDays } from '@/features/prayer/cache';
import { isPausedFn, trackingSince, trackingStartMs } from '@/features/prayer/log';
import { methodForCountry } from '@/features/prayer/methods';
import { ZERO_TUNE, type CalcSettings, type DayTimes, type Prayer, type Tune } from '@/features/prayer/types';
import { loadAnchors } from '@/features/habit/planRepo';
import { getAzkar, getTasbeeh } from '@/features/azkar/azkarRepo';
import { rescheduleCards, type CardContext } from '@/notifications/cards';
import { getAlerts } from '@/features/prayer/alertsRepo';
import { getCardPrefs } from '@/features/prayer/cardPrefsRepo';
import { getJumuahTime } from '@/features/prayer/jumuahRepo';
import { pushWidgets } from '@/features/widgets/pushWidgets';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { useSoundStore } from '@/state/soundStore';
import { syncCalendarBlocks, syncEventDays } from '@/features/calendar/calendarRepo';
import { useThemeStore } from '@/state/themeStore';
import { missedBy } from '@/features/habit/makeup';
import { cardStoryFor, useStoryStore } from '@/state/storyStore';

type Calc = { method: number; school: 0 | 1; tune: Tune; methodManual: boolean };

type PrayerStoreState = {
  place: Place | null;
  calc: Calc;
  days: DayTimes[];
  /** idle: nothing to show yet · loading · ready · offline: fetch failed and nothing cached. */
  status: 'idle' | 'loading' | 'ready' | 'offline';
  /** A fetch failed but cached days are still shown. */
  stale: boolean;
  hydrate: () => void;
  setPlace: (place: Place) => Promise<void>;
  /** False: the new times could not be fetched, so the old choice and its times are kept. */
  setMethod: (method: number) => Promise<boolean>;
  setSchool: (school: 0 | 1) => Promise<boolean>;
  setTune: (prayer: Prayer, minutes: number) => Promise<void>;
  /** Re-fetch the times and re-plan the cards; overlapping calls share one run (a second run follows if asked meanwhile). */
  refresh: () => Promise<void>;
  /** For Settings changes: waits for the taps to stop (0.6 s), then refreshes once. */
  refreshSoon: () => void;
};

const DEFAULT_CALC: Calc = { method: 3, school: 0, tune: ZERO_TUNE, methodManual: false };

const settingsOf = (place: Place, calc: Calc): CalcSettings => ({
  lat: place.lat,
  lng: place.lng,
  method: calc.method,
  school: calc.school,
  tune: calc.tune,
});

export const usePrayerStore = create<PrayerStoreState>((set, get) => ({
  place: null,
  calc: DEFAULT_CALC,
  days: [],
  status: 'idle',
  stale: false,

  hydrate: () => {
    const place = getSetting<Place | null>('place', null);
    const calc = { ...DEFAULT_CALC, ...getSetting<Partial<Calc>>('calc', {}) };
    const days = place ? cachedDays(settingsOf(place, calc)) : [];
    set({ place, calc, days, status: days.length ? 'ready' : 'idle' });
  },

  setPlace: async (place) => {
    let calc = get().calc;
    // Auto-pick the method from the country unless the user chose one (F01 rule 2, F02 rule 2).
    if (!calc.methodManual) calc = { ...calc, ...methodForCountry(place.cc) };
    setSetting('place', place);
    setSetting('calc', calc);
    set({ place, calc, days: [], status: 'idle' });
    await get().refresh();
  },

  setMethod: (method) => changeCalc({ method, methodManual: true }),

  setSchool: (school) => changeCalc({ school }),

  setTune: async (prayer, minutes) => {
    const calc = { ...get().calc, tune: { ...get().calc.tune, [prayer]: Math.max(-30, Math.min(30, minutes)) } };
    setSetting('calc', calc);
    set({ calc });
    await get().refresh();
  },

  refresh: () => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          await runRefresh();
        } while (again);
      } finally {
        running = null;
      }
    })();
    return running;
  },

  refreshSoon: () => {
    if (soon) clearTimeout(soon);
    soon = setTimeout(() => {
      soon = null;
      void get().refresh();
    }, 600);
  },
}));

/** A change that needs new times: fetch them first, and keep the choice only if they came. */
async function changeCalc(change: Partial<Calc>): Promise<boolean> {
  const { place, calc } = usePrayerStore.getState();
  if (place) {
    const { days, failed } = await ensureDays(settingsOf(place, { ...calc, ...change }), new Date());
    if (failed || !days.length) return false;
  }
  // Read again: another setting may have changed while fetching.
  const next = { ...usePrayerStore.getState().calc, ...change };
  setSetting('calc', next);
  usePrayerStore.setState({ calc: next });
  await usePrayerStore.getState().refresh();
  return true;
}

let running: Promise<void> | null = null;
let again = false;
let soon: ReturnType<typeof setTimeout> | null = null;

// Leaving the app with a pending Settings change plans it now, so the alarms are never stale.
AppState.addEventListener('change', (state) => {
  if (state !== 'active' && soon) {
    clearTimeout(soon);
    soon = null;
    void usePrayerStore.getState().refresh();
  }
});

/** What the prayer cards say and follow, from the saved settings. */
export function cardContext(days: DayTimes[], logged: Set<string>): CardContext {
  const { language, digits, onboarded } = useAppStore.getState();
  return {
    story: onboarded ? cardStoryFor(days, language, digits) : undefined,
    quranOffsetMin: getSetting<number>('quranOffsetMin', 20),
    lang: language,
    digits,
    sound: useSoundStore.getState(),
    anchors: loadAnchors(),
    jumuahTime: getJumuahTime(),
    alerts: getAlerts(),
    paused: useHabitStore.getState().paused,
    sunnah: useHabitStore.getState().sunnahUnlocked,
    naflSound: getSetting<string>('naflSound', 'silent'),
    azkar: getAzkar(),
    tasbeeh: getTasbeeh(),
    cards: getCardPrefs(),
    theme: useThemeStore.getState().mode,
    days,
    trackingStartMs: trackingStartMs(),
    isPaused: isPausedFn(),
    missed: (atMs) => missedBy(atMs, days, useHabitStore.getState().qada, logged, trackingSince(), trackingStartMs(), isPausedFn()),
  };
}

async function runRefresh(): Promise<void> {
  const get = usePrayerStore.getState;
  const set = usePrayerStore.setState;
  {
    const { place, calc } = get();
    if (!place) return;
    const s = settingsOf(place, calc);
    const cached = cachedDays(s);
    set({ status: cached.length ? 'ready' : 'loading', days: cached.length ? cached : get().days });
    const { days, failed } = await ensureDays(s, new Date());
    // Ignore a result for settings that changed while fetching.
    if (get().place !== place || get().calc !== calc) return;
    set({ days, status: days.length ? 'ready' : 'offline', stale: failed && days.length > 0 });
    if (days.length) {
      try {
        // Drain answers recorded natively, apply auto-qada, then (re)schedule the prayer cards (F10).
        const logged = useHabitStore.getState().sync(days);
        const { language, onboarded } = useAppStore.getState();
        // Open tonight's part if it is due, before the cards describe it.
        if (onboarded) useStoryStore.getState().refresh(days);
        await rescheduleCards(days, logged, cardContext(days, logged));
        // The home-screen widgets follow the same times and records (D98).
        pushWidgets(days);
        // The prayer blocks in the phone's calendar (M8).
        void syncCalendarBlocks(days, language);
        void syncEventDays(language);
      } catch (e) {
        // Scheduling problems never block showing the times.
        if (__DEV__) console.warn('cards', e);
      }
    }
  }
}

// Every card carries its sound: a change in Settings → «صوت الأذان» rebuilds the schedule.
useSoundStore.subscribe((s, prev) => {
  if (s.version !== prev.version) usePrayerStore.getState().refreshSoon();
});
