/**
 * Loads what was saved into the stores. Shared by the screen's startup and the background job,
 * which starts the app with no screen at all.
 */
import { getSetting } from '@/db/settingsRepo';
import { deviceLanguage, initI18n } from '@/i18n';
import type { DigitStyle } from '@/lib/digits';
import type { Language } from '@/lib/direction';
import { useAppStore } from '@/state/appStore';
import { useMotionStore } from '@/state/motionStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useSoundStore } from '@/state/soundStore';
import { useThemeStore } from '@/state/themeStore';
import { useTravelStore } from '@/state/travelStore';

let loaded: Language | null = null;

/** Once per run of the app, after the migrations. Returns the saved language. */
export function loadStores(): Language {
  if (loaded) return loaded;
  const language = getSetting<Language>('language', deviceLanguage());
  const digits = getSetting<DigitStyle | null>('digits', null) ?? undefined;
  initI18n(language);
  useAppStore.getState().hydrate(language, digits, getSetting('onboarded', false));
  usePrayerStore.getState().hydrate();
  useTravelStore.getState().hydrate();
  useSoundStore.getState().hydrate();
  useMotionStore.getState().hydrate();
  useThemeStore.getState().hydrate();
  loaded = language;
  return language;
}
