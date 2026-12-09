/** The saved alert settings (D101). */
import { getSetting, setSetting } from '@/db/settingsRepo';

import { DEFAULT_ALERTS, sanitize, type AlertSettings } from './alerts';

export const getAlerts = (): AlertSettings => sanitize(getSetting<unknown>('alerts', DEFAULT_ALERTS));
export const setAlerts = (s: AlertSettings) => setSetting('alerts', s);
