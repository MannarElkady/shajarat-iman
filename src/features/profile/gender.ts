/**
 * Who uses the app (D169): asked once in onboarding («من أنت؟»), changeable in Settings. It stays on the phone.
 * Only women see «أيام العذر» (the excused-days switch). Never asked or skipped = not a woman.
 */
import { getSetting, setSetting } from '@/db/settingsRepo';

export type Gender = 'male' | 'female';

export const GENDER_KEY = 'gender';

export const getGender = (): Gender | null => getSetting<Gender | null>(GENDER_KEY, null);
export const setGender = (g: Gender | null) => setSetting(GENDER_KEY, g);

/** Does this person see «أيام العذر»? Pure. */
export const showsExcused = (g: Gender | null | undefined): boolean => g === 'female';
