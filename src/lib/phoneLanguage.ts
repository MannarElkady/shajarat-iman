import { getLocales } from 'expo-localization';

import type { Language } from './direction';

/** The phone's own language when the app speaks it, otherwise the app's. For what the phone draws itself (lock screen). */
export function phoneLanguage(app: Language): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'ar' || code === 'en' ? code : app;
}
