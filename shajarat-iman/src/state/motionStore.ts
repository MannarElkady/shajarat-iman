/** Motion and celebration preferences (D87, D88): reduce motion follows the system and a Settings switch. */
import { AccessibilityInfo } from 'react-native';
import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/settingsRepo';

type MotionState = {
  /** The «تقليل الحركة» switch in Settings → More. */
  reduceSwitch: boolean;
  /** The system's «remove animations». */
  system: boolean;
  /** The «أسطر التهنئة» switch (F06). */
  celebrations: boolean;
  hydrate: () => void;
  setReduce: (on: boolean) => void;
  setCelebrations: (on: boolean) => void;
};

export const useMotionStore = create<MotionState>((set) => ({
  reduceSwitch: false,
  system: false,
  celebrations: true,
  hydrate: () => {
    set({ reduceSwitch: getSetting('reduceMotion', false), celebrations: getSetting('celebrations', true) });
    void AccessibilityInfo.isReduceMotionEnabled().then((system) => set({ system }));
    AccessibilityInfo.addEventListener('reduceMotionChanged', (system) => set({ system }));
  },
  setReduce: (on) => {
    setSetting('reduceMotion', on);
    set({ reduceSwitch: on });
  },
  setCelebrations: (on) => {
    setSetting('celebrations', on);
    set({ celebrations: on });
  },
}));

/** Motion is reduced when the system or the switch says so: replay and ambient life become a plain fade. */
export const useReducedMotion = () => useMotionStore((s) => s.reduceSwitch || s.system);
