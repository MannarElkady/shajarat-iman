import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';

/**
 * «أيام العذر» on or off (D169; the F03 pause, renamed). Opens or ends the pause, then re-plans the cards and the
 * daily «هل انتهت؟» question. Used by the Today sheet and by Settings › خطتي.
 */
export function setExcused(on: boolean) {
  useHabitStore.getState().setPaused(on);
  usePrayerStore.getState().refreshSoon();
}
