import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useAppStore } from '@/state/appStore';
import { setExcused } from '@/state/excused';
import { ScreenBackground } from '@/ui/components/ScreenBackground';

/**
 * `shajaratiman://excused-end`: «نعم، انتهت» on the «هل انتهت أيام العذر؟» card or its notification (D172, §٥٣). Ends the
 * days (the same path as the Today sheet's switch), which re-plans every prayer card, then opens Today.
 */
export default function ExcusedEndRoute() {
  const router = useRouter();
  useEffect(() => {
    // The question's notification (when it came as one) goes too; while the days were on it was the app's only one.
    void Notifications.dismissAllNotificationsAsync().catch(() => undefined);
    if (useAppStore.getState().onboarded) setExcused(false);
    router.dismissTo('/');
  }, [router]);
  return <ScreenBackground>{null}</ScreenBackground>;
}
