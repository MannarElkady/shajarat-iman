import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { endSpell } from '@/features/ramadan/owedRepo';
import { localDayKey } from '@/lib/dates';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { ScreenBackground } from '@/ui/components/ScreenBackground';

/** `shajaratiman://fast-back`: «نعم، عدت» on the daily question or its notification. Today is not counted; then Today. */
export default function FastBackRoute() {
  const router = useRouter();
  useEffect(() => {
    void Notifications.dismissAllNotificationsAsync().catch(() => undefined);
    if (useAppStore.getState().onboarded) {
      endSpell(localDayKey(new Date()));
      usePrayerStore.getState().refreshSoon();
    }
    router.dismissTo('/');
  }, [router]);
  return <ScreenBackground>{null}</ScreenBackground>;
}
