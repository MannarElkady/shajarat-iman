import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { getGender, setGender as saveGender, type Gender } from '@/features/profile/gender';
import { changeWeekend, DEFAULT_WEEKEND, type WeekendSetting } from '@/features/quran/weekend';
import { localDayKey } from '@/lib/dates';
import i18n from '@/i18n';
import { defaultDigitsFor, type DigitStyle } from '@/lib/digits';
import { reloadApp, syncDirection, type Language } from '@/lib/direction';

type AppState = {
  language: Language;
  digits: DigitStyle;
  /** Onboarding finished (F01). Guards the tabs vs the onboarding screens. */
  onboarded: boolean;
  /** Weekend days (D62): the Journey offers the long story on these days (D63). */
  weekend: WeekendSetting;
  /** Who uses the app (D169): only women see «أيام العذر». null = not asked or skipped. */
  gender: Gender | null;
  setGender: (g: Gender | null) => void;
  hydrate: (language: Language, digits?: DigitStyle, onboarded?: boolean) => void;
  finishOnboarding: () => void;
  setLanguage: (language: Language) => Promise<void>;
  /** Save new weekend days (1–3, already checked by `toggleDay`); they apply from tomorrow. */
  setWeekendDays: (days: number[]) => void;
};

export const useAppStore = create<AppState>((set, get) => ({
  language: 'en',
  digits: 'arab',
  onboarded: false,
  weekend: DEFAULT_WEEKEND,
  gender: null,
  setGender: (gender) => {
    saveGender(gender);
    set({ gender });
  },
  hydrate: (language, digits, onboarded = false) =>
    set({
      language,
      digits: digits ?? defaultDigitsFor(language),
      onboarded,
      weekend: getSetting<WeekendSetting>('weekendDays', DEFAULT_WEEKEND),
      gender: getGender(),
    }),
  finishOnboarding: () => {
    setSetting('onboarded', true);
    // Prayers are tracked (and can become qada) only from this day on.
    if (!getSetting<string | null>('trackingSince', null)) setSetting('trackingSince', localDayKey(new Date()));
    if (!getSetting<number | null>('trackingStartMs', null)) setSetting('trackingStartMs', Date.now());
    set({ onboarded: true });
  },
  setLanguage: async (language) => {
    setSetting('language', language);
    const digits = defaultDigitsFor(language);
    setSetting('digits', digits);
    await i18n.changeLanguage(language);
    set({ language, digits });
    // Direction changes need a reload to re-layout every screen (F08).
    if (syncDirection(language)) await reloadApp();
  },
  setWeekendDays: (days) => {
    const next = changeWeekend(get().weekend, days, new Date());
    setSetting('weekendDays', next);
    set({ weekend: next });
  },
}));
