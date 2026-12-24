import { Platform } from 'react-native';

import { PrayerAlarm } from '../../../modules/prayer-alarm';
import { PrayerOverlay } from '../../../modules/prayer-overlay';

/** Degrees to add to the compass heading so it means «the way the screen's top points», also sideways. */
export const screenTurn = (): number => (Platform.OS === 'ios' ? PrayerAlarm.screenTurn() : PrayerOverlay.screenTurn());
