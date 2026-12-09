import i18n, { changeLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@/lib/direction';

import ar from './ar.json';
import en from './en.json';

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

/**
 * First run: English, whatever the phone's language (owner 2026-12-04, D135). The user picks Arabic on the
 * onboarding language screen. (`getLocales` is kept for the city search region, not for the language.)
 */
export function deviceLanguage(): Language {
  return 'en';
}

export function initI18n(lang: Language) {
  if (i18n.isInitialized) {
    if (i18n.language !== lang) void changeLanguage(lang);
    return i18n;
  }
  // eslint-disable-next-line import/no-named-as-default-member -- `use` here is i18next's plugin API, not a hook
  void i18n.use(initReactI18next).init({
    resources,
    lng: lang,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnObjects: true,
  });
  return i18n;
}

export default i18n;
