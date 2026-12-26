/** The saved card choices. */
import { getSetting, setSetting } from '@/db/settingsRepo';

import { DEFAULT_CARD_PREFS, sanitizeCardPrefs, type CardPrefs } from './cardPrefs';

export const getCardPrefs = (): CardPrefs => sanitizeCardPrefs(getSetting<unknown>('cardPrefs', DEFAULT_CARD_PREFS));
export const setCardPrefs = (p: CardPrefs) => setSetting('cardPrefs', p);
