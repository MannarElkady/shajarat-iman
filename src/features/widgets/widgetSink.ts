/**
 * Where the widget data goes. Android: the native widgets draw it (`Widgets.kt`). The iPhone has its own file,
 * which paints and schedules the widgets from the same data.
 */
import { PrayerOverlay } from '../../../modules/prayer-overlay';

import type { WidgetData } from './widgetData';

export const widgetsAvailable = () => PrayerOverlay.available;

export function sendWidgets(data: WidgetData, _live?: () => WidgetData) {
  PrayerOverlay.setWidgetData(JSON.stringify(data));
}
