import * as Updates from 'expo-updates';
import { DevSettings, I18nManager, Platform } from 'react-native';

import { PrayerOverlay } from '../../modules/prayer-overlay';

export type Language = 'ar' | 'en';

export const isRtlLanguage = (lang: Language) => lang === 'ar';

/**
 * Make the native layout direction match the language (F08).
 * Returns true when a reload is needed for the change to apply.
 */
export function syncDirection(lang: Language): boolean {
  if (Platform.OS === 'web') return false;
  const shouldBeRtl = isRtlLanguage(lang);
  if (I18nManager.isRTL === shouldBeRtl) return false;
  I18nManager.allowRTL(shouldBeRtl);
  I18nManager.forceRTL(shouldBeRtl);
  return true;
}

/**
 * Reload the app so a direction change takes effect, without closing it: the native module restarts the JavaScript
 * side in place (works in release, where expo-updates is disabled); expo-updates and the dev reload are fallbacks.
 */
export async function reloadApp(): Promise<void> {
  if (PrayerOverlay.reloadApp()) return;
  try {
    await Updates.reloadAsync();
  } catch {
    if (__DEV__) DevSettings.reload();
  }
}
