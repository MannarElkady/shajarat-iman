import { Appearance } from 'react-native';
import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/settingsRepo';
import type { Language } from '@/lib/direction';
import { setScheme, type Scheme } from '@/ui/theme';
import { PrayerOverlay } from '../../modules/prayer-overlay';

export type AppearanceMode = 'system' | 'night' | 'light';

const resolve = (mode: AppearanceMode): Scheme => (mode === 'system' ? (Appearance.getColorScheme() === 'light' ? 'light' : 'night') : mode);

/** Tell the native side too (dialogs, keyboard, system bars follow the app's choice; null = the phone's). */
const applyNative = (mode: AppearanceMode) => Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode === 'light' ? 'light' : 'dark');

/** The launcher entry: light/dark icon by the scheme, label by the app language (D127, D135). */
const launcher = (scheme: Scheme) => PrayerOverlay.setLauncherIcon(scheme === 'light', getSetting<Language>('language', 'en') === 'ar');

type State = {
  mode: AppearanceMode;
  scheme: Scheme;
  hydrate: () => void;
  setMode: (mode: AppearanceMode) => void;
};

export const useThemeStore = create<State>((set, get) => ({
  mode: 'system',
  scheme: 'night',
  hydrate: () => {
    const raw = getSetting<AppearanceMode>('appearance', 'system');
    const mode: AppearanceMode = raw === 'night' || raw === 'light' ? raw : 'system';
    applyNative(mode);
    const scheme = resolve(mode);
    setScheme(scheme); // before the first render: styles are created in this scheme
    set({ mode, scheme });
    launcher(scheme);
    // The phone switches between night and light while the app is open.
    Appearance.addChangeListener(() => {
      if (get().mode !== 'system') return;
      const next = resolve('system');
      if (next === get().scheme) return;
      setScheme(next);
      set({ scheme: next });
      launcher(next);
    });
  },
  setMode: (mode) => {
    setSetting('appearance', mode);
    applyNative(mode);
    const scheme = resolve(mode);
    setScheme(scheme);
    set({ mode, scheme });
    launcher(scheme);
    // The cards over other apps follow the choice: re-plan them.
    void import('@/state/prayerStore').then((m) => m.usePrayerStore.getState().refreshSoon());
  },
}));
