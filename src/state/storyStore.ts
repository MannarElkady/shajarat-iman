/** Tonight's story (F04): which part is open, waiting, gated or done. Opens new parts when due. */
import { create } from 'zustand';

import { toRecords } from '@/features/habit/ladder';
import { trackingStartMs } from '@/features/prayer/log';
import { findDay } from '@/features/prayer/times';
import type { DayTimes } from '@/features/prayer/types';
import { ayahKey } from '@/features/quran/mushaf';
import { decideStory, missingPrayers, offerFor, storyClock, trackOn, unmetPrayers, type StoryState } from '@/features/story/gate';
import { partLabel } from '@/features/story/label';
import { allReadKeys, offerPart, progressRows } from '@/features/story/storyRepo';
import { partAyat, unitsOf, type Track } from '@/features/story/units';
import type { DigitStyle } from '@/lib/digits';
import type { CardStory } from '@/notifications/cards';

import { useAppStore } from './appStore';
import { useHabitStore } from './habitStore';

export type Tonight = StoryState & {
  day: string;
  track: Track;
  afterIsha: boolean;
  /** Ayat already marked in the open part. */
  read: number;
  /** The part opened and finished today, if any. */
  offered: { unitId: string; part: number } | null;
};

function syncStory(days: DayTimes[], now = Date.now()): Tonight {
  // The prayer records must be loaded first, or an empty ladder would look like a met target.
  if (days.length && !useHabitStore.getState().synced) useHabitStore.getState().sync(days, now);
  const habit = useHabitStore.getState();
  const { weekend } = useAppStore.getState();
  const { day, afterIsha } = storyClock(now, days);
  const track = trackOn(day, weekend);
  const missing = missingPrayers({
    records: toRecords(habit.records),
    awake: habit.awake,
    day,
    times: findDay(days, day),
    now,
    startMs: trackingStartMs(),
    paused: habit.paused,
  });
  const decided = decideStory({ units: unitsOf(track), rows: progressRows(), day, afterIsha, missing });
  let state: StoryState = decided;
  if (decided.kind === 'unlock') {
    offerPart(decided.unit, decided.part, day);
    state = { kind: 'open', unit: decided.unit, part: decided.part };
  }
  let read = 0;
  if (state.kind !== 'finished') {
    const keys = allReadKeys();
    const { unit, part } = state;
    read = partAyat(unit, part).filter((a) => keys.has(ayahKey(unit.surah, a))).length;
  }
  const done = progressRows().find((r) => r.availableOn === day && r.status === 'revealed');
  return { ...state, day, track, afterIsha, read, offered: done ? { unitId: done.unitId, part: done.part } : null };
}

/** For the Isha card and the reminder: what the evening of a date offers (null = nothing). */
export function cardStoryFor(days: DayTimes[], lang: 'ar' | 'en', digits: DigitStyle) {
  const habit = useHabitStore.getState();
  const { weekend } = useAppStore.getState();
  const rows = progressRows();
  const records = toRecords(habit.records);
  const startMs = trackingStartMs();
  return (date: string): CardStory | null => {
    const offer = offerFor(date, rows, weekend);
    if (!offer) return null;
    const need = offer.carried
      ? []
      : unmetPrayers(records, habit.awake, date, findDay(days, date), startMs).filter((p) => p !== 'isha');
    return {
      title: offer.unit.title[lang],
      meta: partLabel(offer.unit, offer.part, lang, digits),
      carried: offer.carried,
      need,
      awakeCount: habit.awake.length,
    };
  };
}

export const useStoryStore = create<{ tonight: Tonight | null; refresh: (days: DayTimes[]) => void }>((set) => ({
  tonight: null,
  refresh: (days) => set({ tonight: syncStory(days) }),
}));
